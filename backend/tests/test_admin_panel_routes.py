from app.main import app
from app.modules.admin.panel_schemas import (
    AdminAstrologerFullUpdateRequest,
    AdminChangePasswordRequest,
    AdminMarkSettledRequest,
    AdminPanditCreateRequest,
    AdminPoojaRefundRequest,
    AdminProfileUpdateRequest,
)


def test_panel_routes_registered_in_openapi():
    paths = app.openapi()["paths"]
    expected = [
        "/api/v1/admin/me",
        "/api/v1/admin/change-password",
        "/api/v1/admin/forgot-password",
        "/api/v1/admin/verify-reset-code",
        "/api/v1/admin/reset-password",
        "/api/v1/admin/nav-counts",
        "/api/v1/admin/dashboard",
        "/api/v1/admin/sessions/live",
        "/api/v1/admin/sessions/history",
        "/api/v1/admin/sessions/{session_id}/end",
        "/api/v1/admin/sessions/{session_id}/refund",
        "/api/v1/admin/users/{user_id}/detail",
        "/api/v1/admin/astrologers/{astrologer_id}",
        "/api/v1/admin/astrologers/{astrologer_id}/full",
        "/api/v1/admin/transactions",
        "/api/v1/admin/subscriptions",
        "/api/v1/admin/poojas/{pooja_id}",
        "/api/v1/admin/pooja-bookings/{booking_id}",
        "/api/v1/admin/pooja-bookings/{booking_id}/refund",
        "/api/v1/admin/orders/{order_id}",
        "/api/v1/admin/products/{product_id}",
        "/api/v1/admin/coupons/{coupon_id}",
        "/api/v1/admin/videos/{video_id}",
        "/api/v1/admin/banners/{banner_id}",
        "/api/v1/admin/approvals",
        "/api/v1/admin/settlements",
        "/api/v1/admin/settlements/mark-settled",
        "/api/v1/admin/pandits",
        "/api/v1/admin/offers",
        "/api/v1/admin/horoscope",
        "/api/v1/admin/notices",
        "/api/v1/admin/push-notifications",
    ]
    for path in expected:
        assert path in paths, f"Missing route: {path}"


def test_panel_schemas_validation():
    prof = AdminProfileUpdateRequest(full_name="Super Admin", email="admin@astrovedas.in")
    assert prof.email == "admin@astrovedas.in"

    pw = AdminChangePasswordRequest(current_password="old", new_password="newpassword123")
    assert pw.new_password == "newpassword123"

    astro = AdminAstrologerFullUpdateRequest(name="Acharya", rate_per_minute=30.0)
    assert astro.rate_per_minute == 30.0

    settled = AdminMarkSettledRequest(ids=["S-1"], utr="UTR123", date="9 Dec", note="Paid")
    assert settled.ids == ["S-1"]

    pandit = AdminPanditCreateRequest(name="Pt. Sharma", mobile="9876543210", city="Hyderabad")
    assert pandit.modes == "Both"

    refund = AdminPoojaRefundRequest(reason="Cancelled by user", amount=1100.0, refund_to="Wallet")
    assert refund.refund_to == "Wallet"
