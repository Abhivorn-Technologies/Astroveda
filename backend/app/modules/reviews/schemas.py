from datetime import datetime
from typing import Literal
from uuid import UUID

from pydantic import BaseModel, Field, field_validator

ReviewTag = Literal[
    "Knowledgeable",
    "Helpful",
    "Polite",
    "Accurate",
    "Friendly",
    "Professional",
]


class CreateReviewRequest(BaseModel):
    consultation_id: UUID
    rating: int = Field(..., ge=1, le=5, examples=[5])
    tags: list[ReviewTag] = Field(default_factory=list, examples=[["Knowledgeable", "Accurate"]])
    comment: str | None = Field(default=None, max_length=500, examples=["Very insightful reading!"])

    @field_validator("comment")
    @classmethod
    def clean_comment(cls, v: str | None) -> str | None:
        if v is None:
            return None
        cleaned = v.strip()
        return cleaned or None


class UpdateReviewRequest(BaseModel):
    rating: int | None = Field(default=None, ge=1, le=5, examples=[4])
    tags: list[ReviewTag] | None = None
    comment: str | None = Field(default=None, max_length=500)

    @field_validator("comment")
    @classmethod
    def clean_comment(cls, v: str | None) -> str | None:
        if v is None:
            return None
        cleaned = v.strip()
        return cleaned or None


class ReviewOut(BaseModel):
    id: UUID
    consultation_id: UUID
    astrologer_id: UUID
    reviewer_first_name: str
    rating: int
    tags: list[str]
    comment: str | None = None
    astrologer_reply: str | None = None
    replied_at: datetime | None = None
    created_at: datetime
    updated_at: datetime
