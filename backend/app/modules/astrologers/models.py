import uuid

from sqlalchemy import Boolean, Float, ForeignKey, Integer, String, Text, UniqueConstraint
from sqlalchemy.dialects.postgresql import JSONB, UUID
from sqlalchemy.orm import Mapped, mapped_column

from app.db.mixins import Base, TimestampMixin, UUIDMixin


class Astrologer(Base, UUIDMixin, TimestampMixin):
    __tablename__ = "astrologers"

    name: Mapped[str] = mapped_column(String(120), nullable=False)
    phone: Mapped[str] = mapped_column(String(15), unique=True, nullable=False, index=True)
    referral_code: Mapped[str | None] = mapped_column(String(24), unique=True, nullable=True, index=True)
    photo_url: Mapped[str | None] = mapped_column(String(500), nullable=True)
    bio: Mapped[str | None] = mapped_column(Text, nullable=True)
    specialities: Mapped[list[str]] = mapped_column(JSONB, nullable=False, default=list)
    languages: Mapped[list[str]] = mapped_column(JSONB, nullable=False, default=list)
    experience_years: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    rate_per_minute: Mapped[float] = mapped_column(Float, nullable=False, default=20.0)
    rating_avg: Mapped[float] = mapped_column(Float, nullable=False, default=5.0)
    review_count: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    is_online: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False, index=True)
    is_busy: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    is_enrolled_free_chat: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True, index=True)
    is_active: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True)
    email: Mapped[str | None] = mapped_column(String(255), nullable=True)
    gender: Mapped[str | None] = mapped_column(String(20), nullable=True)
    city: Mapped[str | None] = mapped_column(String(120), nullable=True)
    remedy_commission: Mapped[float | None] = mapped_column(Float, nullable=True)
    pan: Mapped[str | None] = mapped_column(String(16), nullable=True)
    aadhaar_last4: Mapped[str | None] = mapped_column(String(4), nullable=True)
    account_holder: Mapped[str | None] = mapped_column(String(120), nullable=True)
    account_number: Mapped[str | None] = mapped_column(String(32), nullable=True)
    ifsc: Mapped[str | None] = mapped_column(String(16), nullable=True)
    account_type: Mapped[str | None] = mapped_column(String(20), nullable=True)
    bank: Mapped[str | None] = mapped_column(String(120), nullable=True)


class AstrologerFollow(Base, UUIDMixin, TimestampMixin):
    """User follows an astrologer (FR-36, FR-98)."""

    __tablename__ = "astrologer_follows"
    __table_args__ = (
        UniqueConstraint("user_id", "astrologer_id", name="uq_follow_user_astrologer"),
    )

    user_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True
    )
    astrologer_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("astrologers.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )


class AstrologerQueueEntry(Base, UUIDMixin, TimestampMixin):
    """Busy astrologer wait queue without charging (FR-37)."""

    __tablename__ = "astrologer_queue"

    user_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True
    )
    astrologer_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("astrologers.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    mode: Mapped[str] = mapped_column(String(10), nullable=False, default="chat")  # chat | call
    status: Mapped[str] = mapped_column(
        String(20), nullable=False, default="waiting", index=True
    )  # waiting | notified | cancelled
