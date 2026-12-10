from typing import Literal
from uuid import UUID

from pydantic import BaseModel, Field


class UserAstrologerListOut(BaseModel):
    """User-facing astrologer card (FR-34, no private phone)."""

    id: UUID
    name: str
    photo_url: str | None = None
    specialities: list[str]
    languages: list[str]
    experience_years: int
    rate_per_minute: float
    rating_avg: float
    review_count: int
    is_online: bool
    is_busy: bool
    is_enrolled_free_chat: bool

    model_config = {"from_attributes": True}


class UserAstrologerDetailOut(UserAstrologerListOut):
    """User-facing astrologer profile when tapping an astrologer (FR-36)."""

    bio: str | None = None
    is_following: bool = False
    follower_count: int = 0


class FollowStatusOut(BaseModel):
    astrologer_id: UUID
    following: bool
    follower_count: int


class JoinQueueRequest(BaseModel):
    mode: Literal["chat", "call"] = Field("chat", examples=["chat"])


class QueueStatusOut(BaseModel):
    astrologer_id: UUID
    in_queue: bool
    mode: str | None = None
    position: int | None = None
    estimated_wait_minutes: int | None = None
