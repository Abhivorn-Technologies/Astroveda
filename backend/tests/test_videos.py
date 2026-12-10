import uuid
from datetime import UTC, datetime, timedelta

from app.modules.videos.models import SubscriptionPlan, UserSubscription, VideoItem
from app.modules.videos.schemas import SubscribeRequest
from app.modules.videos.service import (
    _resolve_video_locale,
    _to_subscription_out,
    _to_video_list_out,
)


def test_video_locale_resolution_and_locking():
    v = VideoItem(
        id=uuid.uuid4(),
        title_en="Saturn Transit",
        title_te="శని గోచారం",
        description_en="English desc",
        description_te="తెలుగు వివరణ",
        category="Planets",
        video_url_en="https://cdn.example.com/en.mp4",
        video_url_te="https://cdn.example.com/te.mp4",
        qualities=["480p", "720p"],
        duration_seconds=300,
        is_premium=True,
        is_featured=True,
        is_active=True,
    )
    title, desc, url = _resolve_video_locale(v, "te")
    assert title == "శని గోచారం"
    assert desc == "తెలుగు వివరణ"
    assert url == "https://cdn.example.com/te.mp4"

    locked_out = _to_video_list_out(v, "en", is_subscribed=False)
    assert locked_out.locked is True
    assert locked_out.available_languages == ["en", "te"]

    unlocked_out = _to_video_list_out(v, "en", is_subscribed=True)
    assert unlocked_out.locked is False


def test_cancelled_subscription_retains_access_until_period_end():
    now = datetime.now(UTC)
    plan = SubscriptionPlan(
        id=uuid.uuid4(),
        name="Monthly Premium",
        billing_cycle="monthly",
        price=199.0,
        duration_days=30,
        features=["All premium videos"],
    )
    sub = UserSubscription(
        id=uuid.uuid4(),
        user_id=uuid.uuid4(),
        plan_id=plan.id,
        status="cancelled",
        payment_method="upi_autopay",
        auto_renew=False,
        current_period_start=now - timedelta(days=5),
        current_period_end=now + timedelta(days=25),
        cancelled_at=now,
    )
    out = _to_subscription_out(sub, plan, now)
    assert out.auto_renew is False
    assert out.has_access is True


def test_subscribe_request_schema():
    req = SubscribeRequest(plan_id=uuid.uuid4(), payment_method="wallet")
    assert req.payment_method == "wallet"


def test_referral_and_commission_schemas():
    from app.modules.admin.schemas import AdminSettleCommissionRequest
    from app.modules.videos.schemas import ReferralValidationOut

    sub_req = SubscribeRequest(plan_id=uuid.uuid4(), payment_method="wallet", referral_code="AV10001")
    assert sub_req.referral_code == "AV10001"

    val = ReferralValidationOut(
        valid=True,
        referral_code="AV10001",
        astrologer_name="Acharya Ramesh",
        message="Referred by Acharya Ramesh. Your price stays the same.",
    )
    assert val.valid is True

    settle = AdminSettleCommissionRequest(settlement_reference="UTR12345678")
    assert settle.settlement_reference == "UTR12345678"


def test_admin_plan_discount_and_commission_fields():
    from app.modules.admin.schemas import AdminPlanCreateRequest, AdminPlanUpdateRequest

    create_req = AdminPlanCreateRequest(
        name="Yearly Premium",
        billing_cycle="yearly",
        price=999.0,
        duration_days=365,
        category_discount_percent=5.0,
        referral_commission_percent=12.0,
    )
    assert create_req.category_discount_percent == 5.0
    assert create_req.referral_commission_percent == 12.0

    upd = AdminPlanUpdateRequest(category_discount_percent=7.5)
    assert upd.category_discount_percent == 7.5
