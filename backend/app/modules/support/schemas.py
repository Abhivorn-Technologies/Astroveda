from datetime import datetime
from typing import Literal
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field


class SupportContactOut(BaseModel):
    support_phone: str
    support_email: str
    support_hours: str
    whatsapp_number: str | None = None


class FaqOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    question: str
    answer: str
    category: str
    display_order: int
    is_active: bool
    created_at: datetime


class SupportInfoOut(BaseModel):
    contact: SupportContactOut
    faqs: list[FaqOut]


class SupportTicketCreateRequest(BaseModel):
    subject: str = Field(..., min_length=2, max_length=200)
    category: Literal["general", "consultation", "payment", "order", "pooja", "account"] = "general"
    message: str = Field(..., min_length=1, max_length=4000)
    reference_type: str | None = Field(default=None, max_length=32)
    reference_id: UUID | None = None


class SupportMessageCreateRequest(BaseModel):
    message: str = Field(..., min_length=1, max_length=4000)


class SupportMessageOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    ticket_id: UUID
    sender_type: str
    sender_id: UUID
    message: str
    created_at: datetime


class SupportTicketOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    user_id: UUID
    subject: str
    category: str
    status: str
    reference_type: str | None = None
    reference_id: UUID | None = None
    created_at: datetime
    updated_at: datetime


class SupportTicketDetailOut(SupportTicketOut):
    messages: list[SupportMessageOut] = Field(default_factory=list)


class SupportTicketListOut(BaseModel):
    items: list[SupportTicketOut]
    total: int
    page: int
    page_size: int


class LegalPageOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    slug: str
    title: str
    content: str
    version: str
    is_published: bool
    updated_at: datetime | None = None
