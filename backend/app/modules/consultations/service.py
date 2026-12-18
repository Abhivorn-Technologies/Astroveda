import math
from datetime import UTC, datetime
from decimal import Decimal
from uuid import UUID

from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.exceptions import AppException
from app.core.pagination import PaginatedResponse, PaginationParams
from app.modules.admin.models import SystemSetting
from app.modules.astrologers.models import Astrologer
from app.modules.auth.models import PhoneEntitlement, User
from app.modules.auth.service import _hmac_hash
from app.modules.consultations.models import ChatMessage, Consultation, ConsultationCategory
from app.modules.consultations.schemas import (
    CategoryStartRequest,
    ConsultationOut,
    FreeChatEligibilityOut,
    PerMinuteStartRequest,
)
from app.modules.videos.service import (
    get_active_subscription_discount_percent,
    has_active_subscription,
)
from app.modules.wallet.service import credit_wallet, debit_wallet, get_or_create_wallet

FREE_CHAT_DURATION_SECONDS = 120
FREE_CHAT_ACCEPT_TIMEOUT_SECONDS = 60
FREE_CHAT_EARLY_DROP_SECONDS = 30
PAID_EARLY_DROP_SECONDS = 60
DEFAULT_MIN_CONSULTATION_MINUTES = 5
DEFAULT_BILLING_MODE = "per_second"


def calculate_per_minute_charge(
    duration_seconds: int,
    rate_per_minute: Decimal,
    billing_mode: str = DEFAULT_BILLING_MODE,
) -> Decimal:
    """Compute per-minute charge by exact seconds or rounded-up full minutes (FR-54)."""
    if duration_seconds <= 0 or rate_per_minute <= 0:
        return Decimal("0.00")
    if billing_mode == "round_up_minute":
        minutes = Decimal(math.ceil(duration_seconds / 60))
        return (minutes * rate_per_minute).quantize(Decimal("0.01"))
    return ((Decimal(duration_seconds) / Decimal(60)) * rate_per_minute).quantize(Decimal("0.01"))


def _build_birth_snapshot(user: User) -> dict:
    return {
        "full_name": user.full_name,
        "gender": user.gender,
        "birth_date": user.birth_date.isoformat() if user.birth_date else None,
        "birth_time": user.birth_time.isoformat() if user.birth_time else None,
        "birth_time_unknown": user.birth_time_unknown,
        "birth_place": user.birth_place,
    }


def compute_remaining_seconds(consultation: Consultation, now: datetime | None = None) -> int:
    if consultation.max_duration_seconds is None:
        return 0
    if consultation.status == "searching":
        return consultation.max_duration_seconds
    if consultation.status != "active" or consultation.accepted_at is None:
        return 0
    ref = now or datetime.now(UTC)
    elapsed = max(0, int((ref - consultation.accepted_at).total_seconds()))
    return max(0, consultation.max_duration_seconds - elapsed)


def _to_consultation_out(consultation: Consultation, now: datetime | None = None) -> ConsultationOut:
    rem = compute_remaining_seconds(consultation, now)
    low_balance_warning = (
        consultation.consultation_type == "per_minute"
        and consultation.status == "active"
        and rem <= 60
    )
    return ConsultationOut(
        id=consultation.id,
        user_id=consultation.user_id,
        astrologer_id=consultation.astrologer_id,
        category_id=consultation.category_id,
        consultation_type=consultation.consultation_type,
        mode=consultation.mode,
        status=consultation.status,
        birth_snapshot=consultation.birth_snapshot,
        requested_at=consultation.requested_at,
        accepted_at=consultation.accepted_at,
        ended_at=consultation.ended_at,
        max_duration_seconds=consultation.max_duration_seconds,
        duration_seconds=consultation.duration_seconds,
        remaining_seconds=rem,
        rate_per_minute=float(consultation.rate_per_minute),
        amount_charged=float(consultation.amount_charged),
        is_refunded=consultation.is_refunded,
        low_balance_warning=low_balance_warning,
        free_chat_consumed=consultation.free_chat_consumed,
        prompt_recharge=consultation.free_chat_consumed and consultation.status == "completed",
        astrologer_payout_amount=consultation.astrologer_payout_amount,
    )


async def _get_per_minute_config(db: AsyncSession) -> tuple[int, str]:
    min_setting = await db.get(SystemSetting, "min_consultation_minutes")
    min_minutes = DEFAULT_MIN_CONSULTATION_MINUTES
    if min_setting and isinstance(min_setting.value, dict):
        min_minutes = max(1, int(min_setting.value.get("minutes", DEFAULT_MIN_CONSULTATION_MINUTES)))

    mode_setting = await db.get(SystemSetting, "per_minute_billing_mode")
    billing_mode = DEFAULT_BILLING_MODE
    if mode_setting and isinstance(mode_setting.value, dict):
        raw_mode = str(mode_setting.value.get("mode", DEFAULT_BILLING_MODE))
        if raw_mode in ("per_second", "round_up_minute"):
            billing_mode = raw_mode
    return min_minutes, billing_mode


async def _settle_per_minute_consultation(db: AsyncSession, consultation: Consultation) -> None:
    _, billing_mode = await _get_per_minute_config(db)
    charge = calculate_per_minute_charge(
        consultation.duration_seconds,
        consultation.rate_per_minute,
        billing_mode,
    )
    if charge <= 0:
        return
    wallet = await get_or_create_wallet(db, consultation.user_id)
    actual_charge = min(charge, wallet.balance)
    if actual_charge > 0:
        await debit_wallet(
            db,
            consultation.user_id,
            actual_charge,
            txn_type="consultation",
            description=f"Per-minute consultation ({consultation.duration_seconds}s)",
        )
        consultation.amount_charged = actual_charge


async def _get_free_chat_astrologer_rate(db: AsyncSession) -> float:
    setting = await db.get(SystemSetting, "free_chat_astrologer_rate")
    if setting and isinstance(setting.value, dict):
        raw = setting.value.get("rate_per_minute", 0.0)
        try:
            return float(raw)
        except (TypeError, ValueError):
            return 0.0
    return 0.0


async def _mark_free_chat_consumed(db: AsyncSession, user: User, now: datetime) -> None:
    user.free_chat_used = True
    phone_hash = _hmac_hash(user.phone)
    entitlement = await db.get(PhoneEntitlement, phone_hash)
    if entitlement is None:
        db.add(PhoneEntitlement(phone_hash=phone_hash, free_chat_used_at=now))
    elif entitlement.free_chat_used_at is None:
        entitlement.free_chat_used_at = now


async def get_free_chat_eligibility(db: AsyncSession, user: User) -> FreeChatEligibilityOut:
    """Check whether the user can start their one-time free 2-minute chat (FR-13, FR-14, FR-19)."""
    available_count = int(
        (
            await db.execute(
                select(func.count())
                .select_from(Astrologer)
                .where(
                    Astrologer.is_active.is_(True),
                    Astrologer.is_enrolled_free_chat.is_(True),
                    Astrologer.is_online.is_(True),
                    Astrologer.is_busy.is_(False),
                )
            )
        ).scalar_one()
    )
    astrologer_available = available_count > 0

    if not user.is_onboarded:
        return FreeChatEligibilityOut(
            eligible=False,
            reason="ONBOARDING_REQUIRED",
            duration_seconds=FREE_CHAT_DURATION_SECONDS,
            astrologer_available=astrologer_available,
        )

    entitlement = await db.get(PhoneEntitlement, _hmac_hash(user.phone))
    if user.free_chat_used or (entitlement and entitlement.free_chat_used_at is not None):
        return FreeChatEligibilityOut(
            eligible=False,
            reason="ALREADY_USED",
            duration_seconds=FREE_CHAT_DURATION_SECONDS,
            astrologer_available=astrologer_available,
        )

    active_session = (
        await db.execute(
            select(Consultation).where(
                Consultation.user_id == user.id,
                Consultation.consultation_type == "free_chat",
                Consultation.status.in_(["searching", "active"]),
            )
        )
    ).scalar_one_or_none()
    if active_session:
        return FreeChatEligibilityOut(
            eligible=False,
            reason="SESSION_IN_PROGRESS",
            duration_seconds=FREE_CHAT_DURATION_SECONDS,
            astrologer_available=astrologer_available,
            active_consultation_id=active_session.id,
        )

    return FreeChatEligibilityOut(
        eligible=True,
        reason=None,
        duration_seconds=FREE_CHAT_DURATION_SECONDS,
        astrologer_available=astrologer_available,
    )


async def start_free_chat(db: AsyncSession, user_id: UUID) -> ConsultationOut:
    """Create a 2-minute free chat request and assign an available astrologer (FR-13, FR-14, FR-21)."""
    user = (
        await db.execute(select(User).where(User.id == user_id).with_for_update())
    ).scalar_one_or_none()
    if not user:
        raise AppException(code="USER_NOT_FOUND", message="User not found", status_code=404)
    if not user.is_onboarded:
        raise AppException(
            code="ONBOARDING_REQUIRED",
            message="Please complete onboarding before starting your free chat",
            status_code=400,
        )

    entitlement = await db.get(PhoneEntitlement, _hmac_hash(user.phone))
    if user.free_chat_used or (entitlement and entitlement.free_chat_used_at is not None):
        raise AppException(
            code="FREE_CHAT_ALREADY_USED",
            message="Your one-time free 2-minute chat has already been used",
            status_code=409,
        )

    existing_active = (
        await db.execute(
            select(Consultation).where(
                Consultation.user_id == user.id,
                Consultation.consultation_type == "free_chat",
                Consultation.status.in_(["searching", "active"]),
            )
        )
    ).scalar_one_or_none()
    if existing_active:
        raise AppException(
            code="SESSION_IN_PROGRESS",
            message="You already have an active free chat session",
            status_code=409,
            details={"consultation_id": str(existing_active.id)},
        )

    astrologer = (
        await db.execute(
            select(Astrologer)
            .where(
                Astrologer.is_active.is_(True),
                Astrologer.is_enrolled_free_chat.is_(True),
                Astrologer.is_online.is_(True),
                Astrologer.is_busy.is_(False),
            )
            .order_by(Astrologer.rating_avg.desc())
            .limit(1)
        )
    ).scalar_one_or_none()
    if not astrologer:
        raise AppException(
            code="NO_ASTROLOGER_AVAILABLE",
            message="No astrologers are available right now. Please try again shortly.",
            status_code=409,
        )

    now = datetime.now(UTC)
    consultation = Consultation(
        user_id=user.id,
        astrologer_id=astrologer.id,
        consultation_type="free_chat",
        mode="chat",
        status="searching",
        birth_snapshot=_build_birth_snapshot(user),
        requested_at=now,
        max_duration_seconds=FREE_CHAT_DURATION_SECONDS,
    )
    db.add(consultation)
    await db.commit()
    await db.refresh(consultation)
    return _to_consultation_out(consultation, now)


async def accept_consultation(db: AsyncSession, consultation_id: UUID) -> ConsultationOut:
    """Astrologer joins and starts the 2-minute timer (FR-15, FR-20 60s timeout)."""
    consultation = (
        await db.execute(
            select(Consultation).where(Consultation.id == consultation_id).with_for_update()
        )
    ).scalar_one_or_none()
    if not consultation:
        raise AppException(code="CONSULTATION_NOT_FOUND", message="Consultation not found", status_code=404)
    if consultation.status != "searching":
        raise AppException(
            code="INVALID_STATE",
            message=f"Consultation cannot be accepted in '{consultation.status}' state",
            status_code=409,
        )

    now = datetime.now(UTC)
    wait_seconds = (now - consultation.requested_at).total_seconds()
    if wait_seconds > FREE_CHAT_ACCEPT_TIMEOUT_SECONDS:
        consultation.status = "no_answer"
        consultation.ended_at = now
        consultation.free_chat_consumed = False
        if (
            consultation.consultation_type == "category"
            and not consultation.is_refunded
            and consultation.amount_charged > 0
        ):
            await credit_wallet(
                db,
                consultation.user_id,
                consultation.amount_charged,
                txn_type="refund",
                description="Automatic refund: astrologer did not accept in time",
            )
            consultation.is_refunded = True
        await db.commit()
        raise AppException(
            code="REQUEST_EXPIRED",
            message="No astrologer accepted within 60 seconds. You can try again.",
            status_code=409,
        )

    if consultation.astrologer_id:
        astrologer = await db.get(Astrologer, consultation.astrologer_id)
        if astrologer:
            astrologer.is_busy = True

    consultation.status = "active"
    consultation.accepted_at = now
    await db.commit()
    await db.refresh(consultation)
    return _to_consultation_out(consultation, now)


async def end_consultation(
    db: AsyncSession,
    consultation_id: UUID,
    requester_user_id: UUID | None = None,
) -> ConsultationOut:
    """End a consultation, enforcing FR-16 (0:00 cap), FR-20 (<30s drop), and FR-21 payout."""
    consultation = (
        await db.execute(
            select(Consultation).where(Consultation.id == consultation_id).with_for_update()
        )
    ).scalar_one_or_none()
    if not consultation:
        raise AppException(code="CONSULTATION_NOT_FOUND", message="Consultation not found", status_code=404)
    if requester_user_id is not None and consultation.user_id != requester_user_id:
        raise AppException(code="FORBIDDEN", message="Not authorized for this consultation", status_code=403)
    if consultation.status not in ("searching", "active"):
        return _to_consultation_out(consultation)

    now = datetime.now(UTC)
    if consultation.status == "searching":
        consultation.status = "cancelled"
        consultation.ended_at = now
        consultation.free_chat_consumed = False
        if (
            consultation.consultation_type == "category"
            and not consultation.is_refunded
            and consultation.amount_charged > 0
        ):
            await credit_wallet(
                db,
                consultation.user_id,
                consultation.amount_charged,
                txn_type="refund",
                description="Automatic refund: consultation cancelled before start",
            )
            consultation.is_refunded = True
        await db.commit()
        await db.refresh(consultation)
        return _to_consultation_out(consultation, now)

    accepted_at = consultation.accepted_at or now
    elapsed = max(0, int((now - accepted_at).total_seconds()))
    max_sec = consultation.max_duration_seconds or FREE_CHAT_DURATION_SECONDS
    consultation.duration_seconds = min(elapsed, max_sec)
    consultation.ended_at = now

    if consultation.astrologer_id:
        astrologer = await db.get(Astrologer, consultation.astrologer_id)
        if astrologer:
            astrologer.is_busy = False

    if consultation.consultation_type == "free_chat" and elapsed < FREE_CHAT_EARLY_DROP_SECONDS:
        consultation.status = "dropped_early"
        consultation.free_chat_consumed = False
    elif consultation.consultation_type in ("category", "per_minute") and elapsed < PAID_EARLY_DROP_SECONDS:
        consultation.status = "dropped_early"
        if (
            consultation.consultation_type == "category"
            and not consultation.is_refunded
            and consultation.amount_charged > 0
        ):
            await credit_wallet(
                db,
                consultation.user_id,
                consultation.amount_charged,
                txn_type="refund",
                description="Automatic refund: session dropped in first minute",
            )
            consultation.is_refunded = True
    else:
        consultation.status = "completed"
        if consultation.consultation_type == "free_chat":
            consultation.free_chat_consumed = True
            user = await db.get(User, consultation.user_id)
            if user:
                await _mark_free_chat_consumed(db, user, now)
            rate = await _get_free_chat_astrologer_rate(db)
            consultation.astrologer_payout_amount = round((consultation.duration_seconds / 60.0) * rate, 2)
        elif consultation.consultation_type == "per_minute":
            await _settle_per_minute_consultation(db, consultation)

    await db.commit()
    await db.refresh(consultation)
    return _to_consultation_out(consultation, now)


async def sync_consultation_timeouts(db: AsyncSession, consultation: Consultation) -> bool:
    """Enforce 60s accept timeout and 120s 0:00 auto-stop (FR-16, FR-20). Returns True if state changed."""
    now = datetime.now(UTC)
    if (
        consultation.status == "searching"
        and (now - consultation.requested_at).total_seconds() > FREE_CHAT_ACCEPT_TIMEOUT_SECONDS
    ):
        consultation.status = "no_answer"
        consultation.ended_at = now
        consultation.free_chat_consumed = False
        if (
            consultation.consultation_type == "category"
            and not consultation.is_refunded
            and consultation.amount_charged > 0
        ):
            await credit_wallet(
                db,
                consultation.user_id,
                consultation.amount_charged,
                txn_type="refund",
                description="Automatic refund: astrologer did not accept in time",
            )
            consultation.is_refunded = True
        await db.commit()
        await db.refresh(consultation)
        return True

    if (
        consultation.status == "active"
        and consultation.consultation_type in ("free_chat", "category", "per_minute")
        and compute_remaining_seconds(consultation, now) == 0
    ):
        max_sec = consultation.max_duration_seconds or FREE_CHAT_DURATION_SECONDS
        consultation.status = "completed"
        consultation.duration_seconds = max_sec
        consultation.ended_at = now

        if consultation.astrologer_id:
            astrologer = await db.get(Astrologer, consultation.astrologer_id)
            if astrologer:
                astrologer.is_busy = False

        if consultation.consultation_type == "free_chat":
            consultation.free_chat_consumed = True
            user = await db.get(User, consultation.user_id)
            if user:
                await _mark_free_chat_consumed(db, user, now)
            rate = await _get_free_chat_astrologer_rate(db)
            consultation.astrologer_payout_amount = round((max_sec / 60.0) * rate, 2)
        elif consultation.consultation_type == "per_minute":
            await _settle_per_minute_consultation(db, consultation)

        await db.commit()
        await db.refresh(consultation)
        return True

    return False


async def get_user_consultation(
    db: AsyncSession,
    consultation_id: UUID,
    user_id: UUID,
) -> ConsultationOut:
    consultation = await db.get(Consultation, consultation_id)
    if not consultation:
        raise AppException(code="CONSULTATION_NOT_FOUND", message="Consultation not found", status_code=404)
    if consultation.user_id != user_id:
        raise AppException(code="FORBIDDEN", message="Not authorized for this consultation", status_code=403)
    await sync_consultation_timeouts(db, consultation)
    return _to_consultation_out(consultation)


async def list_user_consultations(
    db: AsyncSession,
    user_id: UUID,
    pagination: PaginationParams,
) -> PaginatedResponse:
    count_stmt = (
        select(func.count()).select_from(Consultation).where(Consultation.user_id == user_id)
    )
    data_stmt = (
        select(Consultation)
        .where(Consultation.user_id == user_id)
        .order_by(Consultation.requested_at.desc())
        .offset(pagination.offset)
        .limit(pagination.page_size)
    )
    total = int((await db.execute(count_stmt)).scalar_one())
    rows = list((await db.execute(data_stmt)).scalars().all())
    return PaginatedResponse(
        items=[_to_consultation_out(row) for row in rows],
        total=total,
        page=pagination.page,
        page_size=pagination.page_size,
    )


async def list_messages(
    db: AsyncSession,
    consultation_id: UUID,
    user_id: UUID,
) -> list[ChatMessage]:
    consultation = await db.get(Consultation, consultation_id)
    if not consultation:
        raise AppException(code="CONSULTATION_NOT_FOUND", message="Consultation not found", status_code=404)
    if consultation.user_id != user_id:
        raise AppException(code="FORBIDDEN", message="Not authorized for this consultation", status_code=403)
    await sync_consultation_timeouts(db, consultation)

    result = await db.execute(
        select(ChatMessage)
        .where(ChatMessage.consultation_id == consultation_id)
        .order_by(ChatMessage.created_at.asc())
    )
    return list(result.scalars().all())


async def send_user_message(
    db: AsyncSession,
    consultation_id: UUID,
    user_id: UUID,
    content: str,
) -> ChatMessage:
    consultation = await db.get(Consultation, consultation_id)
    if not consultation:
        raise AppException(code="CONSULTATION_NOT_FOUND", message="Consultation not found", status_code=404)
    if consultation.user_id != user_id:
        raise AppException(code="FORBIDDEN", message="Not authorized for this consultation", status_code=403)

    await sync_consultation_timeouts(db, consultation)
    if consultation.status != "active":
        raise AppException(
            code="CHAT_LOCKED",
            message="Chat session has ended. Please recharge to continue.",
            status_code=409,
        )

    msg = ChatMessage(
        consultation_id=consultation_id,
        sender_role="user",
        sender_id=user_id,
        content=content,
        is_read=False,
    )
    db.add(msg)
    await db.commit()
    await db.refresh(msg)
    return msg


async def list_active_categories(db: AsyncSession) -> list[ConsultationCategory]:
    """List active consultation categories ordered for the User App (FR-43 to FR-45)."""
    result = await db.execute(
        select(ConsultationCategory)
        .where(ConsultationCategory.is_active.is_(True))
        .order_by(ConsultationCategory.display_order.asc(), ConsultationCategory.name.asc())
    )
    return list(result.scalars().all())


async def start_category_consultation(
    db: AsyncSession,
    user_id: UUID,
    payload: CategoryStartRequest,
) -> ConsultationOut:
    """Pay upfront from wallet and start a fixed-time category consultation (FR-46 to FR-48)."""
    user = await db.get(User, user_id)
    if not user:
        raise AppException(code="USER_NOT_FOUND", message="User not found", status_code=404)

    category = await db.get(ConsultationCategory, payload.category_id)
    if not category or not category.is_active:
        raise AppException(code="CATEGORY_NOT_FOUND", message="Category not found", status_code=404)

    astrologer = await db.get(Astrologer, payload.astrologer_id)
    if not astrologer or not astrologer.is_active:
        raise AppException(code="ASTROLOGER_NOT_FOUND", message="Astrologer not found", status_code=404)
    if not astrologer.is_online or astrologer.is_busy:
        raise AppException(
            code="ASTROLOGER_UNAVAILABLE",
            message="Selected astrologer is currently offline or busy.",
            status_code=409,
        )

    existing_active = (
        await db.execute(
            select(Consultation).where(
                Consultation.user_id == user_id,
                Consultation.status.in_(["searching", "active"]),
            )
        )
    ).scalar_one_or_none()
    if existing_active:
        raise AppException(
            code="SESSION_IN_PROGRESS",
            message="You already have an active consultation",
            status_code=409,
            details={"consultation_id": str(existing_active.id)},
        )

    charge_amount = category.price
    if category.premium_price is not None:
        if await has_active_subscription(db, user_id):
            charge_amount = category.premium_price
    else:
        disc_pct = await get_active_subscription_discount_percent(db, user_id)
        if disc_pct > 0:
            charge_amount = (
                category.price * (Decimal(100) - disc_pct) / Decimal(100)
            ).quantize(Decimal("0.01"))

    await debit_wallet(
        db,
        user_id,
        charge_amount,
        txn_type="consultation",
        description=f"Category consultation: {category.name}",
    )

    now = datetime.now(UTC)
    consultation = Consultation(
        user_id=user_id,
        astrologer_id=astrologer.id,
        category_id=category.id,
        consultation_type="category",
        mode=payload.mode,
        status="searching",
        birth_snapshot=_build_birth_snapshot(user),
        requested_at=now,
        max_duration_seconds=category.duration_seconds,
        amount_charged=charge_amount,
    )
    db.add(consultation)
    await db.commit()
    await db.refresh(consultation)
    return _to_consultation_out(consultation, now)


async def start_per_minute_consultation(
    db: AsyncSession,
    user_id: UUID,
    payload: PerMinuteStartRequest,
) -> ConsultationOut:
    """Validate minimum wallet balance and start an open-ended per-minute consultation (FR-50 to FR-53)."""
    user = await db.get(User, user_id)
    if not user:
        raise AppException(code="USER_NOT_FOUND", message="User not found", status_code=404)

    astrologer = await db.get(Astrologer, payload.astrologer_id)
    if not astrologer or not astrologer.is_active:
        raise AppException(code="ASTROLOGER_NOT_FOUND", message="Astrologer not found", status_code=404)
    if not astrologer.is_online or astrologer.is_busy:
        raise AppException(
            code="ASTROLOGER_UNAVAILABLE",
            message="Selected astrologer is currently offline or busy.",
            status_code=409,
        )

    existing_active = (
        await db.execute(
            select(Consultation).where(
                Consultation.user_id == user_id,
                Consultation.status.in_(["searching", "active"]),
            )
        )
    ).scalar_one_or_none()
    if existing_active:
        raise AppException(
            code="SESSION_IN_PROGRESS",
            message="You already have an active consultation",
            status_code=409,
            details={"consultation_id": str(existing_active.id)},
        )

    rate = Decimal(str(astrologer.rate_per_minute)).quantize(Decimal("0.01"))
    min_minutes, _ = await _get_per_minute_config(db)
    required_balance = (rate * Decimal(min_minutes)).quantize(Decimal("0.01"))
    wallet = await get_or_create_wallet(db, user_id)
    if wallet.balance < required_balance:
        shortfall = float((required_balance - wallet.balance).quantize(Decimal("0.01")))
        raise AppException(
            code="INSUFFICIENT_BALANCE",
            message=f"Minimum {min_minutes} minutes balance (₹{float(required_balance):.2f}) required to start.",
            status_code=409,
            details={
                "min_minutes": min_minutes,
                "required_amount": float(required_balance),
                "balance": float(wallet.balance),
                "shortfall": shortfall,
            },
        )

    max_seconds = max(60, int((wallet.balance / rate) * 60))
    now = datetime.now(UTC)
    consultation = Consultation(
        user_id=user_id,
        astrologer_id=astrologer.id,
        consultation_type="per_minute",
        mode=payload.mode,
        status="searching",
        birth_snapshot=_build_birth_snapshot(user),
        requested_at=now,
        rate_per_minute=rate,
        max_duration_seconds=max_seconds,
    )
    db.add(consultation)
    await db.commit()
    await db.refresh(consultation)
    return _to_consultation_out(consultation, now)
