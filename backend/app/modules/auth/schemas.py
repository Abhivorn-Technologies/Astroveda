import re
from datetime import datetime
from uuid import UUID

from pydantic import BaseModel, Field, field_validator

INDIAN_PHONE_RE = re.compile(r"^[6-9]\d{9}$")


def normalize_indian_phone(raw: str) -> str:
    digits = re.sub(r"\D", "", raw)
    if digits.startswith("91") and len(digits) == 12:
        digits = digits[2:]
    if not INDIAN_PHONE_RE.match(digits):
        raise ValueError("Enter a valid 10-digit Indian mobile number")
    return f"+91{digits}"


class SendOtpRequest(BaseModel):
    phone: str = Field(..., examples=["9876543210"])
    accepted_terms: bool = Field(..., description="Must be true (FR-06)")

    @field_validator("phone")
    @classmethod
    def validate_phone(cls, v: str) -> str:
        return normalize_indian_phone(v)


class SendOtpResponse(BaseModel):
    message: str
    resend_after_seconds: int
    expires_in_seconds: int
    dev_otp: str | None = None  # Returned only when DEBUG=true


class VerifyOtpRequest(BaseModel):
    phone: str = Field(..., examples=["9876543210"])
    otp: str = Field(..., min_length=6, max_length=6, pattern=r"^\d{6}$")

    @field_validator("phone")
    @classmethod
    def validate_phone(cls, v: str) -> str:
        return normalize_indian_phone(v)


class UserAuthOut(BaseModel):
    id: UUID
    phone: str
    full_name: str | None = None
    language: str
    is_onboarded: bool
    free_chat_used: bool = False
    terms_accepted_at: datetime | None = None

    model_config = {"from_attributes": True}


class AuthTokensResponse(BaseModel):
    access_token: str
    refresh_token: str
    token_type: str = "bearer"
    is_new_user: bool
    user: UserAuthOut


class RefreshTokenRequest(BaseModel):
    refresh_token: str
