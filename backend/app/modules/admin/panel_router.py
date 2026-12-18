from typing import Any
from uuid import UUID

from fastapi import APIRouter, Depends, Query
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.security import get_current_admin, require_admin_role
from app.db.session import get_db
from app.modules.admin import panel_service
from app.modules.admin.panel_schemas import (
    AdminApprovalActionRequest,
    AdminAstrologerFullUpdateRequest,
    AdminChangePasswordRequest,
    AdminCouponUpdateRequest,
    AdminDashboardOut,
    AdminForgotPasswordRequest,
    AdminHoroscopeEntry,
    AdminMarkSettledRequest,
    AdminNavCountsOut,
    AdminNoticeCreateRequest,
    AdminNoticeRemindRequest,
    AdminOfferCreateRequest,
    AdminOffersSummaryOut,
    AdminOfferUpdateRequest,
    AdminPanditCreateRequest,
    AdminPanditUpdateRequest,
    AdminPoojaRefundRequest,
    AdminPoojaUpdateRequest,
    AdminProfileUpdateRequest,
    AdminPushCreateRequest,
    AdminPushUpdateRequest,
    AdminResetPasswordRequest,
    AdminSessionOut,
    AdminSettleDeletionRequest,
    AdminTransactionOut,
    AdminUserDetailOut,
    AdminUserSubscriptionOut,
    AdminVerifyResetCodeRequest,
    AdminVerifyResetCodeResponse,
    AdminVideoUpdateRequest,
)
from app.modules.admin.schemas import (
    AdminAstrologerOut,
    AdminCouponOut,
    AdminPoojaOut,
    AdminProductOut,
    AdminUserOut,
    AdminVideoOut,
)
from app.modules.poojas.schemas import PoojaBookingOut
from app.modules.store.schemas import StoreOrderOut

panel_router = APIRouter()


@panel_router.patch("/me", response_model=AdminUserOut)
async def update_my_profile(
    payload: AdminProfileUpdateRequest,
    db: AsyncSession = Depends(get_db),
    admin: dict[str, Any] = Depends(get_current_admin),
):
    return await panel_service.update_admin_profile(db, admin["sub"], payload)


@panel_router.post("/change-password")
async def change_my_password(
    payload: AdminChangePasswordRequest,
    db: AsyncSession = Depends(get_db),
    admin: dict[str, Any] = Depends(get_current_admin),
) -> dict[str, str]:
    return await panel_service.change_admin_password(db, admin["sub"], payload)


@panel_router.post("/forgot-password")
async def forgot_password(
    payload: AdminForgotPasswordRequest,
    db: AsyncSession = Depends(get_db),
) -> dict[str, str]:
    return await panel_service.request_admin_password_reset(db, payload.email)


@panel_router.post("/verify-reset-code", response_model=AdminVerifyResetCodeResponse)
async def verify_reset_code(
    payload: AdminVerifyResetCodeRequest,
    db: AsyncSession = Depends(get_db),
):
    token = await panel_service.verify_admin_reset_code(db, payload.email, payload.code)
    return AdminVerifyResetCodeResponse(reset_token=token)


@panel_router.post("/reset-password")
async def reset_password(
    payload: AdminResetPasswordRequest,
    db: AsyncSession = Depends(get_db),
) -> dict[str, str]:
    return await panel_service.complete_admin_password_reset(
        db, payload.reset_token, payload.new_password
    )


@panel_router.get("/nav-counts", response_model=AdminNavCountsOut)
async def get_nav_counts(
    db: AsyncSession = Depends(get_db),
    _: dict[str, Any] = Depends(require_admin_role("super_admin", "ops_dispatch", "support", "finance")),
):
    return await panel_service.get_nav_counts(db)


@panel_router.get("/dashboard", response_model=AdminDashboardOut)
async def get_dashboard(
    db: AsyncSession = Depends(get_db),
    _: dict[str, Any] = Depends(require_admin_role("super_admin", "ops_dispatch", "support", "finance")),
):
    return await panel_service.get_dashboard_summary(db)


@panel_router.get("/sessions/live", response_model=list[AdminSessionOut])
async def list_live_sessions(
    db: AsyncSession = Depends(get_db),
    _: dict[str, Any] = Depends(require_admin_role("super_admin", "ops_dispatch", "support")),
):
    return await panel_service.list_live_sessions(db)


@panel_router.get("/sessions/history", response_model=list[AdminSessionOut])
async def list_session_history(
    limit: int = Query(default=100, ge=1, le=500),
    db: AsyncSession = Depends(get_db),
    _: dict[str, Any] = Depends(require_admin_role("super_admin", "ops_dispatch", "support", "finance")),
):
    return await panel_service.list_session_history(db, limit=limit)


@panel_router.post("/sessions/{session_id}/end")
async def end_live_session(
    session_id: UUID,
    db: AsyncSession = Depends(get_db),
    admin: dict[str, Any] = Depends(require_admin_role("super_admin", "ops_dispatch")),
):
    return await panel_service.end_live_session(db, admin["sub"], session_id)


@panel_router.post("/sessions/{session_id}/refund")
async def refund_session(
    session_id: UUID,
    db: AsyncSession = Depends(get_db),
    admin: dict[str, Any] = Depends(require_admin_role("super_admin", "finance")),
):
    return await panel_service.refund_session(db, admin["sub"], session_id)


@panel_router.get("/users/{user_id}/detail", response_model=AdminUserDetailOut)
async def get_user_full_detail(
    user_id: UUID,
    db: AsyncSession = Depends(get_db),
    _: dict[str, Any] = Depends(require_admin_role("super_admin", "ops_dispatch", "support")),
):
    return await panel_service.get_user_full_detail(db, user_id)


@panel_router.get("/astrologers/{astrologer_id}", response_model=AdminAstrologerOut)
async def get_astrologer_detail(
    astrologer_id: UUID,
    db: AsyncSession = Depends(get_db),
    _: dict[str, Any] = Depends(require_admin_role("super_admin", "ops_dispatch", "support")),
):
    return await panel_service.get_astrologer_detail(db, astrologer_id)


@panel_router.patch("/astrologers/{astrologer_id}/full", response_model=AdminAstrologerOut)
async def update_astrologer_full(
    astrologer_id: UUID,
    payload: AdminAstrologerFullUpdateRequest,
    db: AsyncSession = Depends(get_db),
    admin: dict[str, Any] = Depends(require_admin_role("super_admin", "ops_dispatch")),
):
    return await panel_service.update_astrologer_full(db, admin["sub"], astrologer_id, payload)


@panel_router.get("/transactions", response_model=list[AdminTransactionOut])
async def list_transactions(
    limit: int = Query(default=200, ge=1, le=500),
    db: AsyncSession = Depends(get_db),
    _: dict[str, Any] = Depends(require_admin_role("super_admin", "finance", "ops_dispatch")),
):
    return await panel_service.list_transactions_admin(db, limit=limit)


@panel_router.get("/subscriptions", response_model=list[AdminUserSubscriptionOut])
async def list_subscriptions(
    limit: int = Query(default=100, ge=1, le=500),
    db: AsyncSession = Depends(get_db),
    _: dict[str, Any] = Depends(require_admin_role("super_admin", "finance", "ops_dispatch")),
):
    return await panel_service.list_subscriptions_admin(db, limit=limit)


@panel_router.patch("/poojas/{pooja_id}", response_model=AdminPoojaOut)
async def update_pooja(
    pooja_id: UUID,
    payload: AdminPoojaUpdateRequest,
    db: AsyncSession = Depends(get_db),
    admin: dict[str, Any] = Depends(require_admin_role("super_admin", "ops_dispatch")),
):
    return await panel_service.update_pooja_admin(db, admin["sub"], pooja_id, payload)


@panel_router.get("/pooja-bookings/{booking_id}", response_model=PoojaBookingOut)
async def get_pooja_booking(
    booking_id: UUID,
    db: AsyncSession = Depends(get_db),
    _: dict[str, Any] = Depends(require_admin_role("super_admin", "ops_dispatch", "support")),
):
    return await panel_service.get_pooja_booking_admin(db, booking_id)


@panel_router.post("/pooja-bookings/{booking_id}/refund", response_model=PoojaBookingOut)
async def refund_pooja_booking(
    booking_id: UUID,
    payload: AdminPoojaRefundRequest,
    db: AsyncSession = Depends(get_db),
    admin: dict[str, Any] = Depends(require_admin_role("super_admin", "finance", "ops_dispatch")),
):
    return await panel_service.refund_pooja_booking_admin(db, admin["sub"], booking_id, payload)


@panel_router.get("/orders/{order_id}", response_model=StoreOrderOut)
async def get_order_detail(
    order_id: UUID,
    db: AsyncSession = Depends(get_db),
    _: dict[str, Any] = Depends(require_admin_role("super_admin", "ops_dispatch", "support")),
):
    return await panel_service.get_order_admin(db, order_id)


@panel_router.get("/products/{product_id}", response_model=AdminProductOut)
async def get_product_detail(
    product_id: UUID,
    db: AsyncSession = Depends(get_db),
    _: dict[str, Any] = Depends(require_admin_role("super_admin", "ops_dispatch", "support")),
):
    return await panel_service.get_product_admin(db, product_id)


@panel_router.patch("/coupons/{coupon_id}", response_model=AdminCouponOut)
async def update_coupon(
    coupon_id: UUID,
    payload: AdminCouponUpdateRequest,
    db: AsyncSession = Depends(get_db),
    admin: dict[str, Any] = Depends(require_admin_role("super_admin", "ops_dispatch")),
):
    return await panel_service.update_coupon_admin(db, admin["sub"], coupon_id, payload)


@panel_router.patch("/videos/{video_id}", response_model=AdminVideoOut)
async def update_video(
    video_id: UUID,
    payload: AdminVideoUpdateRequest,
    db: AsyncSession = Depends(get_db),
    admin: dict[str, Any] = Depends(require_admin_role("super_admin", "ops_dispatch")),
):
    return await panel_service.update_video_admin(db, admin["sub"], video_id, payload)


@panel_router.delete("/banners/{banner_id}")
async def delete_banner(
    banner_id: UUID,
    db: AsyncSession = Depends(get_db),
    admin: dict[str, Any] = Depends(require_admin_role("super_admin", "ops_dispatch")),
):
    return await panel_service.delete_banner_admin(db, admin["sub"], banner_id)


# ---------------- Approvals, Settlements, Pandits, Offers, Horoscope, Notices, Push ----------------


@panel_router.get("/approvals")
async def get_approvals(
    db: AsyncSession = Depends(get_db),
    _: dict[str, Any] = Depends(require_admin_role("super_admin", "ops_dispatch", "finance")),
):
    return await panel_service.get_approvals(db)


@panel_router.post("/approvals/{kind}/{request_id}/approve")
async def approve_request(
    kind: str,
    request_id: str,
    db: AsyncSession = Depends(get_db),
    admin: dict[str, Any] = Depends(require_admin_role("super_admin", "ops_dispatch", "finance")),
):
    return await panel_service.act_on_approval(db, admin["sub"], kind, request_id, approve=True)


@panel_router.post("/approvals/{kind}/{request_id}/reject")
async def reject_request(
    kind: str,
    request_id: str,
    payload: AdminApprovalActionRequest,
    db: AsyncSession = Depends(get_db),
    admin: dict[str, Any] = Depends(require_admin_role("super_admin", "ops_dispatch", "finance")),
):
    return await panel_service.act_on_approval(
        db, admin["sub"], kind, request_id, approve=False, reason=payload.reason
    )


@panel_router.post("/approvals/deletions/{request_id}/settle")
async def settle_deletion(
    request_id: str,
    payload: AdminSettleDeletionRequest,
    db: AsyncSession = Depends(get_db),
    admin: dict[str, Any] = Depends(require_admin_role("super_admin", "finance")),
):
    return await panel_service.settle_deletion_request(db, admin["sub"], request_id, payload.utr)


@panel_router.get("/settlements")
async def get_settlements(
    db: AsyncSession = Depends(get_db),
    _: dict[str, Any] = Depends(require_admin_role("super_admin", "finance", "ops_dispatch")),
):
    return await panel_service.get_settlements(db)


@panel_router.post("/settlements/mark-settled")
async def mark_settlements_settled(
    payload: AdminMarkSettledRequest,
    db: AsyncSession = Depends(get_db),
    admin: dict[str, Any] = Depends(require_admin_role("super_admin", "finance")),
):
    return await panel_service.mark_settlements_settled(db, admin["sub"], payload)


@panel_router.get("/pandits")
async def list_pandits(
    db: AsyncSession = Depends(get_db),
    _: dict[str, Any] = Depends(require_admin_role("super_admin", "ops_dispatch", "support")),
):
    return await panel_service.list_pandits(db)


@panel_router.post("/pandits", status_code=201)
async def create_pandit(
    payload: AdminPanditCreateRequest,
    db: AsyncSession = Depends(get_db),
    admin: dict[str, Any] = Depends(require_admin_role("super_admin", "ops_dispatch")),
):
    return await panel_service.create_pandit(db, admin["sub"], payload)


@panel_router.patch("/pandits/{pandit_id}")
async def update_pandit(
    pandit_id: str,
    payload: AdminPanditUpdateRequest,
    db: AsyncSession = Depends(get_db),
    admin: dict[str, Any] = Depends(require_admin_role("super_admin", "ops_dispatch")),
):
    return await panel_service.update_pandit(db, admin["sub"], pandit_id, payload)


@panel_router.get("/offers")
async def list_offers(
    db: AsyncSession = Depends(get_db),
    _: dict[str, Any] = Depends(require_admin_role("super_admin", "ops_dispatch")),
):
    return await panel_service.list_offers(db)


@panel_router.get("/offers/summary", response_model=AdminOffersSummaryOut)
async def get_offers_summary(
    db: AsyncSession = Depends(get_db),
    _: dict[str, Any] = Depends(require_admin_role("super_admin", "ops_dispatch")),
):
    return await panel_service.get_offers_summary(db)


@panel_router.post("/offers", status_code=201)
async def create_offer(
    payload: AdminOfferCreateRequest,
    db: AsyncSession = Depends(get_db),
    admin: dict[str, Any] = Depends(require_admin_role("super_admin", "ops_dispatch")),
):
    return await panel_service.create_offer(db, admin["sub"], payload)


@panel_router.patch("/offers/{offer_id}")
async def update_offer(
    offer_id: str,
    payload: AdminOfferUpdateRequest,
    db: AsyncSession = Depends(get_db),
    admin: dict[str, Any] = Depends(require_admin_role("super_admin", "ops_dispatch")),
):
    return await panel_service.update_offer(db, admin["sub"], offer_id, payload)


@panel_router.delete("/offers/{offer_id}")
async def delete_offer(
    offer_id: str,
    db: AsyncSession = Depends(get_db),
    admin: dict[str, Any] = Depends(require_admin_role("super_admin", "ops_dispatch")),
):
    return await panel_service.delete_offer(db, admin["sub"], offer_id)


@panel_router.get("/horoscope")
async def list_horoscope(
    db: AsyncSession = Depends(get_db),
    _: dict[str, Any] = Depends(require_admin_role("super_admin", "ops_dispatch")),
):
    return await panel_service.list_horoscope(db)


@panel_router.put("/horoscope/{sign}")
async def upsert_horoscope_sign(
    sign: str,
    payload: AdminHoroscopeEntry,
    db: AsyncSession = Depends(get_db),
    admin: dict[str, Any] = Depends(require_admin_role("super_admin", "ops_dispatch")),
):
    return await panel_service.upsert_horoscope_sign(db, admin["sub"], sign, payload)


@panel_router.get("/notices")
async def list_notices(
    db: AsyncSession = Depends(get_db),
    _: dict[str, Any] = Depends(require_admin_role("super_admin", "ops_dispatch", "support")),
):
    return await panel_service.list_notices(db)


@panel_router.post("/notices", status_code=201)
async def create_notice(
    payload: AdminNoticeCreateRequest,
    db: AsyncSession = Depends(get_db),
    admin: dict[str, Any] = Depends(require_admin_role("super_admin", "ops_dispatch")),
):
    return await panel_service.create_notice(db, admin["sub"], payload)


@panel_router.get("/notices/{notice_id}/acknowledgements")
async def get_notice_acknowledgements(
    notice_id: str,
    db: AsyncSession = Depends(get_db),
    _: dict[str, Any] = Depends(require_admin_role("super_admin", "ops_dispatch", "support")),
):
    return await panel_service.get_notice_acknowledgements(db, notice_id)


@panel_router.post("/notices/{notice_id}/remind")
async def remind_notice(
    notice_id: str,
    payload: AdminNoticeRemindRequest | None = None,
    db: AsyncSession = Depends(get_db),
    admin: dict[str, Any] = Depends(require_admin_role("super_admin", "ops_dispatch", "support")),
):
    return await panel_service.remind_notice(db, admin["sub"], notice_id, payload)


@panel_router.get("/push-notifications")
async def list_push_notifications(
    db: AsyncSession = Depends(get_db),
    _: dict[str, Any] = Depends(require_admin_role("super_admin", "ops_dispatch")),
):
    return await panel_service.list_push_notifications(db)


@panel_router.post("/push-notifications", status_code=201)
async def create_push_notification(
    payload: AdminPushCreateRequest,
    db: AsyncSession = Depends(get_db),
    admin: dict[str, Any] = Depends(require_admin_role("super_admin", "ops_dispatch")),
):
    return await panel_service.create_push_notification(db, admin["sub"], payload)


@panel_router.patch("/push-notifications/{push_id}")
async def update_push_notification(
    push_id: str,
    payload: AdminPushUpdateRequest,
    db: AsyncSession = Depends(get_db),
    admin: dict[str, Any] = Depends(require_admin_role("super_admin", "ops_dispatch")),
):
    return await panel_service.update_push_notification(db, admin["sub"], push_id, payload)
