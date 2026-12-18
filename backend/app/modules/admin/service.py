import hashlib
import hmac
import secrets
import uuid
from datetime import UTC, datetime, timedelta
from typing import Any
from uuid import UUID

from sqlalchemy import func, or_, select, update
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import settings
from app.core.exceptions import AppException
from app.core.pagination import PaginatedResponse, PaginationParams
from app.core.security import create_admin_access_token, hash_password, verify_password
from app.modules.admin.models import AdminAuditLog, AdminRefreshToken, AdminUser, SystemSetting
from app.modules.admin.schemas import (
    AdminBannerCreateRequest,
    AdminBannerUpdateRequest,
    AdminCategoryCreateRequest,
    AdminCategoryUpdateRequest,
    AdminCouponCreateRequest,
    AdminCreateAstrologerRequest,
    AdminFaqCreateRequest,
    AdminFaqUpdateRequest,
    AdminLegalPageUpsertRequest,
    AdminOrderStatusUpdateRequest,
    AdminPlanCreateRequest,
    AdminPlanUpdateRequest,
    AdminPoojaBookingUpdateRequest,
    AdminPoojaCreateRequest,
    AdminProductCreateRequest,
    AdminProductUpdateRequest,
    AdminSendNotificationRequest,
    AdminSettleCommissionRequest,
    AdminSupportContactUpdateRequest,
    AdminSupportTicketReplyRequest,
    AdminUpdateAstrologerRequest,
    AdminVideoCreateRequest,
)
from app.modules.astrologers.models import Astrologer
from app.modules.auth.models import RefreshToken, User
from app.modules.consultations.models import ConsultationCategory
from app.modules.home.models import PromotionalBanner
from app.modules.notifications.models import AppNotification
from app.modules.notifications.service import create_notification
from app.modules.poojas.models import PoojaBooking, PoojaItem
from app.modules.poojas.service import _to_booking_out, compute_ist_slot_utc
from app.modules.reviews.models import AstrologerReview
from app.modules.reviews.service import recalculate_astrologer_rating
from app.modules.store.models import Coupon, StoreOrder, StoreOrderItem, StoreProduct
from app.modules.store.service import _to_order_out
from app.modules.support.models import LegalPage, SupportFaq, SupportMessage, SupportTicket
from app.modules.support.schemas import (
    LegalPageOut,
    SupportContactOut,
    SupportMessageOut,
    SupportTicketDetailOut,
    SupportTicketListOut,
    SupportTicketOut,
)
from app.modules.support.service import (
    DEFAULT_LEGAL_PAGES,
    SUPPORT_CONTACT_SETTING_KEY,
    get_support_contact,
)
from app.modules.videos.models import AstrologerReferralCommission, SubscriptionPlan, VideoItem
from app.modules.wallet.service import credit_wallet


def _hash_admin_refresh_token(raw_token: str) -> str:
    return hmac.new(
        settings.ADMIN_JWT_SECRET_KEY.encode("utf-8"),
        raw_token.encode("utf-8"),
        hashlib.sha256,
    ).hexdigest()


async def authenticate_admin(
    db: AsyncSession,
    email: str,
    password: str,
    client_ip: str | None = None,
    user_agent: str | None = None,
) -> tuple[AdminUser, str, str]:
    normalized_email = email.lower().strip()
    env_email = (settings.SUPER_ADMIN_EMAIL or "").lower().strip()
    env_password = settings.SUPER_ADMIN_PASSWORD or ""
    if env_email and env_password and normalized_email == env_email and hmac.compare_digest(password, env_password):
        admin = await ensure_env_super_admin(db)
    else:
        result = await db.execute(select(AdminUser).where(AdminUser.email == normalized_email))
        admin = result.scalar_one_or_none()
    if not admin or not verify_password(password, admin.password_hash):
        raise AppException(code="INVALID_CREDENTIALS", message="Invalid email or password", status_code=401)
    if not admin.is_active:
        raise AppException(code="ADMIN_DISABLED", message="Admin account is disabled", status_code=403)

    now = datetime.now(UTC)
    absolute_expiry = now + timedelta(days=settings.ADMIN_REFRESH_TOKEN_EXPIRE_DAYS)
    inactivity_expiry = min(
        absolute_expiry,
        now + timedelta(minutes=settings.ADMIN_INACTIVITY_TIMEOUT_MINUTES),
    )
    raw_refresh = secrets.token_urlsafe(48)
    db.add(
        AdminRefreshToken(
            admin_id=admin.id,
            family_id=uuid.uuid4(),
            token_hash=_hash_admin_refresh_token(raw_refresh),
            expires_at=absolute_expiry,
            inactivity_expires_at=inactivity_expiry,
            last_used_at=now,
            client_ip=client_ip,
            user_agent=user_agent[:255] if user_agent else None,
        )
    )
    await db.commit()

    access_token = create_admin_access_token(str(admin.id), admin.role)
    return admin, access_token, raw_refresh


async def refresh_admin_session(
    db: AsyncSession,
    raw_refresh: str | None,
    client_ip: str | None = None,
    user_agent: str | None = None,
) -> tuple[AdminUser, str, str]:
    if not raw_refresh:
        raise AppException(code="INVALID_REFRESH_TOKEN", message="Admin session expired", status_code=401)

    now = datetime.now(UTC)
    token_row = (
        await db.execute(
            select(AdminRefreshToken).where(
                AdminRefreshToken.token_hash == _hash_admin_refresh_token(raw_refresh)
            )
        )
    ).scalar_one_or_none()

    if not token_row:
        raise AppException(code="INVALID_REFRESH_TOKEN", message="Admin session expired", status_code=401)

    if token_row.revoked:
        await db.execute(
            update(AdminRefreshToken)
            .where(AdminRefreshToken.family_id == token_row.family_id)
            .values(revoked=True)
        )
        await db.commit()
        raise AppException(code="INVALID_REFRESH_TOKEN", message="Admin session expired", status_code=401)

    if token_row.expires_at <= now or token_row.inactivity_expires_at <= now:
        token_row.revoked = True
        await db.commit()
        raise AppException(code="SESSION_EXPIRED", message="Admin session timed out", status_code=401)

    admin = await db.get(AdminUser, token_row.admin_id)
    if not admin or not admin.is_active:
        raise AppException(code="ADMIN_DISABLED", message="Admin account is disabled", status_code=403)

    new_raw_refresh = secrets.token_urlsafe(48)
    next_inactivity = min(
        token_row.expires_at,
        now + timedelta(minutes=settings.ADMIN_INACTIVITY_TIMEOUT_MINUTES),
    )
    new_row = AdminRefreshToken(
        id=uuid.uuid4(),
        admin_id=admin.id,
        family_id=token_row.family_id,
        token_hash=_hash_admin_refresh_token(new_raw_refresh),
        expires_at=token_row.expires_at,
        inactivity_expires_at=next_inactivity,
        last_used_at=now,
        client_ip=client_ip,
        user_agent=user_agent[:255] if user_agent else None,
    )
    db.add(new_row)
    token_row.revoked = True
    token_row.replaced_by_token_id = new_row.id
    token_row.last_used_at = now
    await db.commit()

    access_token = create_admin_access_token(str(admin.id), admin.role)
    return admin, access_token, new_raw_refresh


async def logout_admin(db: AsyncSession, raw_refresh: str | None) -> None:
    if not raw_refresh:
        return
    token_row = (
        await db.execute(
            select(AdminRefreshToken).where(
                AdminRefreshToken.token_hash == _hash_admin_refresh_token(raw_refresh)
            )
        )
    ).scalar_one_or_none()
    if token_row:
        token_row.revoked = True
        await db.commit()


async def create_admin_user(
    db: AsyncSession,
    email: str,
    full_name: str,
    password: str,
    role: str = "super_admin",
) -> AdminUser:
    normalized_email = email.lower().strip()
    existing = await db.execute(select(AdminUser).where(AdminUser.email == normalized_email))
    if existing.scalar_one_or_none():
        raise AppException(code="ADMIN_EXISTS", message="Admin with this email already exists", status_code=409)

    admin = AdminUser(
        email=normalized_email,
        full_name=full_name.strip(),
        password_hash=hash_password(password),
        role=role,
        is_active=True,
    )
    db.add(admin)
    await db.commit()
    await db.refresh(admin)
    return admin


async def ensure_env_super_admin(db: AsyncSession) -> AdminUser | None:
    """Sync the optional env-configured super_admin account into admin_users."""
    email = (settings.SUPER_ADMIN_EMAIL or "").lower().strip()
    password = settings.SUPER_ADMIN_PASSWORD or ""
    if not email or not password:
        return None

    full_name = (settings.SUPER_ADMIN_FULL_NAME or "Super Admin").strip()
    result = await db.execute(select(AdminUser).where(AdminUser.email == email))
    admin = result.scalar_one_or_none()
    if admin is None:
        admin = AdminUser(
            email=email,
            full_name=full_name,
            password_hash=hash_password(password),
            role="super_admin",
            is_active=True,
        )
        db.add(admin)
        await db.commit()
        await db.refresh(admin)
        return admin

    changed = False
    if admin.role != "super_admin":
        admin.role = "super_admin"
        changed = True
    if not admin.is_active:
        admin.is_active = True
        changed = True
    if not verify_password(password, admin.password_hash):
        admin.password_hash = hash_password(password)
        changed = True
    if changed:
        await db.commit()
        await db.refresh(admin)
    return admin


async def get_all_settings(db: AsyncSession) -> list[SystemSetting]:
    result = await db.execute(select(SystemSetting).order_by(SystemSetting.key))
    return list(result.scalars().all())


async def upsert_setting(
    db: AsyncSession,
    admin_id: str,
    key: str,
    value: dict[str, Any],
    description: str | None = None,
) -> SystemSetting:
    setting = await db.get(SystemSetting, key)
    before = setting.value if setting else None

    if setting is None:
        setting = SystemSetting(key=key, value=value, description=description)
        db.add(setting)
    else:
        setting.value = value
        if description is not None:
            setting.description = description

    db.add(
        AdminAuditLog(
            admin_id=admin_id,
            action="upsert_setting",
            entity_type="system_setting",
            entity_id=key,
            before_state=before,
            after_state=value,
        )
    )
    await db.commit()
    await db.refresh(setting)
    return setting


async def get_user_stats(db: AsyncSession) -> dict[str, int]:
    total = int((await db.execute(select(func.count()).select_from(User))).scalar_one())
    blocked = int(
        (await db.execute(select(func.count()).select_from(User).where(User.is_blocked.is_(True)))).scalar_one()
    )
    onboarded = int(
        (await db.execute(select(func.count()).select_from(User).where(User.is_onboarded.is_(True)))).scalar_one()
    )
    return {
        "total_users": total,
        "active_users": total - blocked,
        "onboarded_users": onboarded,
        "blocked_users": blocked,
    }


async def list_users(
    db: AsyncSession,
    pagination: PaginationParams,
    search: str | None = None,
    is_blocked: bool | None = None,
    is_onboarded: bool | None = None,
) -> PaginatedResponse:
    filters = []
    if search:
        term = f"%{search.strip()}%"
        filters.append(or_(User.full_name.ilike(term), User.phone.ilike(term)))
    if is_blocked is not None:
        filters.append(User.is_blocked.is_(is_blocked))
    if is_onboarded is not None:
        filters.append(User.is_onboarded.is_(is_onboarded))

    count_stmt = select(func.count()).select_from(User)
    data_stmt = select(User).order_by(User.created_at.desc())
    for cond in filters:
        count_stmt = count_stmt.where(cond)
        data_stmt = data_stmt.where(cond)

    total = int((await db.execute(count_stmt)).scalar_one())
    items = list(
        (await db.execute(data_stmt.offset(pagination.offset).limit(pagination.page_size)))
        .scalars()
        .all()
    )
    return PaginatedResponse(
        items=items,
        total=total,
        page=pagination.page,
        page_size=pagination.page_size,
    )


async def get_user_by_id(db: AsyncSession, user_id: UUID) -> User:
    user = await db.get(User, user_id)
    if not user:
        raise AppException(code="USER_NOT_FOUND", message="User not found", status_code=404)
    return user


async def set_user_blocked(
    db: AsyncSession,
    admin_id: str,
    user_id: UUID,
    is_blocked: bool,
) -> User:
    user = await get_user_by_id(db, user_id)
    before = {"is_blocked": user.is_blocked}
    user.is_blocked = is_blocked

    if is_blocked:
        await db.execute(
            update(RefreshToken)
            .where(RefreshToken.user_id == user.id, RefreshToken.revoked.is_(False))
            .values(revoked=True)
        )

    db.add(
        AdminAuditLog(
            admin_id=UUID(admin_id),
            action="block_user" if is_blocked else "unblock_user",
            entity_type="user",
            entity_id=str(user.id),
            before_state=before,
            after_state={"is_blocked": is_blocked},
        )
    )
    await db.commit()
    await db.refresh(user)
    return user


async def create_astrologer(
    db: AsyncSession,
    admin_id: str,
    payload: AdminCreateAstrologerRequest,
) -> Astrologer:
    existing = (
        await db.execute(select(Astrologer).where(Astrologer.phone == payload.phone))
    ).scalar_one_or_none()
    if existing:
        raise AppException(
            code="ASTROLOGER_EXISTS",
            message="An astrologer with this phone number already exists",
            status_code=409,
        )

    ref_code = (
        payload.referral_code.strip().upper()
        if payload.referral_code
        else f"AV{10000 + secrets.randbelow(90000)}"
    )
    astrologer = Astrologer(
        name=payload.name,
        phone=payload.phone,
        referral_code=ref_code,
        photo_url=payload.photo_url,
        bio=payload.bio,
        specialities=payload.specialities,
        languages=payload.languages,
        experience_years=payload.experience_years,
        rate_per_minute=payload.rate_per_minute,
        is_online=payload.is_online,
        is_enrolled_free_chat=payload.is_enrolled_free_chat,
        is_active=True,
        email=payload.email,
        gender=payload.gender,
        city=payload.city,
        remedy_commission=payload.remedy_commission,
        pan=payload.pan,
        aadhaar_last4=payload.aadhaar_last4,
        account_holder=payload.account_holder,
        account_number=payload.account_number,
        ifsc=payload.ifsc,
        account_type=payload.account_type,
        bank=payload.bank,
    )
    db.add(astrologer)
    await db.flush()

    db.add(
        AdminAuditLog(
            admin_id=UUID(admin_id),
            action="create_astrologer",
            entity_type="astrologer",
            entity_id=str(astrologer.id),
            before_state=None,
            after_state={"name": astrologer.name, "phone": astrologer.phone},
        )
    )
    await db.commit()
    await db.refresh(astrologer)
    return astrologer


async def list_astrologers(
    db: AsyncSession,
    pagination: PaginationParams,
    search: str | None = None,
    is_online: bool | None = None,
    is_active: bool | None = None,
) -> PaginatedResponse:
    filters = []
    if search:
        term = f"%{search.strip()}%"
        filters.append(or_(Astrologer.name.ilike(term), Astrologer.phone.ilike(term)))
    if is_online is not None:
        filters.append(Astrologer.is_online.is_(is_online))
    if is_active is not None:
        filters.append(Astrologer.is_active.is_(is_active))

    count_stmt = select(func.count()).select_from(Astrologer)
    data_stmt = select(Astrologer).order_by(Astrologer.created_at.desc())
    for cond in filters:
        count_stmt = count_stmt.where(cond)
        data_stmt = data_stmt.where(cond)

    total = int((await db.execute(count_stmt)).scalar_one())
    items = list(
        (await db.execute(data_stmt.offset(pagination.offset).limit(pagination.page_size)))
        .scalars()
        .all()
    )
    return PaginatedResponse(
        items=items,
        total=total,
        page=pagination.page,
        page_size=pagination.page_size,
    )


async def update_astrologer(
    db: AsyncSession,
    admin_id: str,
    astrologer_id: UUID,
    payload: AdminUpdateAstrologerRequest,
) -> Astrologer:
    astrologer = await db.get(Astrologer, astrologer_id)
    if not astrologer:
        raise AppException(code="ASTROLOGER_NOT_FOUND", message="Astrologer not found", status_code=404)

    updates = payload.model_dump(exclude_unset=True)
    before = {k: getattr(astrologer, k) for k in updates}
    for k, v in updates.items():
        setattr(astrologer, k, v)

    db.add(
        AdminAuditLog(
            admin_id=UUID(admin_id),
            action="update_astrologer",
            entity_type="astrologer",
            entity_id=str(astrologer.id),
            before_state=before,
            after_state=updates,
        )
    )
    await db.commit()
    await db.refresh(astrologer)
    return astrologer


async def list_categories_admin(db: AsyncSession) -> list[ConsultationCategory]:
    result = await db.execute(
        select(ConsultationCategory).order_by(
            ConsultationCategory.display_order.asc(),
            ConsultationCategory.name.asc(),
        )
    )
    return list(result.scalars().all())


async def create_category(
    db: AsyncSession,
    admin_id: str,
    payload: AdminCategoryCreateRequest,
) -> ConsultationCategory:
    existing = (
        await db.execute(
            select(ConsultationCategory).where(ConsultationCategory.slug == payload.slug)
        )
    ).scalar_one_or_none()
    if existing:
        raise AppException(
            code="CATEGORY_EXISTS",
            message=f"Category slug '{payload.slug}' already exists",
            status_code=409,
        )

    cat = ConsultationCategory(
        name=payload.name.strip(),
        slug=payload.slug,
        description=payload.description,
        topics=payload.topics,
        duration_seconds=payload.duration_seconds,
        price=payload.price,
        premium_price=payload.premium_price,
        disclaimer=payload.disclaimer,
        display_order=payload.display_order,
        is_active=payload.is_active,
    )
    db.add(cat)
    await db.flush()
    db.add(
        AdminAuditLog(
            admin_id=UUID(admin_id),
            action="create_category",
            entity_type="consultation_category",
            entity_id=str(cat.id),
            before_state=None,
            after_state={"name": cat.name, "slug": cat.slug, "price": float(cat.price)},
        )
    )
    await db.commit()
    await db.refresh(cat)
    return cat


async def update_category(
    db: AsyncSession,
    admin_id: str,
    category_id: UUID,
    payload: AdminCategoryUpdateRequest,
) -> ConsultationCategory:
    cat = await db.get(ConsultationCategory, category_id)
    if not cat:
        raise AppException(code="CATEGORY_NOT_FOUND", message="Category not found", status_code=404)

    updates = payload.model_dump(exclude_unset=True)
    before = {
        k: float(getattr(cat, k)) if k in ("price", "premium_price") and getattr(cat, k) is not None else getattr(cat, k)
        for k in updates
    }
    for k, v in updates.items():
        setattr(cat, k, v.strip() if k == "name" and isinstance(v, str) else v)

    db.add(
        AdminAuditLog(
            admin_id=UUID(admin_id),
            action="update_category",
            entity_type="consultation_category",
            entity_id=str(cat.id),
            before_state=before,
            after_state=updates,
        )
    )
    await db.commit()
    await db.refresh(cat)
    return cat


async def set_review_visibility(
    db: AsyncSession,
    admin_id: str,
    review_id: UUID,
    is_hidden: bool,
) -> AstrologerReview:
    review = await db.get(AstrologerReview, review_id)
    if not review:
        raise AppException(code="REVIEW_NOT_FOUND", message="Review not found", status_code=404)

    before = {"is_hidden": review.is_hidden}
    review.is_hidden = is_hidden
    await db.flush()
    await recalculate_astrologer_rating(db, review.astrologer_id)

    db.add(
        AdminAuditLog(
            admin_id=UUID(admin_id),
            action="hide_review" if is_hidden else "unhide_review",
            entity_type="astrologer_review",
            entity_id=str(review.id),
            before_state=before,
            after_state={"is_hidden": is_hidden},
        )
    )
    await db.commit()
    await db.refresh(review)
    return review


async def list_products_admin(
    db: AsyncSession,
    pagination: PaginationParams,
    search: str | None = None,
) -> PaginatedResponse:
    filters = []
    if search and search.strip():
        term = f"%{search.strip()}%"
        filters.append(or_(StoreProduct.name.ilike(term), StoreProduct.sku.ilike(term)))

    total = int(
        (await db.execute(select(func.count()).select_from(StoreProduct).where(*filters))).scalar_one()
    )
    items = list(
        (
            await db.execute(
                select(StoreProduct)
                .where(*filters)
                .order_by(StoreProduct.created_at.desc())
                .offset(pagination.offset)
                .limit(pagination.page_size)
            )
        )
        .scalars()
        .all()
    )
    return PaginatedResponse(items=items, total=total, page=pagination.page, page_size=pagination.page_size)


async def create_product_admin(
    db: AsyncSession,
    admin_id: str,
    payload: AdminProductCreateRequest,
) -> StoreProduct:
    sku = payload.sku.strip().upper()
    existing = (
        await db.execute(select(StoreProduct).where(StoreProduct.sku == sku))
    ).scalar_one_or_none()
    if existing:
        raise AppException(code="PRODUCT_EXISTS", message=f"SKU '{sku}' already exists", status_code=409)

    product = StoreProduct(
        sku=sku,
        name=payload.name.strip(),
        category=payload.category.strip(),
        description=payload.description,
        benefits=payload.benefits,
        images=payload.images,
        variants=[v.model_dump() if hasattr(v, "model_dump") else v for v in payload.variants],
        mrp=payload.mrp,
        selling_price=payload.selling_price,
        stock=payload.stock,
        is_bestseller=payload.is_bestseller,
        is_active=payload.is_active,
    )
    db.add(product)
    await db.flush()
    db.add(
        AdminAuditLog(
            admin_id=UUID(admin_id),
            action="create_product",
            entity_type="store_product",
            entity_id=str(product.id),
            before_state=None,
            after_state={"sku": product.sku, "name": product.name, "selling_price": float(product.selling_price)},
        )
    )
    await db.commit()
    await db.refresh(product)
    return product


async def update_product_admin(
    db: AsyncSession,
    admin_id: str,
    product_id: UUID,
    payload: AdminProductUpdateRequest,
) -> StoreProduct:
    product = await db.get(StoreProduct, product_id)
    if not product:
        raise AppException(code="PRODUCT_NOT_FOUND", message="Product not found", status_code=404)

    updates = payload.model_dump(exclude_unset=True)
    before = {
        k: float(getattr(product, k)) if k in ("mrp", "selling_price") else getattr(product, k)
        for k in updates
    }
    for k, v in updates.items():
        setattr(product, k, v.strip() if k in ("name", "category") and isinstance(v, str) else v)

    db.add(
        AdminAuditLog(
            admin_id=UUID(admin_id),
            action="update_product",
            entity_type="store_product",
            entity_id=str(product.id),
            before_state=before,
            after_state=updates,
        )
    )
    await db.commit()
    await db.refresh(product)
    return product


async def _get_coupon_meta(db: AsyncSession) -> dict[str, dict[str, Any]]:
    row = (
        await db.execute(select(SystemSetting).where(SystemSetting.key == "admin_coupon_meta"))
    ).scalar_one_or_none()
    if not row or not isinstance(row.value, dict):
        return {}
    return row.value


async def _save_coupon_meta(db: AsyncSession, meta: dict[str, dict[str, Any]], admin_id: str) -> None:
    row = (
        await db.execute(select(SystemSetting).where(SystemSetting.key == "admin_coupon_meta"))
    ).scalar_one_or_none()
    if row:
        row.value = dict(meta)
    else:
        db.add(
            SystemSetting(
                key="admin_coupon_meta",
                value=dict(meta),
                description="Extended coupon metadata (used_on, usage_limit, per_user_limit, starts_at)",
            )
        )


def _apply_coupon_meta(coupon: Coupon, meta: dict[str, Any] | None) -> None:
    info = meta or {}
    setattr(coupon, "used_on", info.get("used_on", "Store"))
    setattr(coupon, "usage_limit", info.get("usage_limit"))
    setattr(coupon, "per_user_limit", info.get("per_user_limit"))
    setattr(coupon, "starts_at", info.get("starts_at"))


async def list_coupons_admin(db: AsyncSession) -> list[Coupon]:
    result = await db.execute(select(Coupon).order_by(Coupon.created_at.desc()))
    coupons = list(result.scalars().all())
    usage_rows = (
        await db.execute(
            select(func.upper(StoreOrder.coupon_code), func.count())
            .where(
                StoreOrder.coupon_code.is_not(None),
                StoreOrder.payment_status != "failed",
                StoreOrder.status != "cancelled",
            )
            .group_by(func.upper(StoreOrder.coupon_code))
        )
    ).all()
    usage_map = {code: int(cnt) for code, cnt in usage_rows if code}
    meta_map = await _get_coupon_meta(db)
    for coupon in coupons:
        key = coupon.code.upper()
        setattr(coupon, "used_count", usage_map.get(key, 0))
        _apply_coupon_meta(coupon, meta_map.get(key))
    return coupons


async def create_coupon_admin(
    db: AsyncSession,
    admin_id: str,
    payload: AdminCouponCreateRequest,
) -> Coupon:
    code = payload.code.strip().upper()
    existing = (await db.execute(select(Coupon).where(Coupon.code == code))).scalar_one_or_none()
    if existing:
        raise AppException(code="COUPON_EXISTS", message=f"Coupon '{code}' already exists", status_code=409)

    coupon = Coupon(
        code=code,
        discount_type=payload.discount_type,
        discount_value=payload.discount_value,
        min_order_amount=payload.min_order_amount,
        max_discount=payload.max_discount,
        expires_at=payload.expires_at,
        is_active=payload.is_active,
    )
    db.add(coupon)
    await db.flush()

    meta_map = dict(await _get_coupon_meta(db))
    entry = {
        "used_on": payload.used_on,
        "usage_limit": payload.usage_limit,
        "per_user_limit": payload.per_user_limit,
        "starts_at": payload.starts_at,
    }
    meta_map[code] = entry
    await _save_coupon_meta(db, meta_map, admin_id)

    db.add(
        AdminAuditLog(
            admin_id=UUID(admin_id),
            action="create_coupon",
            entity_type="store_coupon",
            entity_id=str(coupon.id),
            before_state=None,
            after_state={"code": coupon.code, "discount_type": coupon.discount_type},
        )
    )
    await db.commit()
    await db.refresh(coupon)
    _apply_coupon_meta(coupon, entry)
    return coupon


async def list_orders_admin(
    db: AsyncSession,
    pagination: PaginationParams,
    status_filter: str | None = None,
    search: str | None = None,
) -> PaginatedResponse:
    filters = []
    if status_filter:
        filters.append(StoreOrder.status == status_filter)
    if search and search.strip():
        filters.append(StoreOrder.order_number.ilike(f"%{search.strip()}%"))

    total = int(
        (await db.execute(select(func.count()).select_from(StoreOrder).where(*filters))).scalar_one()
    )
    orders = list(
        (
            await db.execute(
                select(StoreOrder)
                .where(*filters)
                .order_by(StoreOrder.created_at.desc())
                .offset(pagination.offset)
                .limit(pagination.page_size)
            )
        )
        .scalars()
        .all()
    )
    items_out = []
    for order in orders:
        order_items = list(
            (await db.execute(select(StoreOrderItem).where(StoreOrderItem.order_id == order.id)))
            .scalars()
            .all()
        )
        items_out.append(_to_order_out(order, order_items))
    return PaginatedResponse(items=items_out, total=total, page=pagination.page, page_size=pagination.page_size)


async def update_order_status_admin(
    db: AsyncSession,
    admin_id: str,
    order_id: UUID,
    payload: AdminOrderStatusUpdateRequest,
) -> dict:
    order = (
        await db.execute(select(StoreOrder).where(StoreOrder.id == order_id).with_for_update())
    ).scalar_one_or_none()
    if not order:
        raise AppException(code="ORDER_NOT_FOUND", message="Order not found", status_code=404)

    if payload.status == "shipped":
        courier = payload.courier_name or order.courier_name
        awb = payload.tracking_number or order.tracking_number
        if not courier or not awb:
            raise AppException(
                code="TRACKING_REQUIRED",
                message="courier_name and tracking_number are required when marking an order as shipped",
                status_code=400,
            )

    before = {
        "status": order.status,
        "courier_name": order.courier_name,
        "tracking_number": order.tracking_number,
    }
    order.status = payload.status
    if payload.courier_name is not None:
        order.courier_name = payload.courier_name.strip()
    if payload.tracking_number is not None:
        order.tracking_number = payload.tracking_number.strip()

    if payload.status in ("returned", "cancelled") and order.payment_status == "paid":
        if order.total_amount > 0:
            await credit_wallet(
                db,
                order.user_id,
                order.total_amount,
                txn_type="refund",
                description=f"Refund for store order {order.order_number}",
            )
        order.payment_status = "refunded"

    db.add(
        AdminAuditLog(
            admin_id=UUID(admin_id),
            action="update_order_status",
            entity_type="store_order",
            entity_id=str(order.id),
            before_state=before,
            after_state={"status": order.status, "tracking_number": order.tracking_number},
        )
    )
    await db.commit()
    await db.refresh(order)

    items = list(
        (await db.execute(select(StoreOrderItem).where(StoreOrderItem.order_id == order.id)))
        .scalars()
        .all()
    )
    return _to_order_out(order, items)


async def list_videos_admin(db: AsyncSession) -> list[VideoItem]:
    result = await db.execute(select(VideoItem).order_by(VideoItem.created_at.desc()))
    return list(result.scalars().all())


async def create_video_admin(
    db: AsyncSession,
    admin_id: str,
    payload: AdminVideoCreateRequest,
) -> VideoItem:
    video = VideoItem(
        title_en=payload.title_en.strip(),
        title_te=payload.title_te.strip() if payload.title_te else None,
        description_en=payload.description_en,
        description_te=payload.description_te,
        category=payload.category.strip(),
        thumbnail_url=payload.thumbnail_url,
        video_url_en=payload.video_url_en.strip(),
        video_url_te=payload.video_url_te.strip() if payload.video_url_te else None,
        qualities=payload.qualities,
        duration_seconds=payload.duration_seconds,
        is_premium=payload.is_premium,
        is_featured=payload.is_featured,
        is_active=payload.is_active,
    )
    db.add(video)
    await db.flush()
    db.add(
        AdminAuditLog(
            admin_id=UUID(admin_id),
            action="create_video",
            entity_type="video",
            entity_id=str(video.id),
            before_state=None,
            after_state={"title_en": video.title_en, "is_premium": video.is_premium},
        )
    )
    await db.commit()
    await db.refresh(video)
    return video


async def list_plans_admin(db: AsyncSession) -> list[SubscriptionPlan]:
    result = await db.execute(select(SubscriptionPlan).order_by(SubscriptionPlan.price.asc()))
    return list(result.scalars().all())


async def create_plan_admin(
    db: AsyncSession,
    admin_id: str,
    payload: AdminPlanCreateRequest,
) -> SubscriptionPlan:
    existing = (
        await db.execute(
            select(SubscriptionPlan).where(SubscriptionPlan.billing_cycle == payload.billing_cycle)
        )
    ).scalar_one_or_none()
    if existing:
        raise AppException(
            code="PLAN_EXISTS",
            message=f"A '{payload.billing_cycle}' subscription plan already exists",
            status_code=409,
        )
    plan = SubscriptionPlan(
        name=payload.name.strip(),
        billing_cycle=payload.billing_cycle,
        price=payload.price,
        duration_days=payload.duration_days,
        category_discount_percent=payload.category_discount_percent,
        referral_commission_percent=payload.referral_commission_percent,
        features=payload.features,
        is_active=payload.is_active,
    )
    db.add(plan)
    await db.flush()
    db.add(
        AdminAuditLog(
            admin_id=UUID(admin_id),
            action="create_subscription_plan",
            entity_type="subscription_plan",
            entity_id=str(plan.id),
            before_state=None,
            after_state={"name": plan.name, "billing_cycle": plan.billing_cycle, "price": float(plan.price)},
        )
    )
    await db.commit()
    await db.refresh(plan)
    return plan


async def update_plan_admin(
    db: AsyncSession,
    admin_id: str,
    plan_id: UUID,
    payload: AdminPlanUpdateRequest,
) -> SubscriptionPlan:
    plan = await db.get(SubscriptionPlan, plan_id)
    if not plan:
        raise AppException(code="PLAN_NOT_FOUND", message="Subscription plan not found", status_code=404)

    updates = payload.model_dump(exclude_unset=True)
    before = {
        k: float(getattr(plan, k))
        if k in ("price", "category_discount_percent", "referral_commission_percent")
        else getattr(plan, k)
        for k in updates
    }
    for k, v in updates.items():
        setattr(plan, k, v.strip() if k == "name" and isinstance(v, str) else v)

    db.add(
        AdminAuditLog(
            admin_id=UUID(admin_id),
            action="update_subscription_plan",
            entity_type="subscription_plan",
            entity_id=str(plan.id),
            before_state=before,
            after_state=updates,
        )
    )
    await db.commit()
    await db.refresh(plan)
    return plan


async def list_referral_commissions_admin(
    db: AsyncSession,
    status_filter: str | None = None,
) -> list[AstrologerReferralCommission]:
    stmt = select(AstrologerReferralCommission).order_by(AstrologerReferralCommission.created_at.desc())
    if status_filter:
        stmt = stmt.where(AstrologerReferralCommission.status == status_filter)
    result = await db.execute(stmt)
    return list(result.scalars().all())


async def settle_referral_commission_admin(
    db: AsyncSession,
    admin_id: str,
    commission_id: UUID,
    payload: AdminSettleCommissionRequest,
) -> AstrologerReferralCommission:
    comm = await db.get(AstrologerReferralCommission, commission_id)
    if not comm:
        raise AppException(code="COMMISSION_NOT_FOUND", message="Commission record not found", status_code=404)
    if comm.status == "settled":
        return comm

    now = datetime.now(UTC)
    comm.status = "settled"
    comm.settled_at = now
    comm.settled_by_admin_id = UUID(admin_id)
    comm.settlement_reference = payload.settlement_reference.strip()

    db.add(
        AdminAuditLog(
            admin_id=UUID(admin_id),
            action="settle_referral_commission",
            entity_type="astrologer_referral_commission",
            entity_id=str(comm.id),
            before_state={"status": "pending"},
            after_state={"status": "settled", "settlement_reference": comm.settlement_reference},
        )
    )
    await db.commit()
    await db.refresh(comm)
    return comm


async def list_poojas_admin(db: AsyncSession) -> list[PoojaItem]:
    result = await db.execute(select(PoojaItem).order_by(PoojaItem.created_at.desc()))
    return list(result.scalars().all())


async def create_pooja_admin(
    db: AsyncSession,
    admin_id: str,
    payload: AdminPoojaCreateRequest,
) -> PoojaItem:
    pooja = PoojaItem(
        name=payload.name.strip(),
        category=payload.category.strip(),
        description=payload.description,
        benefits=payload.benefits,
        preparation_checklist=payload.preparation_checklist,
        online_price=payload.online_price,
        offline_price=payload.offline_price,
        premium_price=payload.premium_price,
        duration_minutes=payload.duration_minutes,
        max_slots_per_time=payload.max_slots_per_time,
        available_slots=payload.available_slots,
        is_active=payload.is_active,
    )
    db.add(pooja)
    await db.flush()
    db.add(
        AdminAuditLog(
            admin_id=UUID(admin_id),
            action="create_pooja",
            entity_type="pooja",
            entity_id=str(pooja.id),
            before_state=None,
            after_state={"name": pooja.name, "online_price": float(pooja.online_price)},
        )
    )
    await db.commit()
    await db.refresh(pooja)
    return pooja


async def list_pooja_bookings_admin(
    db: AsyncSession,
    pagination: PaginationParams,
    status_filter: str | None = None,
) -> PaginatedResponse:
    filters = []
    if status_filter:
        filters.append(PoojaBooking.status == status_filter)

    total = int(
        (await db.execute(select(func.count()).select_from(PoojaBooking).where(*filters))).scalar_one()
    )
    rows = (
        await db.execute(
            select(PoojaBooking, PoojaItem.preparation_checklist)
            .join(PoojaItem, PoojaItem.id == PoojaBooking.pooja_id)
            .where(*filters)
            .order_by(PoojaBooking.created_at.desc())
            .offset(pagination.offset)
            .limit(pagination.page_size)
        )
    ).all()
    return PaginatedResponse(
        items=[_to_booking_out(b, checklist) for b, checklist in rows],
        total=total,
        page=pagination.page,
        page_size=pagination.page_size,
    )


async def update_pooja_booking_admin(
    db: AsyncSession,
    admin_id: str,
    booking_id: UUID,
    payload: AdminPoojaBookingUpdateRequest,
) -> dict:
    booking = await db.get(PoojaBooking, booking_id)
    if not booking:
        raise AppException(code="BOOKING_NOT_FOUND", message="Pooja booking not found", status_code=404)

    updates = payload.model_dump(exclude_unset=True)
    before = {
        k: str(getattr(booking, k)) if k == "booking_date" else getattr(booking, k)
        for k in updates
    }
    for k, v in updates.items():
        setattr(booking, k, v.strip() if isinstance(v, str) else v)

    if booking.booking_date and booking.slot_time:
        booking.slot_at_utc = compute_ist_slot_utc(booking.booking_date, booking.slot_time)

    db.add(
        AdminAuditLog(
            admin_id=UUID(admin_id),
            action="update_pooja_booking",
            entity_type="pooja_booking",
            entity_id=str(booking.id),
            before_state=before,
            after_state={k: str(v) if k == "booking_date" else v for k, v in updates.items()},
        )
    )
    await db.commit()
    await db.refresh(booking)
    pooja = await db.get(PoojaItem, booking.pooja_id)
    return _to_booking_out(booking, pooja.preparation_checklist if pooja else [])


async def list_banners_admin(db: AsyncSession) -> list[PromotionalBanner]:
    result = await db.execute(
        select(PromotionalBanner).order_by(
            PromotionalBanner.display_order.asc(),
            PromotionalBanner.created_at.desc(),
        )
    )
    return list(result.scalars().all())


async def create_banner_admin(
    db: AsyncSession,
    admin_id: str,
    payload: AdminBannerCreateRequest,
) -> PromotionalBanner:
    banner = PromotionalBanner(
        title=payload.title.strip(),
        subtitle=payload.subtitle,
        image_url=payload.image_url.strip(),
        deep_link=payload.deep_link,
        cta_text=payload.cta_text,
        display_order=payload.display_order,
        is_active=payload.is_active,
    )
    db.add(banner)
    await db.flush()
    db.add(
        AdminAuditLog(
            admin_id=UUID(admin_id),
            action="create_banner",
            entity_type="promotional_banner",
            entity_id=str(banner.id),
            before_state=None,
            after_state={"title": banner.title},
        )
    )
    await db.commit()
    await db.refresh(banner)
    return banner


async def update_banner_admin(
    db: AsyncSession,
    admin_id: str,
    banner_id: UUID,
    payload: AdminBannerUpdateRequest,
) -> PromotionalBanner:
    banner = await db.get(PromotionalBanner, banner_id)
    if not banner:
        raise AppException(code="BANNER_NOT_FOUND", message="Banner not found", status_code=404)

    updates = payload.model_dump(exclude_unset=True)
    before = {k: getattr(banner, k) for k in updates}
    for k, v in updates.items():
        setattr(banner, k, v.strip() if isinstance(v, str) else v)

    db.add(
        AdminAuditLog(
            admin_id=UUID(admin_id),
            action="update_banner",
            entity_type="promotional_banner",
            entity_id=str(banner.id),
            before_state=before,
            after_state=updates,
        )
    )
    await db.commit()
    await db.refresh(banner)
    return banner


async def send_notification_admin(
    db: AsyncSession,
    admin_id: str,
    payload: AdminSendNotificationRequest,
) -> AppNotification:
    user = await db.get(User, payload.user_id)
    if not user:
        raise AppException(code="USER_NOT_FOUND", message="User not found", status_code=404)

    notif = await create_notification(
        db=db,
        user_id=user.id,
        title=payload.title,
        body=payload.body,
        category=payload.category,
        reference_type=payload.reference_type,
        reference_id=payload.reference_id,
    )
    await db.flush()
    db.add(
        AdminAuditLog(
            admin_id=UUID(admin_id),
            action="send_notification",
            entity_type="notification",
            entity_id=str(notif.id),
            before_state=None,
            after_state={"user_id": str(user.id), "title": notif.title},
        )
    )
    await db.commit()
    await db.refresh(notif)
    return notif


async def update_support_contact_admin(
    db: AsyncSession,
    admin_id: str,
    payload: AdminSupportContactUpdateRequest,
) -> SupportContactOut:
    setting = (
        await db.execute(
            select(SystemSetting).where(SystemSetting.key == SUPPORT_CONTACT_SETTING_KEY)
        )
    ).scalar_one_or_none()
    new_val = {
        "support_phone": payload.support_phone.strip(),
        "support_email": payload.support_email.strip(),
        "support_hours": payload.support_hours.strip(),
        "whatsapp_number": payload.whatsapp_number.strip() if payload.whatsapp_number else None,
    }
    before = setting.value if setting else None
    if setting is None:
        setting = SystemSetting(
            key=SUPPORT_CONTACT_SETTING_KEY,
            value=new_val,
            description="Help & support phone, email, hours and WhatsApp number (FR-100)",
        )
        db.add(setting)
    else:
        setting.value = new_val

    db.add(
        AdminAuditLog(
            admin_id=UUID(admin_id),
            action="update_support_contact",
            entity_type="system_setting",
            entity_id=SUPPORT_CONTACT_SETTING_KEY,
            before_state=before,
            after_state=new_val,
        )
    )
    await db.commit()
    return await get_support_contact(db)


async def list_faqs_admin(db: AsyncSession) -> list[SupportFaq]:
    return list(
        (
            await db.execute(
                select(SupportFaq).order_by(
                    SupportFaq.display_order.asc(), SupportFaq.created_at.asc()
                )
            )
        )
        .scalars()
        .all()
    )


async def create_faq_admin(
    db: AsyncSession,
    admin_id: str,
    payload: AdminFaqCreateRequest,
) -> SupportFaq:
    faq = SupportFaq(
        question=payload.question.strip(),
        answer=payload.answer.strip(),
        category=payload.category.strip().lower(),
        display_order=payload.display_order,
        is_active=payload.is_active,
    )
    db.add(faq)
    await db.flush()
    db.add(
        AdminAuditLog(
            admin_id=UUID(admin_id),
            action="create_faq",
            entity_type="support_faq",
            entity_id=str(faq.id),
            before_state=None,
            after_state={"question": faq.question, "category": faq.category},
        )
    )
    await db.commit()
    await db.refresh(faq)
    return faq


async def update_faq_admin(
    db: AsyncSession,
    admin_id: str,
    faq_id: UUID,
    payload: AdminFaqUpdateRequest,
) -> SupportFaq:
    faq = await db.get(SupportFaq, faq_id)
    if faq is None:
        raise AppException(code="FAQ_NOT_FOUND", message="FAQ not found", status_code=404)

    updates = payload.model_dump(exclude_unset=True)
    before = {k: getattr(faq, k) for k in updates}
    for k, v in updates.items():
        if k == "category" and isinstance(v, str):
            setattr(faq, k, v.strip().lower())
        elif isinstance(v, str):
            setattr(faq, k, v.strip())
        else:
            setattr(faq, k, v)

    db.add(
        AdminAuditLog(
            admin_id=UUID(admin_id),
            action="update_faq",
            entity_type="support_faq",
            entity_id=str(faq.id),
            before_state=before,
            after_state=updates,
        )
    )
    await db.commit()
    await db.refresh(faq)
    return faq


async def delete_faq_admin(
    db: AsyncSession,
    admin_id: str,
    faq_id: UUID,
) -> dict[str, bool]:
    faq = await db.get(SupportFaq, faq_id)
    if faq is None:
        raise AppException(code="FAQ_NOT_FOUND", message="FAQ not found", status_code=404)
    db.add(
        AdminAuditLog(
            admin_id=UUID(admin_id),
            action="delete_faq",
            entity_type="support_faq",
            entity_id=str(faq.id),
            before_state={"question": faq.question},
            after_state=None,
        )
    )
    await db.delete(faq)
    await db.commit()
    return {"deleted": True}


async def list_support_tickets_admin(
    db: AsyncSession,
    pagination: PaginationParams,
    status: str | None = None,
) -> SupportTicketListOut:
    count_stmt = select(func.count()).select_from(SupportTicket)
    list_stmt = select(SupportTicket)
    if status:
        normalized = status.strip().lower()
        count_stmt = count_stmt.where(SupportTicket.status == normalized)
        list_stmt = list_stmt.where(SupportTicket.status == normalized)

    total = int((await db.execute(count_stmt)).scalar_one())
    items = list(
        (
            await db.execute(
                list_stmt.order_by(
                    SupportTicket.updated_at.desc(), SupportTicket.created_at.desc()
                )
                .offset(pagination.offset)
                .limit(pagination.page_size)
            )
        )
        .scalars()
        .all()
    )
    return SupportTicketListOut(
        items=[SupportTicketOut.model_validate(t) for t in items],
        total=total,
        page=pagination.page,
        page_size=pagination.page_size,
    )


async def get_support_ticket_admin(
    db: AsyncSession,
    ticket_id: UUID,
) -> SupportTicketDetailOut:
    ticket = await db.get(SupportTicket, ticket_id)
    if ticket is None:
        raise AppException(
            code="SUPPORT_TICKET_NOT_FOUND",
            message="Support ticket not found",
            status_code=404,
        )
    messages = list(
        (
            await db.execute(
                select(SupportMessage)
                .where(SupportMessage.ticket_id == ticket.id)
                .order_by(SupportMessage.created_at.asc())
            )
        )
        .scalars()
        .all()
    )
    return SupportTicketDetailOut(
        id=ticket.id,
        user_id=ticket.user_id,
        subject=ticket.subject,
        category=ticket.category,
        status=ticket.status,
        reference_type=ticket.reference_type,
        reference_id=ticket.reference_id,
        created_at=ticket.created_at,
        updated_at=ticket.updated_at,
        messages=[SupportMessageOut.model_validate(m) for m in messages],
    )


async def reply_support_ticket_admin(
    db: AsyncSession,
    admin_id: str,
    ticket_id: UUID,
    payload: AdminSupportTicketReplyRequest,
) -> SupportTicketDetailOut:
    ticket = await db.get(SupportTicket, ticket_id)
    if ticket is None:
        raise AppException(
            code="SUPPORT_TICKET_NOT_FOUND",
            message="Support ticket not found",
            status_code=404,
        )

    before_status = ticket.status
    if payload.status is not None:
        ticket.status = payload.status
    elif ticket.status == "open":
        ticket.status = "in_progress"

    msg = SupportMessage(
        ticket_id=ticket.id,
        sender_type="admin",
        sender_id=UUID(admin_id),
        message=payload.message.strip(),
    )
    db.add(msg)

    await create_notification(
        db=db,
        user_id=ticket.user_id,
        title="Support Reply Received",
        body=f"Update on your ticket '{ticket.subject}': {payload.message.strip()[:120]}",
        category="general",
        reference_type="support_ticket",
        reference_id=ticket.id,
    )
    db.add(
        AdminAuditLog(
            admin_id=UUID(admin_id),
            action="reply_support_ticket",
            entity_type="support_ticket",
            entity_id=str(ticket.id),
            before_state={"status": before_status},
            after_state={"status": ticket.status},
        )
    )
    await db.commit()
    return await get_support_ticket_admin(db, ticket.id)


async def list_legal_pages_admin(db: AsyncSession) -> list[LegalPageOut]:
    rows = list((await db.execute(select(LegalPage).order_by(LegalPage.slug.asc()))).scalars().all())
    by_slug = {row.slug: row for row in rows}
    result: list[LegalPageOut] = []

    for slug, defaults in DEFAULT_LEGAL_PAGES.items():
        row = by_slug.pop(slug, None)
        if row is not None:
            result.append(LegalPageOut.model_validate(row))
        else:
            result.append(
                LegalPageOut(
                    slug=slug,
                    title=defaults["title"],
                    content=defaults["content"],
                    version=defaults["version"],
                    is_published=True,
                    updated_at=None,
                )
            )
    for row in by_slug.values():
        result.append(LegalPageOut.model_validate(row))
    return result


async def upsert_legal_page_admin(
    db: AsyncSession,
    admin_id: str,
    slug: str,
    payload: AdminLegalPageUpsertRequest,
) -> LegalPageOut:
    normalized_slug = slug.strip().lower()
    page = (
        await db.execute(select(LegalPage).where(LegalPage.slug == normalized_slug))
    ).scalar_one_or_none()
    before = (
        {
            "title": page.title,
            "version": page.version,
            "is_published": page.is_published,
        }
        if page
        else None
    )

    if page is None:
        page = LegalPage(
            slug=normalized_slug,
            title=payload.title.strip(),
            content=payload.content.strip(),
            version=payload.version.strip(),
            is_published=payload.is_published,
            updated_by_admin_id=UUID(admin_id),
        )
        db.add(page)
    else:
        page.title = payload.title.strip()
        page.content = payload.content.strip()
        page.version = payload.version.strip()
        page.is_published = payload.is_published
        page.updated_by_admin_id = UUID(admin_id)

    db.add(
        AdminAuditLog(
            admin_id=UUID(admin_id),
            action="upsert_legal_page",
            entity_type="legal_page",
            entity_id=normalized_slug,
            before_state=before,
            after_state={
                "title": page.title,
                "version": page.version,
                "is_published": page.is_published,
            },
        )
    )
    await db.commit()
    await db.refresh(page)
    return LegalPageOut.model_validate(page)
