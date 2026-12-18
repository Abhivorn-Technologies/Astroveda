from datetime import datetime
from typing import Any, Literal
from uuid import UUID

from pydantic import BaseModel, Field, field_validator


class ConsultationCategoryOut(BaseModel):
    id: UUID
    name: str
    slug: str
    description: str | None = None
    topics: list[str]
    duration_seconds: int
    price: float
    premium_price: float | None = None
    disclaimer: str | None = None
    display_order: int

    model_config = {"from_attributes": True}


class FreeChatEligibilityOut(BaseModel):
    eligible: bool
    reason: str | None = None
    duration_seconds: int = 120
    astrologer_available: bool
    active_consultation_id: UUID | None = None


class ConsultationOut(BaseModel):
    id: UUID
    user_id: UUID
    astrologer_id: UUID | None = None
    category_id: UUID | None = None
    consultation_type: str
    mode: str
    status: str
    birth_snapshot: dict[str, Any]
    requested_at: datetime
    accepted_at: datetime | None = None
    ended_at: datetime | None = None
    max_duration_seconds: int | None = None
    duration_seconds: int
    remaining_seconds: int
    rate_per_minute: float = 0.0
    amount_charged: float = 0.0
    is_refunded: bool = False
    low_balance_warning: bool = False
    free_chat_consumed: bool
    prompt_recharge: bool = False
    astrologer_payout_amount: float

    model_config = {"from_attributes": True}


class CategoryStartRequest(BaseModel):
    category_id: UUID
    astrologer_id: UUID
    mode: Literal["chat", "call"] = Field("chat", examples=["chat"])


class PerMinuteStartRequest(BaseModel):
    astrologer_id: UUID
    mode: Literal["chat", "call"] = Field("chat", examples=["chat"])


class SendMessageRequest(BaseModel):
    content: str = Field(..., min_length=1, max_length=2000, examples=["Namaste Acharya ji!"])

    @field_validator("content")
    @classmethod
    def clean_content(cls, v: str) -> str:
        cleaned = v.strip()
        if not cleaned:
            raise ValueError("Message cannot be blank")
        return cleaned


class ChatMessageOut(BaseModel):
    id: UUID
    consultation_id: UUID
    sender_role: str
    sender_id: UUID | None = None
    content: str
    is_read: bool
    created_at: datetime

    model_config = {"from_attributes": True}
