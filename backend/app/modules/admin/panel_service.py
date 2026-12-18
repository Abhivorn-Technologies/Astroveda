import hashlib
import secrets
import uuid
from datetime import UTC, datetime, timedelta
from decimal import Decimal
from typing import Any
from uuid import UUID

from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import settings
from app.core.exceptions import AppException
from app.core.security import hash_password, verify_password
from app.modules.admin.models import AdminAuditLog, AdminUser, SystemSetting
from app.modules.admin.panel_schemas import (
    AdminAstrologerFullUpdateRequest,
    AdminChangePasswordRequest,
    AdminCouponUpdateRequest,
    AdminHoroscopeEntry,
    AdminMarkSettledRequest,
    AdminNoticeCreateRequest,
    AdminNoticeRemindRequest,
    AdminOfferCreateRequest,
    AdminOfferUpdateRequest,
    AdminPanditCreateRequest,
    AdminPanditUpdateRequest,
    AdminPoojaRefundRequest,
    AdminPoojaUpdateRequest,
    AdminProfileUpdateRequest,
    AdminPushCreateRequest,
    AdminPushUpdateRequest,
    AdminVideoUpdateRequest,
)
from app.modules.astrologers.models import Astrologer
from app.modules.auth.models import User
from app.modules.auth.schemas import normalize_indian_phone
from app.modules.consultations.models import Consultation, ConsultationCategory
from app.modules.home.models import PromotionalBanner
from app.modules.notifications.models import AppNotification
from app.modules.poojas.models import PoojaBooking, PoojaItem
from app.modules.poojas.service import _to_booking_out
from app.modules.store.models import Coupon, StoreOrder, StoreProduct
from app.modules.store.service import _to_order_out
from app.modules.support.models import SupportTicket
from app.modules.videos.models import SubscriptionPlan, UserSubscription, VideoItem
from app.modules.wallet.models import Wallet, WalletTransaction
from app.modules.wallet.service import credit_wallet


async def _get_setting_json(db: AsyncSession, key: str, default: Any) -> Any:
    row = await db.get(SystemSetting, key)
    if not row or row.value is None:
        return default
    return row.value


async def _set_setting_json(
    db: AsyncSession,
    admin_id: str | None,
    key: str,
    value: Any,
    description: str | None = None,
    action: str = "update_panel_data",
) -> Any:
    row = await db.get(SystemSetting, key)
    before = row.value if row else None
    if row is None:
        row = SystemSetting(key=key, value=value, description=description)
        db.add(row)
    else:
        row.value = value
        if description is not None:
            row.description = description
    if admin_id:
        db.add(
            AdminAuditLog(
                admin_id=UUID(admin_id),
                action=action,
                entity_type="system_setting",
                entity_id=key,
                before_state=before if isinstance(before, dict) else {"data": before},
                after_state=value if isinstance(value, dict) else {"data": value},
            )
        )
    await db.commit()
    return value


# ---------------- Auth & Profile ----------------


async def update_admin_profile(
    db: AsyncSession, admin_id: str, payload: AdminProfileUpdateRequest
) -> AdminUser:
    admin = await db.get(AdminUser, UUID(admin_id))
    if not admin:
        raise AppException(code="NOT_FOUND", message="Admin not found", status_code=404)
    normalized_email = payload.email.lower().strip()
    if normalized_email != admin.email:
        existing = (
            await db.execute(select(AdminUser).where(AdminUser.email == normalized_email))
        ).scalar_one_or_none()
        if existing:
            raise AppException(code="EMAIL_EXISTS", message="Email already in use", status_code=409)
    admin.full_name = payload.full_name.strip()
    admin.email = normalized_email
    await db.commit()
    await db.refresh(admin)
    return admin


async def change_admin_password(
    db: AsyncSession, admin_id: str, payload: AdminChangePasswordRequest
) -> dict[str, str]:
    admin = await db.get(AdminUser, UUID(admin_id))
    if not admin:
        raise AppException(code="NOT_FOUND", message="Admin not found", status_code=404)
    if not verify_password(payload.current_password, admin.password_hash):
        raise AppException(
            code="INVALID_PASSWORD", message="Current password is incorrect", status_code=400
        )
    admin.password_hash = hash_password(payload.new_password)
    await db.commit()
    return {"message": "Password updated"}


async def request_admin_password_reset(db: AsyncSession, email: str) -> dict[str, str]:
    normalized = email.lower().strip()
    admin = (
        await db.execute(select(AdminUser).where(AdminUser.email == normalized))
    ).scalar_one_or_none()
    if not admin:
        raise AppException(
            code="NOT_FOUND", message="This email is not a registered admin email.", status_code=404
        )
    code = settings.OTP_STATIC_CODE or f"{secrets.randbelow(1000000):06d}"
    code_hash = hashlib.sha256(f"{normalized}:{code}".encode()).hexdigest()
    state = {
        "email": normalized,
        "code_hash": code_hash,
        "attempts_left": 5,
        "locked_until": None,
        "expires_at": (datetime.now(UTC) + timedelta(minutes=15)).isoformat(),
        "reset_token": None,
    }
    await _set_setting_json(db, None, f"admin_reset:{normalized}", state, "Admin password reset state")
    return {"message": "Verification code sent to your email."}


async def verify_admin_reset_code(db: AsyncSession, email: str, code: str) -> str:
    normalized = email.lower().strip()
    key = f"admin_reset:{normalized}"
    state = await _get_setting_json(db, key, None)
    if not state:
        raise AppException(code="RESET_NOT_FOUND", message="No reset request found", status_code=400)
    now = datetime.now(UTC)
    if state.get("locked_until") and now < datetime.fromisoformat(state["locked_until"]):
        raise AppException(
            code="RESET_LOCKED",
            message="Sign-in is locked for 15 minutes after 5 wrong tries.",
            status_code=429,
        )
    if now > datetime.fromisoformat(state["expires_at"]):
        raise AppException(code="CODE_EXPIRED", message="Verification code expired", status_code=400)

    expected_hash = state.get("code_hash")
    actual_hash = hashlib.sha256(f"{normalized}:{code}".encode()).hexdigest()
    if actual_hash != expected_hash:
        left = max(int(state.get("attempts_left", 5)) - 1, 0)
        state["attempts_left"] = left
        if left <= 0:
            state["locked_until"] = (now + timedelta(minutes=15)).isoformat()
        await _set_setting_json(db, None, key, state)
        msg = (
            "Too many wrong tries. Locked for 15 minutes."
            if left <= 0
            else f"Wrong code. {left} {'try' if left == 1 else 'tries'} left."
        )
        raise AppException(code="INVALID_CODE", message=msg, status_code=400)

    reset_token = secrets.token_urlsafe(32)
    state["reset_token"] = reset_token
    state["attempts_left"] = 5
    state["locked_until"] = None
    await _set_setting_json(db, None, key, state)
    return reset_token


async def complete_admin_password_reset(
    db: AsyncSession, reset_token: str, new_password: str
) -> dict[str, str]:
    rows = (
        await db.execute(select(SystemSetting).where(SystemSetting.key.like("admin_reset:%")))
    ).scalars().all()
    matched: SystemSetting | None = None
    for row in rows:
        if isinstance(row.value, dict) and row.value.get("reset_token") == reset_token:
            matched = row
            break
    if not matched:
        raise AppException(code="INVALID_TOKEN", message="Invalid or expired reset token", status_code=400)

    email = matched.value["email"]
    admin = (await db.execute(select(AdminUser).where(AdminUser.email == email))).scalar_one_or_none()
    if not admin:
        raise AppException(code="NOT_FOUND", message="Admin not found", status_code=404)

    admin.password_hash = hash_password(new_password)
    await db.delete(matched)
    await db.commit()
    return {"message": "Password reset successfully"}


# ---------------- Dashboard & Nav Counts ----------------


async def get_nav_counts(db: AsyncSession) -> dict[str, int]:
    live_count = int(
        (
            await db.execute(
                select(func.count())
                .select_from(Consultation)
                .where(Consultation.status.in_(["searching", "active"]))
            )
        ).scalar_one()
    )
    approvals_data = await _get_setting_json(
        db, "admin_approvals", {"number_changes": [], "deletions": [], "bank_changes": []}
    )
    pending_approvals = sum(
        1
        for k in ("number_changes", "deletions", "bank_changes")
        for r in approvals_data.get(k, [])
        if r.get("status") == "Pending"
    )
    pooja_count = int(
        (
            await db.execute(
                select(func.count())
                .select_from(PoojaBooking)
                .where(PoojaBooking.status == "confirmed")
            )
        ).scalar_one()
    )
    store_count = int(
        (
            await db.execute(
                select(func.count())
                .select_from(StoreOrder)
                .where(StoreOrder.status.in_(["placed", "confirmed", "preparing"]))
            )
        ).scalar_one()
    )
    support_count = int(
        (
            await db.execute(
                select(func.count())
                .select_from(SupportTicket)
                .where(SupportTicket.status == "open")
            )
        ).scalar_one()
    )
    return {
        "live": live_count,
        "approvals": pending_approvals,
        "pooja": pooja_count,
        "store": store_count,
        "support": support_count,
    }


async def get_dashboard_summary(db: AsyncSession) -> dict[str, Any]:
    nav = await get_nav_counts(db)
    total_users = int((await db.execute(select(func.count()).select_from(User))).scalar_one())
    blocked_users = int(
        (await db.execute(select(func.count()).select_from(User).where(User.is_blocked.is_(True)))).scalar_one()
    )
    total_astrologers = int((await db.execute(select(func.count()).select_from(Astrologer))).scalar_one())
    online_astrologers = int(
        (
            await db.execute(
                select(func.count()).select_from(Astrologer).where(Astrologer.is_online.is_(True))
            )
        ).scalar_one()
    )
    completed_sessions = int(
        (
            await db.execute(
                select(func.count())
                .select_from(Consultation)
                .where(Consultation.status == "completed")
            )
        ).scalar_one()
    )
    total_rev = (
        await db.execute(
            select(func.coalesce(func.sum(Consultation.amount_charged), 0)).where(
                Consultation.is_refunded.is_(False)
            )
        )
    ).scalar_one()
    return {
        "nav_counts": nav,
        "total_users": total_users,
        "active_users": total_users - blocked_users,
        "total_astrologers": total_astrologers,
        "online_astrologers": online_astrologers,
        "live_sessions_count": nav["live"],
        "completed_sessions_count": completed_sessions,
        "total_session_revenue": float(total_rev or 0),
        "pending_pooja_orders": nav["pooja"],
        "pending_store_orders": nav["store"],
        "open_support_tickets": nav["support"],
    }


# ---------------- Sessions ----------------


async def _serialize_sessions(db: AsyncSession, rows: list[Consultation]) -> list[dict[str, Any]]:
    if not rows:
        return []
    user_ids = {r.user_id for r in rows}
    astro_ids = {r.astrologer_id for r in rows if r.astrologer_id}
    cat_ids = {r.category_id for r in rows if r.category_id}

    users_map = {
        u.id: u
        for u in (await db.execute(select(User).where(User.id.in_(user_ids)))).scalars().all()
    }
    astros_map = (
        {
            a.id: a
            for a in (await db.execute(select(Astrologer).where(Astrologer.id.in_(astro_ids))))
            .scalars()
            .all()
        }
        if astro_ids
        else {}
    )
    cats_map = (
        {
            c.id: c
            for c in (
                await db.execute(
                    select(ConsultationCategory).where(ConsultationCategory.id.in_(cat_ids))
                )
            )
            .scalars()
            .all()
        }
        if cat_ids
        else {}
    )

    out = []
    for c in rows:
        u = users_map.get(c.user_id)
        a = astros_map.get(c.astrologer_id) if c.astrologer_id else None
        cat = cats_map.get(c.category_id) if c.category_id else None
        out.append(
            {
                "id": c.id,
                "user_id": c.user_id,
                "user_name": (u.full_name or u.phone) if u else "Unknown",
                "user_phone": u.phone if u else "—",
                "astrologer_id": c.astrologer_id,
                "astrologer_name": a.name if a else "Unassigned",
                "consultation_type": c.consultation_type,
                "mode": c.mode,
                "status": c.status,
                "category_name": cat.name if cat else None,
                "duration_seconds": c.duration_seconds,
                "rate_per_minute": float(c.rate_per_minute),
                "amount_charged": float(c.amount_charged),
                "is_refunded": c.is_refunded,
                "requested_at": c.requested_at,
                "accepted_at": c.accepted_at,
                "ended_at": c.ended_at,
            }
        )
    return out


async def list_live_sessions(db: AsyncSession) -> list[dict[str, Any]]:
    rows = list(
        (
            await db.execute(
                select(Consultation)
                .where(Consultation.status.in_(["searching", "active"]))
                .order_by(Consultation.requested_at.desc())
            )
        )
        .scalars()
        .all()
    )
    return await _serialize_sessions(db, rows)


async def list_session_history(db: AsyncSession, limit: int = 100) -> list[dict[str, Any]]:
    rows = list(
        (
            await db.execute(
                select(Consultation)
                .where(Consultation.status.notin_(["searching", "active"]))
                .order_by(Consultation.requested_at.desc())
                .limit(limit)
            )
        )
        .scalars()
        .all()
    )
    return await _serialize_sessions(db, rows)


async def end_live_session(db: AsyncSession, admin_id: str, session_id: UUID) -> dict[str, Any]:
    c = await db.get(Consultation, session_id)
    if not c:
        raise AppException(code="NOT_FOUND", message="Session not found", status_code=404)
    now = datetime.now(UTC)
    c.status = "cancelled"
    c.ended_at = now
    if c.accepted_at and c.duration_seconds == 0:
        c.duration_seconds = max(0, int((now - c.accepted_at).total_seconds()))
    db.add(
        AdminAuditLog(
            admin_id=UUID(admin_id),
            action="end_session",
            entity_type="consultation",
            entity_id=str(c.id),
            after_state={"status": "cancelled"},
        )
    )
    await db.commit()
    return {"message": "Session ended"}


async def refund_session(db: AsyncSession, admin_id: str, session_id: UUID) -> dict[str, Any]:
    c = await db.get(Consultation, session_id)
    if not c:
        raise AppException(code="NOT_FOUND", message="Session not found", status_code=404)
    if c.is_refunded:
        raise AppException(code="ALREADY_REFUNDED", message="Session already refunded", status_code=400)
    c.is_refunded = True
    if c.amount_charged > 0:
        await credit_wallet(
            db=db,
            user_id=c.user_id,
            amount=Decimal(str(c.amount_charged)),
            txn_type="refund",
            description=f"Admin refund for consultation {c.id}",
        )
    db.add(
        AdminAuditLog(
            admin_id=UUID(admin_id),
            action="refund_session",
            entity_type="consultation",
            entity_id=str(c.id),
            after_state={"is_refunded": True, "amount": float(c.amount_charged)},
        )
    )
    await db.commit()
    return {"message": "Session refunded"}


# ---------------- Users Detail & Astrologers Full Update ----------------


async def get_user_full_detail(db: AsyncSession, user_id: UUID) -> dict[str, Any]:
    u = await db.get(User, user_id)
    if not u:
        raise AppException(code="USER_NOT_FOUND", message="User not found", status_code=404)
    wallet = (
        await db.execute(select(Wallet).where(Wallet.user_id == user_id))
    ).scalar_one_or_none()
    consults = list(
        (
            await db.execute(
                select(Consultation)
                .where(Consultation.user_id == user_id)
                .order_by(Consultation.requested_at.desc())
                .limit(50)
            )
        )
        .scalars()
        .all()
    )
    sub = (
        await db.execute(
            select(UserSubscription)
            .where(UserSubscription.user_id == user_id, UserSubscription.status == "active")
            .order_by(UserSubscription.created_at.desc())
        )
    ).scalar_one_or_none()
    plan_name = None
    if sub:
        plan = await db.get(SubscriptionPlan, sub.plan_id)
        plan_name = plan.name if plan else "Premium"
    bookings = list(
        (
            await db.execute(
                select(PoojaBooking)
                .where(PoojaBooking.user_id == user_id)
                .order_by(PoojaBooking.created_at.desc())
                .limit(20)
            )
        )
        .scalars()
        .all()
    )
    return {
        "user": {
            "id": str(u.id),
            "phone": u.phone,
            "full_name": u.full_name,
            "gender": u.gender,
            "birth_date": u.birth_date.isoformat() if u.birth_date else None,
            "birth_time": u.birth_time.isoformat() if u.birth_time else None,
            "birth_time_unknown": u.birth_time_unknown,
            "birth_place": u.birth_place,
            "language": u.language,
            "is_onboarded": u.is_onboarded,
            "is_blocked": u.is_blocked,
            "free_chat_used": u.free_chat_used,
            "created_at": u.created_at.isoformat(),
        },
        "wallet_balance": float(wallet.balance) if wallet else 0.0,
        "sessions_count": len(consults),
        "premium_plan": plan_name,
        "consultations": await _serialize_sessions(db, consults),
        "pooja_bookings": [_to_booking_out(b).model_dump() for b in bookings],
    }


async def get_astrologer_detail(db: AsyncSession, astrologer_id: UUID) -> Astrologer:
    astro = await db.get(Astrologer, astrologer_id)
    if not astro:
        raise AppException(code="NOT_FOUND", message="Astrologer not found", status_code=404)
    return astro


async def update_astrologer_full(
    db: AsyncSession, admin_id: str, astrologer_id: UUID, payload: AdminAstrologerFullUpdateRequest
) -> Astrologer:
    astro = await get_astrologer_detail(db, astrologer_id)
    if payload.name is not None:
        astro.name = payload.name.strip()
    if payload.phone is not None:
        astro.phone = normalize_indian_phone(payload.phone)
    if payload.photo_url is not None:
        astro.photo_url = payload.photo_url
    if payload.bio is not None:
        astro.bio = payload.bio
    if payload.specialities is not None:
        astro.specialities = payload.specialities
    if payload.languages is not None:
        astro.languages = payload.languages
    if payload.experience_years is not None:
        astro.experience_years = payload.experience_years
    if payload.rate_per_minute is not None:
        astro.rate_per_minute = payload.rate_per_minute
    if payload.referral_code is not None:
        astro.referral_code = payload.referral_code.strip() or None
    if payload.is_online is not None:
        astro.is_online = payload.is_online
    if payload.is_enrolled_free_chat is not None:
        astro.is_enrolled_free_chat = payload.is_enrolled_free_chat
    if payload.is_active is not None:
        astro.is_active = payload.is_active
    for field in (
        "email",
        "gender",
        "city",
        "remedy_commission",
        "pan",
        "aadhaar_last4",
        "account_holder",
        "account_number",
        "ifsc",
        "account_type",
        "bank",
    ):
        val = getattr(payload, field)
        if val is not None:
            setattr(astro, field, val)
    db.add(
        AdminAuditLog(
            admin_id=UUID(admin_id),
            action="update_astrologer_full",
            entity_type="astrologer",
            entity_id=str(astro.id),
            after_state=payload.model_dump(exclude_none=True),
        )
    )
    await db.commit()
    await db.refresh(astro)
    return astro


# ---------------- Transactions & Subscriptions ----------------


async def list_transactions_admin(db: AsyncSession, limit: int = 200) -> list[dict[str, Any]]:
    rows = list(
        (
            await db.execute(
                select(WalletTransaction).order_by(WalletTransaction.created_at.desc()).limit(limit)
            )
        )
        .scalars()
        .all()
    )
    if not rows:
        return []
    user_ids = {r.user_id for r in rows}
    users_map = {
        u.id: u
        for u in (await db.execute(select(User).where(User.id.in_(user_ids)))).scalars().all()
    }
    return [
        {
            "id": r.id,
            "user_id": r.user_id,
            "user_name": (users_map[r.user_id].full_name or users_map[r.user_id].phone)
            if r.user_id in users_map
            else "Unknown",
            "txn_type": r.txn_type,
            "direction": r.direction,
            "amount": float(r.amount),
            "balance_after": float(r.balance_after),
            "status": r.status,
            "gateway_payment_id": r.gateway_payment_id,
            "description": r.description,
            "created_at": r.created_at,
        }
        for r in rows
    ]


async def list_subscriptions_admin(db: AsyncSession, limit: int = 100) -> list[dict[str, Any]]:
    rows = list(
        (
            await db.execute(
                select(UserSubscription).order_by(UserSubscription.created_at.desc()).limit(limit)
            )
        )
        .scalars()
        .all()
    )
    if not rows:
        return []
    user_ids = {r.user_id for r in rows}
    plan_ids = {r.plan_id for r in rows}
    astro_ids = {r.referred_by_astrologer_id for r in rows if r.referred_by_astrologer_id}
    users_map = {
        u.id: u for u in (await db.execute(select(User).where(User.id.in_(user_ids)))).scalars().all()
    }
    plans_map = {
        p.id: p
        for p in (await db.execute(select(SubscriptionPlan).where(SubscriptionPlan.id.in_(plan_ids))))
        .scalars()
        .all()
    }
    astros_map = (
        {
            a.id: a
            for a in (await db.execute(select(Astrologer).where(Astrologer.id.in_(astro_ids))))
            .scalars()
            .all()
        }
        if astro_ids
        else {}
    )
    out = []
    for r in rows:
        u = users_map.get(r.user_id)
        p = plans_map.get(r.plan_id)
        a = astros_map.get(r.referred_by_astrologer_id) if r.referred_by_astrologer_id else None
        out.append(
            {
                "id": r.id,
                "user_id": r.user_id,
                "user_name": (u.full_name or u.phone) if u else "Unknown",
                "plan_name": p.name if p else "Premium",
                "billing_cycle": p.billing_cycle if p else "monthly",
                "plan_price": float(p.price) if p else 0.0,
                "status": r.status,
                "referral_code_used": r.referral_code_used,
                "referrer_name": a.name if a else None,
                "current_period_start": r.current_period_start,
                "current_period_end": r.current_period_end,
                "created_at": r.created_at,
            }
        )
    return out


# ---------------- Poojas, Orders, Coupons, Videos, Banners ----------------


async def update_pooja_admin(
    db: AsyncSession, admin_id: str, pooja_id: UUID, payload: AdminPoojaUpdateRequest
) -> PoojaItem:
    pooja = await db.get(PoojaItem, pooja_id)
    if not pooja:
        raise AppException(code="NOT_FOUND", message="Pooja not found", status_code=404)
    updates = payload.model_dump(exclude_unset=True)
    for field, val in updates.items():
        if field in ("online_price", "offline_price", "premium_price"):
            if val is not None:
                setattr(pooja, field, Decimal(str(val)))
            elif field == "premium_price":
                setattr(pooja, field, None)
        elif val is not None:
            setattr(pooja, field, val)
    db.add(
        AdminAuditLog(
            admin_id=UUID(admin_id),
            action="update_pooja",
            entity_type="pooja",
            entity_id=str(pooja.id),
            after_state=updates,
        )
    )
    await db.commit()
    await db.refresh(pooja)
    return pooja


async def get_pooja_booking_admin(db: AsyncSession, booking_id: UUID):
    booking = await db.get(PoojaBooking, booking_id)
    if not booking:
        raise AppException(code="NOT_FOUND", message="Pooja booking not found", status_code=404)
    return _to_booking_out(booking)


async def refund_pooja_booking_admin(
    db: AsyncSession, admin_id: str, booking_id: UUID, payload: AdminPoojaRefundRequest
):
    booking = await db.get(PoojaBooking, booking_id)
    if not booking:
        raise AppException(code="NOT_FOUND", message="Pooja booking not found", status_code=404)
    booking.status = "cancelled"
    booking.payment_status = "refunded"
    if payload.refund_to == "Wallet":
        await credit_wallet(
            db=db,
            user_id=booking.user_id,
            amount=Decimal(str(payload.amount)),
            txn_type="refund",
            description=f"Pooja refund ({booking.booking_number}): {payload.reason}",
        )
    db.add(
        AdminAuditLog(
            admin_id=UUID(admin_id),
            action="refund_pooja_booking",
            entity_type="pooja_booking",
            entity_id=str(booking.id),
            after_state=payload.model_dump(),
        )
    )
    await db.commit()
    await db.refresh(booking)
    return _to_booking_out(booking)


async def get_order_admin(db: AsyncSession, order_id: UUID):
    order = await db.get(StoreOrder, order_id)
    if not order:
        raise AppException(code="NOT_FOUND", message="Order not found", status_code=404)
    return _to_order_out(order)


async def get_product_admin(db: AsyncSession, product_id: UUID) -> StoreProduct:
    product = await db.get(StoreProduct, product_id)
    if not product:
        raise AppException(code="NOT_FOUND", message="Product not found", status_code=404)
    return product


async def update_coupon_admin(
    db: AsyncSession, admin_id: str, coupon_id: UUID, payload: AdminCouponUpdateRequest
) -> Coupon:
    from app.modules.admin.service import _apply_coupon_meta, _get_coupon_meta, _save_coupon_meta

    coupon = await db.get(Coupon, coupon_id)
    if not coupon:
        raise AppException(code="NOT_FOUND", message="Coupon not found", status_code=404)
    if payload.is_active is not None:
        coupon.is_active = payload.is_active
    if payload.discount_type is not None:
        coupon.discount_type = payload.discount_type
    if payload.discount_value is not None:
        coupon.discount_value = Decimal(str(payload.discount_value))
    if payload.min_order_amount is not None:
        coupon.min_order_amount = Decimal(str(payload.min_order_amount))
    if payload.clear_expiry:
        coupon.expires_at = None
    elif payload.expires_at is not None:
        coupon.expires_at = payload.expires_at

    meta_map = dict(await _get_coupon_meta(db))
    key = coupon.code.upper()
    entry = dict(meta_map.get(key) or {})
    if payload.used_on is not None:
        entry["used_on"] = payload.used_on
    if payload.clear_usage_limit:
        entry["usage_limit"] = None
    elif payload.usage_limit is not None:
        entry["usage_limit"] = payload.usage_limit
    meta_map[key] = entry
    await _save_coupon_meta(db, meta_map, admin_id)

    db.add(
        AdminAuditLog(
            admin_id=UUID(admin_id),
            action="update_coupon",
            entity_type="coupon",
            entity_id=str(coupon.id),
            after_state=payload.model_dump(exclude_none=True),
        )
    )
    await db.commit()
    await db.refresh(coupon)
    _apply_coupon_meta(coupon, entry)
    return coupon


async def update_video_admin(
    db: AsyncSession, admin_id: str, video_id: UUID, payload: AdminVideoUpdateRequest
) -> VideoItem:
    video = await db.get(VideoItem, video_id)
    if not video:
        raise AppException(code="NOT_FOUND", message="Video not found", status_code=404)
    for field, val in payload.model_dump(exclude_none=True).items():
        setattr(video, field, val)
    db.add(
        AdminAuditLog(
            admin_id=UUID(admin_id),
            action="update_video",
            entity_type="video",
            entity_id=str(video.id),
            after_state=payload.model_dump(exclude_none=True),
        )
    )
    await db.commit()
    await db.refresh(video)
    return video


async def delete_banner_admin(db: AsyncSession, admin_id: str, banner_id: UUID) -> dict[str, bool]:
    banner = await db.get(PromotionalBanner, banner_id)
    if not banner:
        raise AppException(code="NOT_FOUND", message="Banner not found", status_code=404)
    await db.delete(banner)
    db.add(
        AdminAuditLog(
            admin_id=UUID(admin_id),
            action="delete_banner",
            entity_type="banner",
            entity_id=str(banner_id),
        )
    )
    await db.commit()
    return {"deleted": True}


# ---------------- SystemSetting-backed Admin Collections ----------------


async def get_approvals(db: AsyncSession) -> dict[str, list[dict[str, Any]]]:
    return await _get_setting_json(
        db, "admin_approvals", {"number_changes": [], "deletions": [], "bank_changes": []}
    )


async def act_on_approval(
    db: AsyncSession,
    admin_id: str,
    kind: str,
    request_id: str,
    approve: bool,
    reason: str | None = None,
) -> dict[str, list[dict[str, Any]]]:
    if kind not in ("number_changes", "deletions", "bank_changes"):
        raise AppException(code="INVALID_KIND", message="Invalid approval kind", status_code=400)
    data = await get_approvals(db)
    items = data.get(kind, [])
    found = False
    for item in items:
        if item.get("id") == request_id:
            item["status"] = "Approved" if approve else "Rejected"
            if not approve and reason:
                item["rejectReason"] = reason
            found = True
            break
    if not found:
        raise AppException(code="NOT_FOUND", message="Approval request not found", status_code=404)
    return await _set_setting_json(db, admin_id, "admin_approvals", data, action="act_on_approval")


async def settle_deletion_request(
    db: AsyncSession, admin_id: str, request_id: str, utr: str
) -> dict[str, list[dict[str, Any]]]:
    data = await get_approvals(db)
    for item in data.get("deletions", []):
        if item.get("id") == request_id:
            unsettled = item.get("unsettled", 0)
            item["lastSettlement"] = f"₹{unsettled:,} · paid · UTR {utr}"
            item["unsettled"] = 0
            return await _set_setting_json(
                db, admin_id, "admin_approvals", data, action="settle_deletion"
            )
    raise AppException(code="NOT_FOUND", message="Deletion request not found", status_code=404)


async def get_settlements(db: AsyncSession) -> dict[str, Any]:
    return await _get_setting_json(db, "admin_settlements", {"pending": [], "history": []})


async def mark_settlements_settled(
    db: AsyncSession, admin_id: str, payload: AdminMarkSettledRequest
) -> dict[str, Any]:
    data = await get_settlements(db)
    pending = data.get("pending", [])
    history = data.get("history", [])
    short_date = payload.date
    for s in pending:
        if s.get("id") in payload.ids:
            s["status"] = "Settled"
            s["utr"] = payload.utr
            s["settledOn"] = short_date
            s["note"] = payload.note
            earned = s.get("consultations", 0) + s.get("remedy", 0) + s.get("referral", 0)
            history.insert(
                0,
                {
                    "ref": s["id"],
                    "astrologerId": s.get("astrologerId"),
                    "astrologerName": s.get("astrologerName"),
                    "month": "Current",
                    "earned": earned,
                    "settled": earned,
                    "settledOn": short_date,
                    "bank": s.get("bank"),
                    "utr": payload.utr,
                    "status": "Paid",
                },
            )
    data["pending"] = pending
    data["history"] = history
    return await _set_setting_json(db, admin_id, "admin_settlements", data, action="mark_settled")


async def list_pandits(db: AsyncSession) -> list[dict[str, Any]]:
    return await _get_setting_json(db, "admin_pandits", [])


async def create_pandit(
    db: AsyncSession, admin_id: str, payload: AdminPanditCreateRequest
) -> dict[str, Any]:
    pandits = await list_pandits(db)
    new_pandit = {
        "id": f"P-{len(pandits) + 1:02d}",
        "name": payload.name,
        "mobile": payload.mobile,
        "modes": payload.modes,
        "city": payload.city,
        "active": payload.active,
        "poojas": 0,
    }
    pandits.append(new_pandit)
    await _set_setting_json(db, admin_id, "admin_pandits", pandits, action="create_pandit")
    return new_pandit


async def update_pandit(
    db: AsyncSession, admin_id: str, pandit_id: str, payload: AdminPanditUpdateRequest
) -> dict[str, Any]:
    pandits = await list_pandits(db)
    for p in pandits:
        if p.get("id") == pandit_id:
            for k, v in payload.model_dump(exclude_none=True).items():
                p[k] = v
            await _set_setting_json(db, admin_id, "admin_pandits", pandits, action="update_pandit")
            return p
    raise AppException(code="NOT_FOUND", message="Pandit not found", status_code=404)


async def list_offers(db: AsyncSession) -> list[dict[str, Any]]:
    return await _get_setting_json(db, "admin_offers", [])


async def create_offer(
    db: AsyncSession, admin_id: str, payload: AdminOfferCreateRequest
) -> dict[str, Any]:
    offers = await list_offers(db)
    new_offer = {
        "id": f"offer_{uuid.uuid4().hex[:8]}",
        **payload.model_dump(),
    }
    offers.insert(0, new_offer)
    await _set_setting_json(db, admin_id, "admin_offers", offers, action="create_offer")
    return new_offer


async def update_offer(
    db: AsyncSession, admin_id: str, offer_id: str, payload: AdminOfferUpdateRequest
) -> dict[str, Any]:
    offers = await list_offers(db)
    for o in offers:
        if o.get("id") == offer_id:
            for k, v in payload.model_dump(exclude_none=True).items():
                o[k] = v
            await _set_setting_json(db, admin_id, "admin_offers", offers, action="update_offer")
            return o
    raise AppException(code="NOT_FOUND", message="Offer not found", status_code=404)


async def delete_offer(db: AsyncSession, admin_id: str, offer_id: str) -> dict[str, str]:
    offers = await list_offers(db)
    remaining = [o for o in offers if o.get("id") != offer_id]
    if len(remaining) == len(offers):
        raise AppException(code="NOT_FOUND", message="Offer not found", status_code=404)
    await _set_setting_json(db, admin_id, "admin_offers", remaining, action="delete_offer")
    return {"status": "deleted"}


async def get_offers_summary(db: AsyncSession) -> dict[str, Any]:
    total_astrologers = int(
        (
            await db.execute(
                select(func.count()).select_from(Astrologer).where(Astrologer.is_active.is_(True))
            )
        ).scalar_one()
    )
    offers = await list_offers(db)
    has_live_offers = any(bool(o.get("live")) for o in offers)
    astrologers_using_offers = 0
    if has_live_offers:
        astrologers_using_offers = int(
            (
                await db.execute(
                    select(func.count())
                    .select_from(Astrologer)
                    .where(
                        Astrologer.is_active.is_(True),
                        Astrologer.is_enrolled_free_chat.is_(True),
                    )
                )
            ).scalar_one()
        )
    now = datetime.now(UTC)
    month_start = now.replace(day=1, hour=0, minute=0, second=0, microsecond=0)
    discount_row = (
        await db.execute(
            select(
                func.coalesce(func.sum(StoreOrder.discount_amount), 0),
                func.count(StoreOrder.id),
            ).where(
                StoreOrder.created_at >= month_start,
                StoreOrder.discount_amount > 0,
                StoreOrder.payment_status != "failed",
                StoreOrder.status != "cancelled",
            )
        )
    ).one()
    return {
        "astrologers_using_offers": astrologers_using_offers,
        "total_astrologers": total_astrologers,
        "monthly_coupon_discount": float(discount_row[0] or 0),
        "monthly_discount_orders": int(discount_row[1] or 0),
        "month_label": now.strftime("%b"),
    }


async def list_horoscope(db: AsyncSession) -> list[dict[str, Any]]:
    return await _get_setting_json(db, "admin_horoscope", [])


async def upsert_horoscope_sign(
    db: AsyncSession, admin_id: str, sign: str, entry: AdminHoroscopeEntry
) -> list[dict[str, Any]]:
    items = await list_horoscope(db)
    updated = False
    entry_dict = entry.model_dump()
    for i, item in enumerate(items):
        if item.get("sign", "").lower() == sign.lower():
            items[i] = entry_dict
            updated = True
            break
    if not updated:
        items.append(entry_dict)
    return await _set_setting_json(db, admin_id, "admin_horoscope", items, action="upsert_horoscope")


def _sync_notice_counts(notice: dict[str, Any]) -> dict[str, Any]:
    recipients = notice.get("recipients")
    if isinstance(recipients, list) and recipients:
        notice["total"] = len(recipients)
        notice["read"] = sum(1 for r in recipients if r.get("read"))
    return notice


def _resolve_notice_target(payload: AdminNoticeCreateRequest) -> tuple[str, str | None]:
    target = (payload.target or "").strip().lower()
    if payload.targetAstrologerId:
        return "single", payload.targetAstrologerId
    if target in ("all", "online"):
        return target, None
    if payload.target:
        return "single", payload.target
    sent_lower = payload.sentTo.strip().lower()
    if sent_lower.startswith("online"):
        return "online", None
    return "all", None


async def list_notices(db: AsyncSession) -> list[dict[str, Any]]:
    notices = await _get_setting_json(db, "admin_notices", [])
    return [_sync_notice_counts(dict(n)) for n in notices]


async def create_notice(
    db: AsyncSession, admin_id: str, payload: AdminNoticeCreateRequest
) -> dict[str, Any]:
    notices = await _get_setting_json(db, "admin_notices", [])
    scope, astrologer_id = _resolve_notice_target(payload)

    stmt = select(Astrologer).where(Astrologer.is_active.is_(True))
    if scope == "online":
        stmt = stmt.where(Astrologer.is_online.is_(True))
    elif scope == "single" and astrologer_id:
        try:
            stmt = stmt.where(Astrologer.id == UUID(astrologer_id))
        except ValueError:
            stmt = stmt.where(Astrologer.id == None)  # noqa: E711

    astrologers = list((await db.execute(stmt.order_by(Astrologer.name.asc()))).scalars().all())
    recipients = [
        {
            "astrologerId": str(a.id),
            "astrologerName": a.name,
            "read": False,
            "readAt": None,
            "acknowledged": None,
            "remindedAt": None,
        }
        for a in astrologers
    ]

    total = len(recipients) if recipients else payload.total
    if scope == "single":
        sent_to = "1 astrologer" if total <= 1 else f"{total} astrologers"
    elif scope == "online":
        sent_to = f"Online · {total}"
    else:
        sent_to = f"All · {total}"

    due = f" · due {payload.dueDate}" if payload.dueDate else ""
    item = {
        "id": f"N-{int(datetime.now(UTC).timestamp() * 1000)}",
        "subject": payload.subject,
        "message": payload.message,
        "type": payload.type,
        "sentTo": sent_to,
        "read": 0,
        "total": total,
        "dueDate": payload.dueDate,
        "acknowledge": payload.acknowledge,
        "sentLabel": f"{datetime.now(UTC).strftime('%d %b')}{due}",
        "target": payload.target or scope,
        "targetAstrologerId": astrologer_id,
        "recipients": recipients,
    }
    notices.insert(0, item)
    await _set_setting_json(db, admin_id, "admin_notices", notices, action="create_notice")

    # Best-effort in-app notification for astrologers who have a matching User account by phone.
    phones = [a.phone for a in astrologers if a.phone]
    if phones:
        users = list((await db.execute(select(User).where(User.phone.in_(phones)))).scalars().all())
        for user in users:
            db.add(
                AppNotification(
                    user_id=user.id,
                    title=f"{payload.type}: {payload.subject}",
                    body=payload.message,
                    category="notice",
                    reference_type="admin_notice",
                )
            )
        if users:
            await db.commit()

    return item


async def get_notice_acknowledgements(db: AsyncSession, notice_id: str) -> list[dict[str, Any]]:
    notices = await _get_setting_json(db, "admin_notices", [])
    for n in notices:
        if n.get("id") == notice_id:
            recipients = n.get("recipients")
            return recipients if isinstance(recipients, list) else []
    raise AppException(code="NOTICE_NOT_FOUND", message="Notice not found", status_code=404)


async def remind_notice(
    db: AsyncSession,
    admin_id: str,
    notice_id: str,
    payload: AdminNoticeRemindRequest | None = None,
) -> dict[str, Any]:
    notices = await _get_setting_json(db, "admin_notices", [])
    target_notice: dict[str, Any] | None = None
    for n in notices:
        if n.get("id") == notice_id:
            target_notice = n
            break
    if not target_notice:
        raise AppException(code="NOTICE_NOT_FOUND", message="Notice not found", status_code=404)

    astro_id = payload.astrologer_id if payload else None
    recipients = target_notice.get("recipients") or []
    now_iso = datetime.now(UTC).isoformat()
    reminded_ids: list[str] = []

    for r in recipients:
        if astro_id and r.get("astrologerId") != astro_id:
            continue
        if not astro_id and r.get("read"):
            continue
        r["remindedAt"] = now_iso
        if r.get("astrologerId"):
            reminded_ids.append(r["astrologerId"])

    if astro_id and not reminded_ids:
        reminded_ids.append(astro_id)

    await _set_setting_json(db, admin_id, "admin_notices", notices, action="remind_notice")

    # Send in-app notification to reminded astrologers if they have a matching User account.
    valid_uuids: list[UUID] = []
    for aid in reminded_ids:
        try:
            valid_uuids.append(UUID(aid))
        except ValueError:
            pass
    if valid_uuids:
        astros = list(
            (await db.execute(select(Astrologer).where(Astrologer.id.in_(valid_uuids))))
            .scalars()
            .all()
        )
        phones = [a.phone for a in astros if a.phone]
        if phones:
            users = list(
                (await db.execute(select(User).where(User.phone.in_(phones)))).scalars().all()
            )
            for user in users:
                db.add(
                    AppNotification(
                        user_id=user.id,
                        title=f"Reminder: {target_notice.get('subject', 'Notice')}",
                        body=target_notice.get("message", ""),
                        category="notice",
                        reference_type="admin_notice",
                    )
                )
            if users:
                await db.commit()

    return {"notice_id": notice_id, "reminded": len(reminded_ids)}


async def list_astrologer_notices(db: AsyncSession, astrologer: Astrologer) -> list[dict[str, Any]]:
    notices = await _get_setting_json(db, "admin_notices", [])
    astro_id = str(astrologer.id)
    result: list[dict[str, Any]] = []
    for n in notices:
        recipients = n.get("recipients")
        if isinstance(recipients, list) and recipients:
            match = next((r for r in recipients if r.get("astrologerId") == astro_id), None)
            if not match:
                continue
            read = bool(match.get("read"))
            acknowledged = match.get("acknowledged")
        else:
            target = (n.get("target") or "all").lower()
            if target not in ("all", "online") and n.get("targetAstrologerId") != astro_id:
                continue
            read = False
            acknowledged = None

        result.append(
            {
                "id": n.get("id"),
                "subject": n.get("subject"),
                "message": n.get("message"),
                "type": n.get("type"),
                "dueDate": n.get("dueDate"),
                "acknowledge": bool(n.get("acknowledge", True)),
                "sentLabel": n.get("sentLabel"),
                "read": read,
                "acknowledged": acknowledged,
            }
        )
    return result


async def mark_astrologer_notice(
    db: AsyncSession, astrologer: Astrologer, notice_id: str, acknowledge: bool = False
) -> dict[str, Any]:
    notices = await _get_setting_json(db, "admin_notices", [])
    astro_id = str(astrologer.id)
    now_dt = datetime.now(UTC)
    now_label = now_dt.strftime("%d %b, %I:%M %p")

    for n in notices:
        if n.get("id") != notice_id:
            continue
        recipients = n.setdefault("recipients", [])
        match = next((r for r in recipients if r.get("astrologerId") == astro_id), None)
        if not match:
            match = {
                "astrologerId": astro_id,
                "astrologerName": astrologer.name,
                "read": False,
                "readAt": None,
                "acknowledged": None,
                "remindedAt": None,
            }
            recipients.append(match)
        match["read"] = True
        if not match.get("readAt"):
            match["readAt"] = now_dt.isoformat()
        if acknowledge and not match.get("acknowledged"):
            match["acknowledged"] = now_label
        _sync_notice_counts(n)
        await _set_setting_json(db, None, "admin_notices", notices, action="astrologer_notice_ack")
        return {
            "id": n.get("id"),
            "read": True,
            "acknowledged": match.get("acknowledged"),
        }

    raise AppException(code="NOTICE_NOT_FOUND", message="Notice not found", status_code=404)


async def list_push_notifications(db: AsyncSession) -> list[dict[str, Any]]:
    return await _get_setting_json(db, "admin_push_notifications", [])


async def create_push_notification(
    db: AsyncSession, admin_id: str, payload: AdminPushCreateRequest
) -> dict[str, Any]:
    pushes = await list_push_notifications(db)
    item = {
        "id": f"PU-{int(datetime.now(UTC).timestamp() * 1000)}",
        "title": payload.title,
        "message": payload.message,
        "opens": payload.opens,
        "audience": payload.audience,
        "when": payload.when,
        "opened": "—",
        "status": payload.status,
    }
    pushes.insert(0, item)
    await _set_setting_json(
        db, admin_id, "admin_push_notifications", pushes, action="create_push"
    )
    return item


async def update_push_notification(
    db: AsyncSession, admin_id: str, push_id: str, payload: AdminPushUpdateRequest
) -> dict[str, Any]:
    pushes = await list_push_notifications(db)
    for p in pushes:
        if p.get("id") == push_id:
            for k, v in payload.model_dump(exclude_none=True).items():
                p[k] = v
            await _set_setting_json(
                db, admin_id, "admin_push_notifications", pushes, action="update_push"
            )
            return p
    raise AppException(code="NOT_FOUND", message="Push notification not found", status_code=404)
