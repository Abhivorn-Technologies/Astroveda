import uuid
from datetime import UTC, datetime, timedelta
from unittest.mock import AsyncMock, MagicMock

import pytest
from pydantic import ValidationError

from app.core.config import Settings
from app.core.exceptions import AppException
from app.integrations.sms import ExotelOtpProvider, StaticEnvOtpProvider, get_otp_provider
from app.modules.auth import service
from app.modules.auth.models import OtpChallenge, RefreshToken


def test_static_otp_forbidden_in_production():
    with pytest.raises(ValidationError, match="forbidden when APP_ENV='production'"):
        Settings(APP_ENV="production", OTP_PROVIDER="exotel", OTP_STATIC_CODE="123456")


def test_static_otp_requires_6_digits():
    with pytest.raises(ValidationError, match="OTP_STATIC_CODE must be set"):
        Settings(APP_ENV="development", OTP_PROVIDER="static", OTP_STATIC_CODE="123")


def test_static_provider_generates_random_6_digit_otp():
    provider = StaticEnvOtpProvider()
    otp = provider.generate_otp()
    assert len(otp) == 6 and otp.isdigit()


def test_exotel_provider_selected_from_settings(monkeypatch):
    monkeypatch.setattr("app.integrations.sms.settings.OTP_PROVIDER", "exotel")
    provider = get_otp_provider()
    assert isinstance(provider, ExotelOtpProvider)
    otp = provider.generate_otp()
    assert len(otp) == 6 and otp.isdigit()


@pytest.mark.asyncio
async def test_send_otp_requires_terms():
    db = AsyncMock()
    with pytest.raises(AppException) as exc:
        await service.send_otp(db, "+919876543210", accepted_terms=False)
    assert exc.value.code == "TERMS_NOT_ACCEPTED"
    assert exc.value.status_code == 400


@pytest.mark.asyncio
async def test_verify_otp_locks_after_3_wrong_attempts():
    now = datetime.now(UTC)
    challenge = OtpChallenge(
        phone="+919876543210",
        otp_hash=service._hmac_hash("+919876543210:123456"),
        expires_at=now + timedelta(minutes=5),
        resend_available_at=now + timedelta(seconds=30),
        attempts=2,
        locked_until=None,
    )

    result = MagicMock()
    result.scalar_one_or_none.return_value = challenge

    db = AsyncMock()
    db.execute.return_value = result

    with pytest.raises(AppException) as exc:
        await service.verify_otp(db, "+919876543210", "000000")

    assert exc.value.code == "INVALID_OTP"
    assert exc.value.details == {"attempts_left": 0}
    assert challenge.attempts == 3
    assert challenge.locked_until is not None


@pytest.mark.asyncio
async def test_refresh_token_reuse_revokes_family():
    now = datetime.now(UTC)
    family_id = uuid.uuid4()
    revoked_row = RefreshToken(
        id=uuid.uuid4(),
        user_id=uuid.uuid4(),
        family_id=family_id,
        token_hash=service._hmac_hash("replayed-token"),
        expires_at=now + timedelta(days=10),
        revoked=True,
    )

    result = MagicMock()
    result.scalar_one_or_none.return_value = revoked_row

    db = AsyncMock()
    db.execute.return_value = result

    with pytest.raises(AppException) as exc:
        await service.refresh_access_token(db, "replayed-token")

    assert exc.value.code == "INVALID_REFRESH_TOKEN"
    assert exc.value.status_code == 401
    assert db.execute.call_count == 2  # select + update revoke family
    db.commit.assert_awaited_once()
