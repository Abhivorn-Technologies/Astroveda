import secrets
from datetime import UTC, datetime, timedelta
from decimal import Decimal
from uuid import UUID

from sqlalchemy import func, or_, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.exceptions import AppException
from app.core.pagination import PaginatedResponse, PaginationParams
from app.integrations.razorpay import create_payment_order, verify_checkout_signature
from app.modules.admin.models import SystemSetting
from app.modules.astrologers.models import Astrologer
from app.modules.videos.models import (
    AstrologerReferralCommission,
    SubscriptionPlan,
    UserSubscription,
    VideoItem,
)
from app.modules.videos.schemas import (
    ReferralValidationOut,
    SubscribeRequest,
    UserSubscriptionOut,
    VideoDetailOut,
    VideoListOut,
)
from app.modules.wallet.service import debit_wallet


def _resolve_video_locale(video: VideoItem, lang: str) -> tuple[str, str | None, str]:
    use_te = lang == "te"
    title = video.title_te if (use_te and video.title_te) else video.title_en
    desc = video.description_te if (use_te and video.description_te) else video.description_en
    url = video.video_url_te if (use_te and video.video_url_te) else video.video_url_en
    return title, desc, url


def _available_languages(video: VideoItem) -> list[str]:
    langs = ["en"]
    if video.video_url_te:
        langs.append("te")
    return langs


async def has_active_subscription(db: AsyncSession, user_id: UUID, now: datetime | None = None) -> bool:
    ref = now or datetime.now(UTC)
    sub = (
        await db.execute(
            select(UserSubscription)
            .where(
                UserSubscription.user_id == user_id,
                UserSubscription.status.in_(["active", "cancelled"]),
                UserSubscription.current_period_end > ref,
            )
            .limit(1)
        )
    ).scalar_one_or_none()
    return sub is not None


async def get_active_subscription_discount_percent(
    db: AsyncSession,
    user_id: UUID,
    now: datetime | None = None,
) -> Decimal:
    """Return the category consultation discount % from the user's active plan (or admin setting)."""
    ref = now or datetime.now(UTC)
    row = (
        await db.execute(
            select(SubscriptionPlan.category_discount_percent)
            .join(UserSubscription, UserSubscription.plan_id == SubscriptionPlan.id)
            .where(
                UserSubscription.user_id == user_id,
                UserSubscription.status.in_(["active", "cancelled"]),
                UserSubscription.current_period_end > ref,
            )
            .order_by(UserSubscription.created_at.desc())
            .limit(1)
        )
    ).scalar_one_or_none()
    if row is None:
        return Decimal("0.00")
    if row > 0:
        return Decimal(row).quantize(Decimal("0.01"))
    setting = await db.get(SystemSetting, "premium_category_discount_percent")
    if setting and isinstance(setting.value, dict) and setting.value.get("percent") is not None:
        return Decimal(str(setting.value["percent"])).quantize(Decimal("0.01"))
    return Decimal("0.00")


def _to_video_list_out(video: VideoItem, lang: str, is_subscribed: bool) -> VideoListOut:
    title, _, _ = _resolve_video_locale(video, lang)
    return VideoListOut(
        id=video.id,
        title=title,
        category=video.category,
        thumbnail_url=video.thumbnail_url,
        duration_seconds=video.duration_seconds,
        is_premium=video.is_premium,
        is_featured=video.is_featured,
        locked=video.is_premium and not is_subscribed,
        available_languages=_available_languages(video),
    )


async def list_videos(
    db: AsyncSession,
    user_id: UUID,
    lang: str,
    pagination: PaginationParams,
    category: str | None = None,
    is_premium: bool | None = None,
    featured: bool | None = None,
    search: str | None = None,
) -> PaginatedResponse:
    filters = [VideoItem.is_active.is_(True)]
    if category and category.strip():
        filters.append(VideoItem.category.ilike(category.strip()))
    if is_premium is not None:
        filters.append(VideoItem.is_premium.is_(is_premium))
    if featured is not None:
        filters.append(VideoItem.is_featured.is_(featured))
    if search and search.strip():
        term = f"%{search.strip()}%"
        filters.append(or_(VideoItem.title_en.ilike(term), VideoItem.title_te.ilike(term)))

    total = int(
        (await db.execute(select(func.count()).select_from(VideoItem).where(*filters))).scalar_one()
    )
    rows = list(
        (
            await db.execute(
                select(VideoItem)
                .where(*filters)
                .order_by(VideoItem.is_featured.desc(), VideoItem.created_at.desc())
                .offset(pagination.offset)
                .limit(pagination.page_size)
            )
        )
        .scalars()
        .all()
    )
    subscribed = await has_active_subscription(db, user_id)
    return PaginatedResponse(
        items=[_to_video_list_out(v, lang, subscribed) for v in rows],
        total=total,
        page=pagination.page,
        page_size=pagination.page_size,
    )


async def get_video_detail(
    db: AsyncSession,
    user_id: UUID,
    video_id: UUID,
    lang: str,
) -> VideoDetailOut:
    video = await db.get(VideoItem, video_id)
    if not video or not video.is_active:
        raise AppException(code="VIDEO_NOT_FOUND", message="Video not found", status_code=404)

    subscribed = await has_active_subscription(db, user_id)
    locked = video.is_premium and not subscribed
    title, desc, url = _resolve_video_locale(video, lang)

    related_rows = list(
        (
            await db.execute(
                select(VideoItem)
                .where(
                    VideoItem.is_active.is_(True),
                    VideoItem.category == video.category,
                    VideoItem.id != video.id,
                )
                .order_by(VideoItem.created_at.desc())
                .limit(5)
            )
        )
        .scalars()
        .all()
    )

    return VideoDetailOut(
        id=video.id,
        title=title,
        description=desc,
        category=video.category,
        thumbnail_url=video.thumbnail_url,
        duration_seconds=video.duration_seconds,
        is_premium=video.is_premium,
        is_featured=video.is_featured,
        locked=locked,
        available_languages=_available_languages(video),
        video_url=None if locked else url,
        qualities=video.qualities,
        related_videos=[_to_video_list_out(r, lang, subscribed) for r in related_rows],
    )


async def list_active_plans(db: AsyncSession) -> list[SubscriptionPlan]:
    result = await db.execute(
        select(SubscriptionPlan)
        .where(SubscriptionPlan.is_active.is_(True))
        .order_by(SubscriptionPlan.price.asc())
    )
    return list(result.scalars().all())


def _to_subscription_out(
    sub: UserSubscription,
    plan: SubscriptionPlan,
    now: datetime | None = None,
    razorpay_key_id: str | None = None,
) -> UserSubscriptionOut:
    ref = now or datetime.now(UTC)
    has_access = sub.status in ("active", "cancelled") and sub.current_period_end > ref
    return UserSubscriptionOut(
        id=sub.id,
        plan_id=sub.plan_id,
        plan_name=plan.name,
        billing_cycle=plan.billing_cycle,
        status=sub.status,
        payment_method=sub.payment_method,
        gateway_subscription_id=sub.gateway_subscription_id,
        razorpay_key_id=razorpay_key_id,
        auto_renew=sub.auto_renew,
        current_period_start=sub.current_period_start,
        current_period_end=sub.current_period_end,
        cancelled_at=sub.cancelled_at,
        referral_code_used=sub.referral_code_used,
        has_access=has_access,
    )


async def validate_referral_code(db: AsyncSession, code: str) -> ReferralValidationOut:
    normalized = code.strip().upper()
    astrologer = (
        await db.execute(
            select(Astrologer).where(
                Astrologer.referral_code == normalized,
                Astrologer.is_active.is_(True),
            )
        )
    ).scalar_one_or_none()
    if not astrologer:
        raise AppException(
            code="INVALID_REFERRAL_CODE",
            message="Referral ID not found. Please check with your astrologer.",
            status_code=404,
        )
    return ReferralValidationOut(
        valid=True,
        referral_code=normalized,
        astrologer_name=astrologer.name,
        message=f"Referred by {astrologer.name}. Your price stays the same.",
    )


async def _create_referral_commission_if_applicable(
    db: AsyncSession,
    sub: UserSubscription,
    plan: SubscriptionPlan,
) -> None:
    if not sub.referred_by_astrologer_id:
        return
    existing = (
        await db.execute(
            select(AstrologerReferralCommission).where(
                AstrologerReferralCommission.subscription_id == sub.id
            )
        )
    ).scalar_one_or_none()
    if existing:
        return

    rate_pct = Decimal(plan.referral_commission_percent).quantize(Decimal("0.01"))
    if rate_pct <= 0:
        setting = await db.get(SystemSetting, "referral_commission_percent")
        if setting and isinstance(setting.value, dict) and setting.value.get("percent") is not None:
            rate_pct = Decimal(str(setting.value["percent"])).quantize(Decimal("0.01"))
    if rate_pct <= 0:
        return

    comm_amount = (plan.price * rate_pct / Decimal(100)).quantize(Decimal("0.01"))
    db.add(
        AstrologerReferralCommission(
            astrologer_id=sub.referred_by_astrologer_id,
            subscription_id=sub.id,
            user_id=sub.user_id,
            plan_price=plan.price,
            commission_rate_percent=rate_pct,
            commission_amount=comm_amount,
            status="pending",
        )
    )


async def get_my_subscription(db: AsyncSession, user_id: UUID) -> UserSubscriptionOut | None:
    row = (
        await db.execute(
            select(UserSubscription, SubscriptionPlan)
            .join(SubscriptionPlan, SubscriptionPlan.id == UserSubscription.plan_id)
            .where(UserSubscription.user_id == user_id)
            .order_by(UserSubscription.created_at.desc())
            .limit(1)
        )
    ).first()
    if not row:
        return None
    sub, plan = row
    return _to_subscription_out(sub, plan)


async def subscribe_to_plan(
    db: AsyncSession,
    user_id: UUID,
    payload: SubscribeRequest,
) -> UserSubscriptionOut:
    plan = await db.get(SubscriptionPlan, payload.plan_id)
    if not plan or not plan.is_active:
        raise AppException(code="PLAN_NOT_FOUND", message="Subscription plan not found", status_code=404)

    now = datetime.now(UTC)
    if await has_active_subscription(db, user_id, now):
        raise AppException(
            code="ALREADY_SUBSCRIBED",
            message="You already have an active subscription",
            status_code=409,
        )

    referred_astro_id: UUID | None = None
    ref_code_used: str | None = None
    if payload.referral_code and payload.referral_code.strip():
        normalized = payload.referral_code.strip().upper()
        astrologer = (
            await db.execute(
                select(Astrologer).where(
                    Astrologer.referral_code == normalized,
                    Astrologer.is_active.is_(True),
                )
            )
        ).scalar_one_or_none()
        if not astrologer:
            raise AppException(
                code="INVALID_REFERRAL_CODE",
                message="Referral ID not found. Please check with your astrologer.",
                status_code=400,
            )
        referred_astro_id = astrologer.id
        ref_code_used = normalized

    razorpay_key_id: str | None = None
    period_end = now + timedelta(days=plan.duration_days)
    if payload.payment_method == "wallet":
        await debit_wallet(
            db,
            user_id,
            plan.price,
            txn_type="order",
            description=f"Video subscription: {plan.name}",
        )
        status = "active"
        gw_id = None
    else:
        status = "pending_payment"
        gw_id, razorpay_key_id = await create_payment_order(
            amount_inr=plan.price,
            receipt=f"sub_{user_id.hex[:12]}_{secrets.token_hex(4)}",
            notes={"purpose": "video_subscription", "plan_id": str(plan.id), "user_id": str(user_id)},
        )

    sub = UserSubscription(
        user_id=user_id,
        plan_id=plan.id,
        status=status,
        payment_method=payload.payment_method,
        gateway_subscription_id=gw_id,
        auto_renew=True,
        current_period_start=now,
        current_period_end=period_end,
        referred_by_astrologer_id=referred_astro_id,
        referral_code_used=ref_code_used,
    )
    db.add(sub)
    await db.flush()
    if status == "active":
        await _create_referral_commission_if_applicable(db, sub, plan)
    await db.commit()
    await db.refresh(sub)
    return _to_subscription_out(sub, plan, now, razorpay_key_id=razorpay_key_id)


async def confirm_subscription(
    db: AsyncSession,
    user_id: UUID,
    subscription_id: UUID,
    status: str,
    gateway_payment_id: str | None = None,
    signature: str | None = None,
) -> UserSubscriptionOut:
    sub = await db.get(UserSubscription, subscription_id)
    if not sub or sub.user_id != user_id:
        raise AppException(code="SUBSCRIPTION_NOT_FOUND", message="Subscription not found", status_code=404)
    plan = await db.get(SubscriptionPlan, sub.plan_id)
    assert plan is not None

    if sub.status == "active":
        return _to_subscription_out(sub, plan)

    now = datetime.now(UTC)
    if status == "active":
        if sub.gateway_subscription_id:
            verify_checkout_signature(sub.gateway_subscription_id, gateway_payment_id, signature)
        sub.status = "active"
        sub.current_period_start = now
        sub.current_period_end = now + timedelta(days=plan.duration_days)
        await _create_referral_commission_if_applicable(db, sub, plan)
    else:
        sub.status = "expired"
        sub.auto_renew = False

    await db.commit()
    await db.refresh(sub)
    return _to_subscription_out(sub, plan, now)


async def cancel_subscription(db: AsyncSession, user_id: UUID) -> UserSubscriptionOut:
    """Stop auto-renewal while preserving access until current_period_end (FR-93)."""
    now = datetime.now(UTC)
    row = (
        await db.execute(
            select(UserSubscription, SubscriptionPlan)
            .join(SubscriptionPlan, SubscriptionPlan.id == UserSubscription.plan_id)
            .where(
                UserSubscription.user_id == user_id,
                UserSubscription.status == "active",
                UserSubscription.current_period_end > now,
            )
            .order_by(UserSubscription.created_at.desc())
            .limit(1)
        )
    ).first()
    if not row:
        raise AppException(
            code="NO_ACTIVE_SUBSCRIPTION",
            message="No active subscription found to cancel",
            status_code=404,
        )
    sub, plan = row
    sub.status = "cancelled"
    sub.auto_renew = False
    sub.cancelled_at = now
    await db.commit()
    await db.refresh(sub)
    return _to_subscription_out(sub, plan, now)
