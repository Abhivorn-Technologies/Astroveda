from datetime import datetime
from typing import Literal
from uuid import UUID

from pydantic import BaseModel, Field


class VideoListOut(BaseModel):
    id: UUID
    title: str
    category: str
    thumbnail_url: str | None = None
    duration_seconds: int
    is_premium: bool
    is_featured: bool
    locked: bool
    available_languages: list[str]


class VideoDetailOut(VideoListOut):
    description: str | None = None
    video_url: str | None = None
    qualities: list[str]
    related_videos: list[VideoListOut] = []


class SubscriptionPlanOut(BaseModel):
    id: UUID
    name: str
    billing_cycle: str
    price: float
    duration_days: int
    category_discount_percent: float
    features: list[str]

    model_config = {"from_attributes": True}


class UserSubscriptionOut(BaseModel):
    id: UUID
    plan_id: UUID
    plan_name: str
    billing_cycle: str
    status: str
    payment_method: str
    gateway_subscription_id: str | None = None
    razorpay_key_id: str | None = None
    auto_renew: bool
    current_period_start: datetime
    current_period_end: datetime
    cancelled_at: datetime | None = None
    referral_code_used: str | None = None
    has_access: bool


class SubscribeRequest(BaseModel):
    plan_id: UUID
    payment_method: Literal["upi_autopay", "card_mandate", "wallet"] = Field(
        "upi_autopay", examples=["upi_autopay"]
    )
    referral_code: str | None = Field(default=None, max_length=24, examples=["AV10001"])


class ReferralValidationOut(BaseModel):
    valid: bool
    referral_code: str
    astrologer_name: str
    message: str


class ConfirmSubscriptionRequest(BaseModel):
    subscription_id: UUID
    gateway_payment_id: str | None = None
    signature: str | None = None
    status: Literal["active", "failed"] = "active"
