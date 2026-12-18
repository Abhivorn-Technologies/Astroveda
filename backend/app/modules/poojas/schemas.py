from datetime import date, datetime
from typing import Literal
from uuid import UUID

from pydantic import BaseModel, EmailStr, Field, field_validator

from app.modules.auth.schemas import normalize_indian_phone


class PoojaListOut(BaseModel):
    id: UUID
    name: str
    category: str
    online_price: float
    offline_price: float
    premium_price: float | None = None
    duration_minutes: int
    rating_avg: float
    booking_count: int

    model_config = {"from_attributes": True}


class PoojaDetailOut(PoojaListOut):
    description: str | None = None
    benefits: list[str]
    preparation_checklist: list[str]
    available_slots: list[str]


class PoojaSlotOut(BaseModel):
    slot_time: str
    available: bool
    remaining_spots: int


class CreatePoojaBookingRequest(BaseModel):
    """Matches Figma Pooja Booking Step 1: team calls user to fix date & online/offline mode."""

    pooja_id: UUID
    participant_name: str = Field(..., min_length=1, max_length=120, examples=["Ravi Sharma"])
    participant_mobile: str = Field(..., examples=["9848022115"])
    city: str = Field(..., min_length=1, max_length=120, examples=["Hyderabad, Telangana"])
    gotra: str = Field(..., min_length=1, max_length=80, examples=["Kashyap"])
    language: str = Field(default="Hindi", min_length=1, max_length=40, examples=["Hindi"])
    address: str | None = Field(
        default=None,
        max_length=500,
        examples=["Plot 22, Kondapur, Hyderabad 500084"],
    )
    landmark: str | None = Field(default=None, max_length=200)
    participant_email: EmailStr | None = Field(default=None, examples=["ravi@example.com"])
    payment_method: Literal["wallet", "upi", "card", "netbanking"] = Field("wallet", examples=["wallet"])

    @field_validator("participant_mobile")
    @classmethod
    def validate_mobile(cls, v: str) -> str:
        return normalize_indian_phone(v)


class ConfirmPoojaBookingRequest(BaseModel):
    booking_id: UUID
    gateway_payment_id: str | None = None
    signature: str | None = None
    status: Literal["paid", "failed"] = "paid"


class RatePoojaBookingRequest(BaseModel):
    rating: int = Field(..., ge=1, le=5, examples=[5])
    tags: list[str] = Field(default_factory=list, examples=[["Authentic", "Punctual"]])
    comment: str | None = Field(default=None, max_length=500, examples=["Very peaceful pooja."])


class PoojaBookingOut(BaseModel):
    id: UUID
    booking_number: str
    pooja_id: UUID
    mode: str | None = None
    booking_date: date | None = None
    slot_time: str | None = None
    participant_name: str
    participant_mobile: str
    participant_email: str | None = None
    city: str | None = None
    gotra: str
    language: str
    address: str | None = None
    landmark: str | None = None
    pooja_fee: float
    platform_fee: float
    taxes: float
    total_amount: float
    payment_method: str
    payment_status: str
    gateway_order_id: str | None = None
    razorpay_key_id: str | None = None
    status: str
    assigned_pandit_name: str | None = None
    visit_status: str
    meeting_url: str | None = None
    preparation_checklist: list[str] = []
    rating: int | None = None
    rating_tags: list[str] = []
    rating_comment: str | None = None
    created_at: datetime


class CancelPoojaBookingOut(BaseModel):
    booking_id: UUID
    status: str
    refunded: bool
    refund_amount: float
    message: str
