from typing import Any
from uuid import UUID

from fastapi import APIRouter, Depends, File, Query, Request, Response, UploadFile
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import settings
from app.core.exceptions import AppException
from app.core.pagination import PaginatedResponse, PaginationParams
from app.core.security import get_current_admin, require_admin_role
from app.core.storage import upload_image
from app.db.session import get_db
from app.modules.admin import service
from app.modules.admin.models import AdminUser
from app.modules.admin.schemas import (
    AdminAstrologerOut,
    AdminBannerCreateRequest,
    AdminBannerOut,
    AdminBannerUpdateRequest,
    AdminBlockUserRequest,
    AdminCategoryCreateRequest,
    AdminCategoryOut,
    AdminCategoryUpdateRequest,
    AdminCouponCreateRequest,
    AdminCouponOut,
    AdminCreateAstrologerRequest,
    AdminFaqCreateRequest,
    AdminFaqUpdateRequest,
    AdminLegalPageUpsertRequest,
    AdminLoginRequest,
    AdminManagedUserOut,
    AdminOrderStatusUpdateRequest,
    AdminPlanCreateRequest,
    AdminPlanOut,
    AdminPlanUpdateRequest,
    AdminPoojaBookingUpdateRequest,
    AdminPoojaCreateRequest,
    AdminPoojaOut,
    AdminProductCreateRequest,
    AdminProductOut,
    AdminProductUpdateRequest,
    AdminReferralCommissionOut,
    AdminReviewModerationOut,
    AdminReviewVisibilityRequest,
    AdminSendNotificationRequest,
    AdminSettleCommissionRequest,
    AdminSupportContactUpdateRequest,
    AdminSupportTicketReplyRequest,
    AdminTokenResponse,
    AdminUpdateAstrologerRequest,
    AdminUserOut,
    AdminUserStatsOut,
    AdminVideoCreateRequest,
    AdminVideoOut,
    SystemSettingOut,
    SystemSettingUpdate,
)
from app.modules.notifications.schemas import NotificationOut
from app.modules.poojas.schemas import PoojaBookingOut
from app.modules.store.schemas import StoreOrderOut
from app.modules.support.schemas import (
    FaqOut,
    LegalPageOut,
    SupportContactOut,
    SupportTicketDetailOut,
    SupportTicketListOut,
)

router = APIRouter(prefix="/admin", tags=["Admin"])
ADMIN_REFRESH_COOKIE = "admin_refresh_token"


def _extract_client_ip(request: Request) -> str | None:
    forwarded = request.headers.get("x-forwarded-for")
    if forwarded:
        return forwarded.split(",")[0].strip()
    return request.client.host if request.client else None


def _set_refresh_cookie(response: Response, raw_refresh: str) -> None:
    response.set_cookie(
        key=ADMIN_REFRESH_COOKIE,
        value=raw_refresh,
        max_age=settings.ADMIN_REFRESH_TOKEN_EXPIRE_DAYS * 86400,
        httponly=settings.COOKIE_HTTPONLY,
        secure=settings.COOKIE_SECURE,
        samesite=settings.COOKIE_SAMESITE,
        path=f"{settings.API_V1_PREFIX}/admin",
    )


@router.post("/login", response_model=AdminTokenResponse)
async def admin_login(
    payload: AdminLoginRequest,
    request: Request,
    response: Response,
    db: AsyncSession = Depends(get_db),
):
    admin, token, raw_refresh = await service.authenticate_admin(
        db,
        payload.email,
        payload.password,
        client_ip=_extract_client_ip(request),
        user_agent=request.headers.get("user-agent"),
    )
    _set_refresh_cookie(response, raw_refresh)
    return AdminTokenResponse(access_token=token, admin=AdminUserOut.model_validate(admin))


@router.post("/refresh", response_model=AdminTokenResponse)
async def admin_refresh(
    request: Request,
    response: Response,
    db: AsyncSession = Depends(get_db),
):
    raw_refresh = request.cookies.get(ADMIN_REFRESH_COOKIE)
    admin, token, next_refresh = await service.refresh_admin_session(
        db,
        raw_refresh,
        client_ip=_extract_client_ip(request),
        user_agent=request.headers.get("user-agent"),
    )
    _set_refresh_cookie(response, next_refresh)
    return AdminTokenResponse(access_token=token, admin=AdminUserOut.model_validate(admin))


@router.post("/logout")
async def admin_logout(
    request: Request,
    response: Response,
    db: AsyncSession = Depends(get_db),
) -> dict[str, str]:
    raw_refresh = request.cookies.get(ADMIN_REFRESH_COOKIE)
    await service.logout_admin(db, raw_refresh)
    response.delete_cookie(
        key=ADMIN_REFRESH_COOKIE,
        path=f"{settings.API_V1_PREFIX}/admin",
        samesite=settings.COOKIE_SAMESITE,
        secure=settings.COOKIE_SECURE,
    )
    return {"message": "Admin logged out"}


@router.get("/me", response_model=AdminUserOut)
async def admin_me(
    db: AsyncSession = Depends(get_db),
    current_admin: dict[str, Any] = Depends(get_current_admin),
):
    admin = await db.get(AdminUser, UUID(current_admin["sub"]))
    if not admin:
        raise AppException(code="NOT_FOUND", message="Admin not found", status_code=404)
    return admin


@router.get("/settings", response_model=list[SystemSettingOut])
async def list_settings(
    db: AsyncSession = Depends(get_db),
    _: dict[str, Any] = Depends(require_admin_role("super_admin", "ops_dispatch", "finance")),
):
    return await service.get_all_settings(db)


@router.put("/settings/{key}", response_model=SystemSettingOut)
async def update_setting(
    key: str,
    payload: SystemSettingUpdate,
    db: AsyncSession = Depends(get_db),
    admin: dict[str, Any] = Depends(require_admin_role("super_admin")),
):
    return await service.upsert_setting(
        db=db,
        admin_id=admin["sub"],
        key=key,
        value=payload.value,
        description=payload.description,
    )


@router.get("/users/stats", response_model=AdminUserStatsOut)
async def get_users_stats(
    db: AsyncSession = Depends(get_db),
    _: dict[str, Any] = Depends(require_admin_role("super_admin", "ops_dispatch", "support")),
):
    return await service.get_user_stats(db)


@router.get("/users", response_model=PaginatedResponse[AdminManagedUserOut])
async def list_users(
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
    search: str | None = Query(default=None),
    is_blocked: bool | None = Query(default=None),
    is_onboarded: bool | None = Query(default=None),
    db: AsyncSession = Depends(get_db),
    _: dict[str, Any] = Depends(require_admin_role("super_admin", "ops_dispatch", "support")),
):
    return await service.list_users(
        db=db,
        pagination=PaginationParams(page=page, page_size=page_size),
        search=search,
        is_blocked=is_blocked,
        is_onboarded=is_onboarded,
    )


@router.get("/users/{user_id}", response_model=AdminManagedUserOut)
async def get_user_detail(
    user_id: UUID,
    db: AsyncSession = Depends(get_db),
    _: dict[str, Any] = Depends(require_admin_role("super_admin", "ops_dispatch", "support")),
):
    return await service.get_user_by_id(db, user_id)


@router.patch("/users/{user_id}/block", response_model=AdminManagedUserOut)
async def toggle_user_block(
    user_id: UUID,
    payload: AdminBlockUserRequest,
    db: AsyncSession = Depends(get_db),
    admin: dict[str, Any] = Depends(require_admin_role("super_admin", "ops_dispatch")),
):
    return await service.set_user_blocked(
        db=db,
        admin_id=admin["sub"],
        user_id=user_id,
        is_blocked=payload.is_blocked,
    )


@router.get("/astrologers", response_model=PaginatedResponse[AdminAstrologerOut])
async def list_astrologers(
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
    search: str | None = Query(default=None),
    is_online: bool | None = Query(default=None),
    is_active: bool | None = Query(default=None),
    db: AsyncSession = Depends(get_db),
    _: dict[str, Any] = Depends(require_admin_role("super_admin", "ops_dispatch", "support")),
):
    return await service.list_astrologers(
        db=db,
        pagination=PaginationParams(page=page, page_size=page_size),
        search=search,
        is_online=is_online,
        is_active=is_active,
    )


@router.post("/astrologers", response_model=AdminAstrologerOut, status_code=201)
async def create_astrologer(
    payload: AdminCreateAstrologerRequest,
    db: AsyncSession = Depends(get_db),
    admin: dict[str, Any] = Depends(require_admin_role("super_admin", "ops_dispatch")),
):
    return await service.create_astrologer(db=db, admin_id=admin["sub"], payload=payload)


@router.patch("/astrologers/{astrologer_id}", response_model=AdminAstrologerOut)
async def update_astrologer(
    astrologer_id: UUID,
    payload: AdminUpdateAstrologerRequest,
    db: AsyncSession = Depends(get_db),
    admin: dict[str, Any] = Depends(require_admin_role("super_admin", "ops_dispatch")),
):
    return await service.update_astrologer(
        db=db,
        admin_id=admin["sub"],
        astrologer_id=astrologer_id,
        payload=payload,
    )


@router.get("/categories", response_model=list[AdminCategoryOut])
async def list_categories_admin(
    db: AsyncSession = Depends(get_db),
    _: dict[str, Any] = Depends(require_admin_role("super_admin", "ops_dispatch", "support")),
):
    return await service.list_categories_admin(db)


@router.post("/categories", response_model=AdminCategoryOut, status_code=201)
async def create_category(
    payload: AdminCategoryCreateRequest,
    db: AsyncSession = Depends(get_db),
    admin: dict[str, Any] = Depends(require_admin_role("super_admin", "ops_dispatch")),
):
    return await service.create_category(db=db, admin_id=admin["sub"], payload=payload)


@router.patch("/categories/{category_id}", response_model=AdminCategoryOut)
async def update_category(
    category_id: UUID,
    payload: AdminCategoryUpdateRequest,
    db: AsyncSession = Depends(get_db),
    admin: dict[str, Any] = Depends(require_admin_role("super_admin", "ops_dispatch")),
):
    return await service.update_category(
        db=db,
        admin_id=admin["sub"],
        category_id=category_id,
        payload=payload,
    )


@router.patch("/reviews/{review_id}/visibility", response_model=AdminReviewModerationOut)
async def toggle_review_visibility(
    review_id: UUID,
    payload: AdminReviewVisibilityRequest,
    db: AsyncSession = Depends(get_db),
    admin: dict[str, Any] = Depends(require_admin_role("super_admin", "ops_dispatch", "support")),
):
    return await service.set_review_visibility(
        db=db,
        admin_id=admin["sub"],
        review_id=review_id,
        is_hidden=payload.is_hidden,
    )


@router.get("/products", response_model=PaginatedResponse[AdminProductOut])
async def list_products_admin(
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
    search: str | None = Query(default=None),
    db: AsyncSession = Depends(get_db),
    _: dict[str, Any] = Depends(require_admin_role("super_admin", "ops_dispatch", "support")),
):
    return await service.list_products_admin(
        db=db,
        pagination=PaginationParams(page=page, page_size=page_size),
        search=search,
    )


@router.post("/uploads", status_code=201)
async def upload_admin_image(
    request: Request,
    file: UploadFile = File(...),
    folder: str = Query(default="products"),
    _: dict[str, Any] = Depends(require_admin_role("super_admin", "ops_dispatch")),
) -> dict[str, str]:
    url = await upload_image(file, folder=folder, base_url=str(request.base_url))
    return {"url": url}


@router.post("/products", response_model=AdminProductOut, status_code=201)
async def create_product_admin(
    payload: AdminProductCreateRequest,
    db: AsyncSession = Depends(get_db),
    admin: dict[str, Any] = Depends(require_admin_role("super_admin", "ops_dispatch")),
):
    return await service.create_product_admin(db=db, admin_id=admin["sub"], payload=payload)


@router.patch("/products/{product_id}", response_model=AdminProductOut)
async def update_product_admin(
    product_id: UUID,
    payload: AdminProductUpdateRequest,
    db: AsyncSession = Depends(get_db),
    admin: dict[str, Any] = Depends(require_admin_role("super_admin", "ops_dispatch")),
):
    return await service.update_product_admin(
        db=db,
        admin_id=admin["sub"],
        product_id=product_id,
        payload=payload,
    )


@router.get("/coupons", response_model=list[AdminCouponOut])
async def list_coupons_admin(
    db: AsyncSession = Depends(get_db),
    _: dict[str, Any] = Depends(require_admin_role("super_admin", "ops_dispatch", "support")),
):
    return await service.list_coupons_admin(db)


@router.post("/coupons", response_model=AdminCouponOut, status_code=201)
async def create_coupon_admin(
    payload: AdminCouponCreateRequest,
    db: AsyncSession = Depends(get_db),
    admin: dict[str, Any] = Depends(require_admin_role("super_admin", "ops_dispatch")),
):
    return await service.create_coupon_admin(db=db, admin_id=admin["sub"], payload=payload)


@router.get("/orders", response_model=PaginatedResponse[StoreOrderOut])
async def list_orders_admin(
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
    status: str | None = Query(default=None),
    search: str | None = Query(default=None),
    db: AsyncSession = Depends(get_db),
    _: dict[str, Any] = Depends(require_admin_role("super_admin", "ops_dispatch", "support")),
):
    return await service.list_orders_admin(
        db=db,
        pagination=PaginationParams(page=page, page_size=page_size),
        status_filter=status,
        search=search,
    )


@router.patch("/orders/{order_id}/status", response_model=StoreOrderOut)
async def update_order_status_admin(
    order_id: UUID,
    payload: AdminOrderStatusUpdateRequest,
    db: AsyncSession = Depends(get_db),
    admin: dict[str, Any] = Depends(require_admin_role("super_admin", "ops_dispatch")),
):
    return await service.update_order_status_admin(
        db=db,
        admin_id=admin["sub"],
        order_id=order_id,
        payload=payload,
    )


@router.get("/videos", response_model=list[AdminVideoOut])
async def list_videos_admin(
    db: AsyncSession = Depends(get_db),
    _: dict[str, Any] = Depends(require_admin_role("super_admin", "ops_dispatch", "support")),
):
    return await service.list_videos_admin(db)


@router.post("/videos", response_model=AdminVideoOut, status_code=201)
async def create_video_admin(
    payload: AdminVideoCreateRequest,
    db: AsyncSession = Depends(get_db),
    admin: dict[str, Any] = Depends(require_admin_role("super_admin", "ops_dispatch")),
):
    return await service.create_video_admin(db=db, admin_id=admin["sub"], payload=payload)


@router.get("/subscription-plans", response_model=list[AdminPlanOut])
async def list_plans_admin(
    db: AsyncSession = Depends(get_db),
    _: dict[str, Any] = Depends(require_admin_role("super_admin", "ops_dispatch", "support")),
):
    return await service.list_plans_admin(db)


@router.post("/subscription-plans", response_model=AdminPlanOut, status_code=201)
async def create_plan_admin(
    payload: AdminPlanCreateRequest,
    db: AsyncSession = Depends(get_db),
    admin: dict[str, Any] = Depends(require_admin_role("super_admin")),
):
    return await service.create_plan_admin(db=db, admin_id=admin["sub"], payload=payload)


@router.patch("/subscription-plans/{plan_id}", response_model=AdminPlanOut)
async def update_plan_admin(
    plan_id: UUID,
    payload: AdminPlanUpdateRequest,
    db: AsyncSession = Depends(get_db),
    admin: dict[str, Any] = Depends(require_admin_role("super_admin")),
):
    return await service.update_plan_admin(db=db, admin_id=admin["sub"], plan_id=plan_id, payload=payload)


@router.get("/referral-commissions", response_model=list[AdminReferralCommissionOut])
async def list_referral_commissions_admin(
    status: str | None = Query(default=None),
    db: AsyncSession = Depends(get_db),
    _: dict[str, Any] = Depends(require_admin_role("super_admin", "finance", "ops_dispatch")),
):
    return await service.list_referral_commissions_admin(db, status_filter=status)


@router.post("/referral-commissions/{commission_id}/settle", response_model=AdminReferralCommissionOut)
async def settle_referral_commission_admin(
    commission_id: UUID,
    payload: AdminSettleCommissionRequest,
    db: AsyncSession = Depends(get_db),
    admin: dict[str, Any] = Depends(require_admin_role("super_admin", "finance")),
):
    return await service.settle_referral_commission_admin(
        db=db,
        admin_id=admin["sub"],
        commission_id=commission_id,
        payload=payload,
    )


@router.get("/poojas", response_model=list[AdminPoojaOut])
async def list_poojas_admin(
    db: AsyncSession = Depends(get_db),
    _: dict[str, Any] = Depends(require_admin_role("super_admin", "ops_dispatch", "support")),
):
    return await service.list_poojas_admin(db)


@router.post("/poojas", response_model=AdminPoojaOut, status_code=201)
async def create_pooja_admin(
    payload: AdminPoojaCreateRequest,
    db: AsyncSession = Depends(get_db),
    admin: dict[str, Any] = Depends(require_admin_role("super_admin", "ops_dispatch")),
):
    return await service.create_pooja_admin(db=db, admin_id=admin["sub"], payload=payload)


@router.get("/pooja-bookings", response_model=PaginatedResponse[PoojaBookingOut])
async def list_pooja_bookings_admin(
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
    status: str | None = Query(default=None),
    db: AsyncSession = Depends(get_db),
    _: dict[str, Any] = Depends(require_admin_role("super_admin", "ops_dispatch", "support")),
):
    return await service.list_pooja_bookings_admin(
        db=db,
        pagination=PaginationParams(page=page, page_size=page_size),
        status_filter=status,
    )


@router.patch("/pooja-bookings/{booking_id}", response_model=PoojaBookingOut)
async def update_pooja_booking_admin(
    booking_id: UUID,
    payload: AdminPoojaBookingUpdateRequest,
    db: AsyncSession = Depends(get_db),
    admin: dict[str, Any] = Depends(require_admin_role("super_admin", "ops_dispatch")),
):
    return await service.update_pooja_booking_admin(
        db=db,
        admin_id=admin["sub"],
        booking_id=booking_id,
        payload=payload,
    )


@router.get("/banners", response_model=list[AdminBannerOut])
async def list_banners_admin(
    db: AsyncSession = Depends(get_db),
    _: dict[str, Any] = Depends(require_admin_role("super_admin", "ops_dispatch", "support")),
):
    return await service.list_banners_admin(db)


@router.post("/banners", response_model=AdminBannerOut, status_code=201)
async def create_banner_admin(
    payload: AdminBannerCreateRequest,
    db: AsyncSession = Depends(get_db),
    admin: dict[str, Any] = Depends(require_admin_role("super_admin", "ops_dispatch")),
):
    return await service.create_banner_admin(db=db, admin_id=admin["sub"], payload=payload)


@router.patch("/banners/{banner_id}", response_model=AdminBannerOut)
async def update_banner_admin(
    banner_id: UUID,
    payload: AdminBannerUpdateRequest,
    db: AsyncSession = Depends(get_db),
    admin: dict[str, Any] = Depends(require_admin_role("super_admin", "ops_dispatch")),
):
    return await service.update_banner_admin(
        db=db,
        admin_id=admin["sub"],
        banner_id=banner_id,
        payload=payload,
    )


@router.post("/notifications/send", response_model=NotificationOut, status_code=201)
async def send_notification_admin(
    payload: AdminSendNotificationRequest,
    db: AsyncSession = Depends(get_db),
    admin: dict[str, Any] = Depends(require_admin_role("super_admin", "ops_dispatch", "support")),
):
    return await service.send_notification_admin(db=db, admin_id=admin["sub"], payload=payload)


@router.put("/support/contact", response_model=SupportContactOut)
async def update_support_contact_admin(
    payload: AdminSupportContactUpdateRequest,
    db: AsyncSession = Depends(get_db),
    admin: dict[str, Any] = Depends(require_admin_role("super_admin", "ops_dispatch", "support")),
):
    return await service.update_support_contact_admin(
        db=db, admin_id=admin["sub"], payload=payload
    )


@router.get("/support/faqs", response_model=list[FaqOut])
async def list_faqs_admin(
    db: AsyncSession = Depends(get_db),
    _: dict[str, Any] = Depends(require_admin_role("super_admin", "ops_dispatch", "support")),
):
    return await service.list_faqs_admin(db)


@router.post("/support/faqs", response_model=FaqOut, status_code=201)
async def create_faq_admin(
    payload: AdminFaqCreateRequest,
    db: AsyncSession = Depends(get_db),
    admin: dict[str, Any] = Depends(require_admin_role("super_admin", "ops_dispatch", "support")),
):
    return await service.create_faq_admin(db=db, admin_id=admin["sub"], payload=payload)


@router.patch("/support/faqs/{faq_id}", response_model=FaqOut)
async def update_faq_admin(
    faq_id: UUID,
    payload: AdminFaqUpdateRequest,
    db: AsyncSession = Depends(get_db),
    admin: dict[str, Any] = Depends(require_admin_role("super_admin", "ops_dispatch", "support")),
):
    return await service.update_faq_admin(
        db=db, admin_id=admin["sub"], faq_id=faq_id, payload=payload
    )


@router.delete("/support/faqs/{faq_id}")
async def delete_faq_admin(
    faq_id: UUID,
    db: AsyncSession = Depends(get_db),
    admin: dict[str, Any] = Depends(require_admin_role("super_admin", "ops_dispatch")),
) -> dict[str, bool]:
    return await service.delete_faq_admin(db=db, admin_id=admin["sub"], faq_id=faq_id)


@router.get("/support/tickets", response_model=SupportTicketListOut)
async def list_support_tickets_admin(
    status: str | None = Query(default=None),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
    db: AsyncSession = Depends(get_db),
    _: dict[str, Any] = Depends(require_admin_role("super_admin", "ops_dispatch", "support")),
):
    return await service.list_support_tickets_admin(
        db=db,
        pagination=PaginationParams(page=page, page_size=page_size),
        status=status,
    )


@router.get("/support/tickets/{ticket_id}", response_model=SupportTicketDetailOut)
async def get_support_ticket_admin(
    ticket_id: UUID,
    db: AsyncSession = Depends(get_db),
    _: dict[str, Any] = Depends(require_admin_role("super_admin", "ops_dispatch", "support")),
):
    return await service.get_support_ticket_admin(db=db, ticket_id=ticket_id)


@router.post("/support/tickets/{ticket_id}/reply", response_model=SupportTicketDetailOut)
async def reply_support_ticket_admin(
    ticket_id: UUID,
    payload: AdminSupportTicketReplyRequest,
    db: AsyncSession = Depends(get_db),
    admin: dict[str, Any] = Depends(require_admin_role("super_admin", "ops_dispatch", "support")),
):
    return await service.reply_support_ticket_admin(
        db=db, admin_id=admin["sub"], ticket_id=ticket_id, payload=payload
    )


@router.get("/legal", response_model=list[LegalPageOut])
async def list_legal_pages_admin(
    db: AsyncSession = Depends(get_db),
    _: dict[str, Any] = Depends(require_admin_role("super_admin", "ops_dispatch", "support")),
):
    return await service.list_legal_pages_admin(db)


@router.put("/legal/{slug}", response_model=LegalPageOut)
async def upsert_legal_page_admin(
    slug: str,
    payload: AdminLegalPageUpsertRequest,
    db: AsyncSession = Depends(get_db),
    admin: dict[str, Any] = Depends(require_admin_role("super_admin", "ops_dispatch")),
):
    return await service.upsert_legal_page_admin(
        db=db, admin_id=admin["sub"], slug=slug, payload=payload
    )


from app.modules.admin.panel_router import panel_router  # noqa: E402

router.include_router(panel_router)
