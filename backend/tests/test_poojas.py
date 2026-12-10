import uuid
from datetime import UTC, date, datetime

from app.modules.admin.schemas import AdminPoojaBookingUpdateRequest
from app.modules.poojas.schemas import CreatePoojaBookingRequest, RatePoojaBookingRequest
from app.modules.poojas.service import compute_ist_slot_utc


def test_compute_ist_slot_utc():
    utc_dt = compute_ist_slot_utc(date(2026, 12, 20), "09:00")
    assert utc_dt == datetime(2026, 12, 20, 3, 30, tzinfo=UTC)


def test_create_pooja_booking_matches_figma_without_mode_or_date():
    req = CreatePoojaBookingRequest(
        pooja_id=uuid.uuid4(),
        participant_name="Ravi Sharma",
        participant_mobile="9848022115",
        city="Hyderabad, Telangana",
        gotra="Kashyap",
        language="Hindi",
        address="Plot 22, Kondapur, Hyderabad 500084",
    )
    assert req.participant_mobile == "+919848022115"
    assert req.city == "Hyderabad, Telangana"
    assert req.address == "Plot 22, Kondapur, Hyderabad 500084"


def test_admin_can_assign_mode_date_and_slot_later():
    upd = AdminPoojaBookingUpdateRequest(
        mode="offline",
        booking_date=date(2026, 12, 20),
        slot_time="09:00",
        assigned_pandit_name="Pandit Venkat Shastri",
    )
    assert upd.mode == "offline"
    assert upd.slot_time == "09:00"


def test_rate_pooja_booking_schema():
    r = RatePoojaBookingRequest(rating=5, tags=["Authentic"], comment="Peaceful")
    assert r.rating == 5
