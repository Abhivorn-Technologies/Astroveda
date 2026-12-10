from datetime import date, time, timedelta

import pytest
from pydantic import ValidationError

from app.modules.users.schemas import OnboardingRequest


def _valid_payload(**overrides):
    base = {
        "full_name": "Aarav Sharma",
        "gender": "male",
        "birth_date": date(1996, 8, 15),
        "birth_time": time(6, 45),
        "birth_time_unknown": False,
        "birth_place": "Hyderabad, Telangana, India",
        "birth_latitude": 17.385,
        "birth_longitude": 78.4867,
        "birth_timezone": "Asia/Kolkata",
    }
    base.update(overrides)
    return base


def test_onboarding_valid_payload():
    req = OnboardingRequest(**_valid_payload())
    assert req.full_name == "Aarav Sharma"
    assert req.birth_time == time(6, 45)
    assert req.birth_time_unknown is False


def test_onboarding_minimal_figma_payload_without_coords():
    req = OnboardingRequest(
        full_name="Aarav Sharma",
        gender="male",
        birth_date=date(1996, 8, 15),
        birth_time=time(6, 45),
        birth_time_unknown=False,
        birth_place="Hyderabad, Telangana, India",
    )
    assert req.birth_latitude is None
    assert req.birth_longitude is None
    assert req.birth_timezone is None


def test_onboarding_unknown_birth_time_clears_time():
    req = OnboardingRequest(**_valid_payload(birth_time=time(6, 45), birth_time_unknown=True))
    assert req.birth_time is None
    assert req.birth_time_unknown is True


def test_onboarding_missing_birth_time_when_known_fails():
    with pytest.raises(ValidationError, match="birth_time is required"):
        OnboardingRequest(**_valid_payload(birth_time=None, birth_time_unknown=False))


def test_onboarding_future_birth_date_fails():
    with pytest.raises(ValidationError, match="birth_date cannot be in the future"):
        OnboardingRequest(**_valid_payload(birth_date=date.today() + timedelta(days=1)))


def test_onboarding_invalid_timezone_fails():
    with pytest.raises(ValidationError, match="Invalid IANA timezone"):
        OnboardingRequest(**_valid_payload(birth_timezone="InvalidZone"))
