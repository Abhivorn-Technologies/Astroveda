import uuid
from datetime import UTC, date, datetime, time, timedelta
from decimal import Decimal

import pytest
from pydantic import ValidationError

from app.modules.admin.schemas import AdminCategoryCreateRequest
from app.modules.auth.models import User
from app.modules.consultations.models import Consultation
from app.modules.consultations.schemas import (
    CategoryStartRequest,
    ChatMessageOut,
    ConsultationCategoryOut,
    ConsultationOut,
    FreeChatEligibilityOut,
    PerMinuteStartRequest,
    SendMessageRequest,
)
from app.modules.consultations.service import (
    _build_birth_snapshot,
    calculate_per_minute_charge,
    compute_remaining_seconds,
)


def test_free_chat_eligibility_schema_eligible():
    out = FreeChatEligibilityOut(
        eligible=True,
        reason=None,
        duration_seconds=120,
        astrologer_available=True,
    )
    assert out.eligible is True
    assert out.duration_seconds == 120
    assert out.active_consultation_id is None


def test_free_chat_eligibility_schema_session_in_progress():
    cid = uuid.uuid4()
    out = FreeChatEligibilityOut(
        eligible=False,
        reason="SESSION_IN_PROGRESS",
        duration_seconds=120,
        astrologer_available=True,
        active_consultation_id=cid,
    )
    assert out.eligible is False
    assert out.reason == "SESSION_IN_PROGRESS"
    assert out.active_consultation_id == cid


def test_build_birth_snapshot_captures_user_birth_details():
    user = User(
        phone="+919876543210",
        full_name="Aarav Sharma",
        gender="male",
        birth_date=date(1996, 8, 15),
        birth_time=time(6, 45),
        birth_time_unknown=False,
        birth_place="Hyderabad, India",
    )
    snap = _build_birth_snapshot(user)
    assert snap["full_name"] == "Aarav Sharma"
    assert snap["birth_date"] == "1996-08-15"
    assert snap["birth_time"] == "06:45:00"
    assert snap["birth_place"] == "Hyderabad, India"


def test_compute_remaining_seconds_counts_down_after_accept():
    now = datetime.now(UTC)
    c = Consultation(
        user_id=uuid.uuid4(),
        consultation_type="free_chat",
        mode="chat",
        status="active",
        requested_at=now - timedelta(seconds=50),
        accepted_at=now - timedelta(seconds=45),
        max_duration_seconds=120,
    )
    assert compute_remaining_seconds(c, now) == 75
    assert compute_remaining_seconds(c, now + timedelta(seconds=100)) == 0


def test_consultation_out_schema():
    now = datetime.now(UTC)
    out = ConsultationOut(
        id=uuid.uuid4(),
        user_id=uuid.uuid4(),
        astrologer_id=uuid.uuid4(),
        consultation_type="free_chat",
        mode="chat",
        status="completed",
        birth_snapshot={"full_name": "Aarav"},
        requested_at=now,
        accepted_at=now,
        ended_at=now,
        max_duration_seconds=120,
        duration_seconds=120,
        remaining_seconds=0,
        free_chat_consumed=True,
        prompt_recharge=True,
        astrologer_payout_amount=10.0,
    )
    assert out.prompt_recharge is True


def test_send_message_request_strips_and_rejects_blank():
    req = SendMessageRequest(content="  Namaste!  ")
    assert req.content == "Namaste!"
    with pytest.raises(ValidationError):
        SendMessageRequest(content="   ")


def test_chat_message_out_schema():
    now = datetime.now(UTC)
    out = ChatMessageOut(
        id=uuid.uuid4(),
        consultation_id=uuid.uuid4(),
        sender_role="user",
        sender_id=uuid.uuid4(),
        content="Hello",
        is_read=False,
        created_at=now,
    )
    assert out.sender_role == "user"


def test_category_create_and_out_schemas():
    req = AdminCategoryCreateRequest(
        name="Health",
        slug="health",
        description="Astrological health insights.",
        topics=["Vitality", "Remedies"],
        duration_seconds=360,
        price=200.0,
        disclaimer="Astrology is not medical advice.",
        display_order=5,
    )
    assert req.slug == "health"
    assert req.disclaimer == "Astrology is not medical advice."

    out = ConsultationCategoryOut(
        id=uuid.uuid4(),
        name=req.name,
        slug=req.slug,
        description=req.description,
        topics=req.topics,
        duration_seconds=req.duration_seconds,
        price=req.price,
        disclaimer=req.disclaimer,
        display_order=req.display_order,
    )
    assert out.duration_seconds == 360


def test_category_start_request_valid_and_invalid_mode():
    req = CategoryStartRequest(
        category_id=uuid.uuid4(),
        astrologer_id=uuid.uuid4(),
        mode="call",
    )
    assert req.mode == "call"
    with pytest.raises(ValidationError):
        CategoryStartRequest(
            category_id=uuid.uuid4(),
            astrologer_id=uuid.uuid4(),
            mode="video",
        )


def test_per_minute_charge_modes():
    rate = Decimal("30.00")
    assert calculate_per_minute_charge(90, rate, "per_second") == Decimal("45.00")
    assert calculate_per_minute_charge(90, rate, "round_up_minute") == Decimal("60.00")
    assert calculate_per_minute_charge(0, rate, "per_second") == Decimal("0.00")


def test_per_minute_start_request_schema():
    req = PerMinuteStartRequest(astrologer_id=uuid.uuid4(), mode="chat")
    assert req.mode == "chat"
