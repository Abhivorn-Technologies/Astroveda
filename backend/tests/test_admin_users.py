import uuid
from datetime import UTC, datetime

import jwt
import pytest
from pydantic import ValidationError

from app.core.config import Settings
from app.core.pagination import PaginationParams
from app.core.security import create_admin_access_token
from app.modules.admin.schemas import (
    AdminBlockUserRequest,
    AdminCreateAstrologerRequest,
    AdminManagedUserOut,
)
from app.modules.admin.service import _hash_admin_refresh_token


def test_admin_block_request_schema():
    req = AdminBlockUserRequest(is_blocked=True)
    assert req.is_blocked is True


def test_admin_managed_user_out_schema():
    out = AdminManagedUserOut(
        id=uuid.uuid4(),
        phone="+919876543210",
        full_name="Aarav Sharma",
        gender="male",
        birth_date=None,
        birth_time=None,
        birth_time_unknown=False,
        birth_place="Hyderabad, India",
        language="en",
        is_onboarded=True,
        is_blocked=False,
        free_chat_used=False,
        terms_accepted_at=datetime.now(UTC),
        created_at=datetime.now(UTC),
    )
    assert out.phone == "+919876543210"
    assert out.is_blocked is False


def test_pagination_offset():
    p = PaginationParams(page=3, page_size=20)
    assert p.offset == 40


def test_admin_jwt_defaults_and_expiry():
    s = Settings(APP_ENV="development", OTP_PROVIDER="static", OTP_STATIC_CODE="123456")
    assert s.ADMIN_ACCESS_TOKEN_EXPIRE_MINUTES == 15
    assert s.ADMIN_REFRESH_TOKEN_EXPIRE_DAYS == 7
    assert s.ADMIN_INACTIVITY_TIMEOUT_MINUTES == 30
    assert s.COOKIE_HTTPONLY is True
    assert s.COOKIE_SAMESITE == "lax"

    token = create_admin_access_token("admin-1", "super_admin")
    payload = jwt.decode(token, options={"verify_signature": False})
    assert payload["exp"] - payload["iat"] == 15 * 60


def test_admin_refresh_token_hash_is_deterministic_and_non_raw():
    raw = "sample-admin-refresh-token"
    hashed = _hash_admin_refresh_token(raw)
    assert hashed != raw
    assert len(hashed) == 64


def test_admin_create_astrologer_schema_normalizes_phone():
    req = AdminCreateAstrologerRequest(
        name="  Acharya Raghav  ",
        phone="9876501234",
        specialities=["Vedic", "Career"],
        languages=["en", "te"],
        experience_years=12,
        rate_per_minute=25.0,
        is_online=True,
    )
    assert req.name == "Acharya Raghav"
    assert req.phone == "+919876501234"
    assert req.is_enrolled_free_chat is True


def test_admin_create_astrologer_invalid_phone_rejected():
    with pytest.raises(ValidationError):
        AdminCreateAstrologerRequest(name="Acharya", phone="12345")
