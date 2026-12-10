import re
from datetime import date, time
from typing import Literal
from uuid import UUID
from zoneinfo import ZoneInfo, ZoneInfoNotFoundError, available_timezones

from pydantic import BaseModel, Field, field_validator, model_validator

IANA_TZ_RE = re.compile(r"^(?:UTC|[A-Za-z_]+(?:/[A-Za-z0-9_+-]+)+)$")


class OnboardingRequest(BaseModel):
    """5-step onboarding payload (FR-07 to FR-12)."""

    full_name: str = Field(..., min_length=1, max_length=120, examples=["Aarav Sharma"])
    gender: Literal["male", "female", "other"] = Field(..., examples=["male"])
    birth_date: date = Field(..., examples=["1996-08-15"])
    birth_time: time | None = Field(None, examples=["06:45:00"])
    birth_time_unknown: bool = Field(False, description="True if user selects 'I don't know my exact birth time'")
    birth_place: str = Field(..., min_length=1, max_length=255, examples=["Hyderabad, Telangana, India"])
    birth_latitude: float | None = Field(None, ge=-90.0, le=90.0, examples=[17.385])
    birth_longitude: float | None = Field(None, ge=-180.0, le=180.0, examples=[78.4867])
    birth_timezone: str | None = Field(None, min_length=1, max_length=64, examples=["Asia/Kolkata"])

    @field_validator("full_name", "birth_place")
    @classmethod
    def strip_non_empty(cls, v: str) -> str:
        cleaned = v.strip()
        if not cleaned:
            raise ValueError("Field cannot be blank")
        return cleaned

    @field_validator("birth_date")
    @classmethod
    def validate_birth_date(cls, v: date) -> date:
        if v > date.today():
            raise ValueError("birth_date cannot be in the future")
        return v

    @field_validator("birth_timezone")
    @classmethod
    def validate_timezone(cls, v: str | None) -> str | None:
        if v is None:
            return None
        cleaned = v.strip()
        if not IANA_TZ_RE.match(cleaned):
            raise ValueError(f"Invalid IANA timezone: {v}")
        if available_timezones():
            try:
                ZoneInfo(cleaned)
            except ZoneInfoNotFoundError as exc:
                raise ValueError(f"Invalid IANA timezone: {v}") from exc
        return cleaned

    @model_validator(mode="after")
    def validate_birth_time_rule(self) -> "OnboardingRequest":
        if self.birth_time_unknown:
            self.birth_time = None
        elif self.birth_time is None:
            raise ValueError("birth_time is required unless birth_time_unknown is true")
        return self


class LanguageUpdateRequest(BaseModel):
    """App language preference (FR-95 to FR-97)."""

    language: Literal["en", "te"] = Field(..., examples=["te"])


class DeleteAccountRequest(BaseModel):
    """Explicit confirmation for irreversible account deletion (FR-102)."""

    confirm: bool = Field(..., examples=[True])


class UserProfileUpdateRequest(BaseModel):
    """Partial profile edit (FR-11, FR-99). Mobile number is read-only."""

    full_name: str | None = Field(None, min_length=1, max_length=120, examples=["Aarav Sharma"])
    gender: Literal["male", "female", "other"] | None = Field(None, examples=["male"])
    birth_date: date | None = Field(None, examples=["1996-08-15"])
    birth_time: time | None = Field(None, examples=["06:45:00"])
    birth_time_unknown: bool | None = None
    birth_place: str | None = Field(None, min_length=1, max_length=255, examples=["Hyderabad, Telangana, India"])
    birth_latitude: float | None = Field(None, ge=-90.0, le=90.0, examples=[17.385])
    birth_longitude: float | None = Field(None, ge=-180.0, le=180.0, examples=[78.4867])
    birth_timezone: str | None = Field(None, min_length=1, max_length=64, examples=["Asia/Kolkata"])
    language: Literal["en", "te"] | None = Field(None, examples=["en"])

    @field_validator("full_name", "birth_place")
    @classmethod
    def strip_optional_non_empty(cls, v: str | None) -> str | None:
        if v is None:
            return None
        cleaned = v.strip()
        if not cleaned:
            raise ValueError("Field cannot be blank")
        return cleaned

    @field_validator("birth_date")
    @classmethod
    def validate_optional_birth_date(cls, v: date | None) -> date | None:
        if v is not None and v > date.today():
            raise ValueError("birth_date cannot be in the future")
        return v

    @field_validator("birth_timezone")
    @classmethod
    def validate_optional_timezone(cls, v: str | None) -> str | None:
        if v is None:
            return None
        cleaned = v.strip()
        if not IANA_TZ_RE.match(cleaned):
            raise ValueError(f"Invalid IANA timezone: {v}")
        if available_timezones():
            try:
                ZoneInfo(cleaned)
            except ZoneInfoNotFoundError as exc:
                raise ValueError(f"Invalid IANA timezone: {v}") from exc
        return cleaned


class UserProfileOut(BaseModel):
    id: UUID
    phone: str
    full_name: str | None = None
    gender: str | None = None
    birth_date: date | None = None
    birth_time: time | None = None
    birth_time_unknown: bool
    birth_place: str | None = None
    birth_latitude: float | None = None
    birth_longitude: float | None = None
    birth_timezone: str | None = None
    language: str
    is_onboarded: bool
    free_chat_used: bool

    model_config = {"from_attributes": True}
