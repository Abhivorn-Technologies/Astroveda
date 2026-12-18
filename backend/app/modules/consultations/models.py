import uuid
from datetime import datetime
from decimal import Decimal

from sqlalchemy import Boolean, DateTime, Float, ForeignKey, Integer, Numeric, String, Text
from sqlalchemy.dialects.postgresql import JSONB, UUID
from sqlalchemy.orm import Mapped, mapped_column

from app.db.mixins import Base, TimestampMixin, UUIDMixin


class ConsultationCategory(Base, UUIDMixin, TimestampMixin):
    """Admin-managed fixed-time, fixed-price consultation categories (FR-43 to FR-45)."""

    __tablename__ = "consultation_categories"

    name: Mapped[str] = mapped_column(String(80), nullable=False)
    slug: Mapped[str] = mapped_column(String(80), unique=True, nullable=False, index=True)
    description: Mapped[str | None] = mapped_column(Text, nullable=True)
    topics: Mapped[list[str]] = mapped_column(JSONB, nullable=False, default=list)
    duration_seconds: Mapped[int] = mapped_column(Integer, nullable=False)
    price: Mapped[Decimal] = mapped_column(Numeric(10, 2), nullable=False)
    premium_price: Mapped[Decimal | None] = mapped_column(Numeric(10, 2), nullable=True)
    disclaimer: Mapped[str | None] = mapped_column(Text, nullable=True)
    display_order: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    is_active: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True, index=True)


class Consultation(Base, UUIDMixin, TimestampMixin):
    __tablename__ = "consultations"

    user_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True
    )
    astrologer_id: Mapped[uuid.UUID | None] = mapped_column(
        UUID(as_uuid=True), ForeignKey("astrologers.id", ondelete="SET NULL"), nullable=True, index=True
    )
    category_id: Mapped[uuid.UUID | None] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("consultation_categories.id", ondelete="SET NULL"),
        nullable=True,
        index=True,
    )
    consultation_type: Mapped[str] = mapped_column(String(24), nullable=False)  # free_chat | category | per_minute
    mode: Mapped[str] = mapped_column(String(10), nullable=False, default="chat")  # chat | call
    status: Mapped[str] = mapped_column(
        String(24), nullable=False, default="searching", index=True
    )  # searching | active | completed | no_answer | dropped_early | cancelled
    birth_snapshot: Mapped[dict] = mapped_column(JSONB, nullable=False, default=dict)
    requested_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    accepted_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    ended_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    max_duration_seconds: Mapped[int | None] = mapped_column(Integer, nullable=True)
    duration_seconds: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    rate_per_minute: Mapped[Decimal] = mapped_column(Numeric(10, 2), nullable=False, default=Decimal("0.00"))
    amount_charged: Mapped[Decimal] = mapped_column(Numeric(12, 2), nullable=False, default=Decimal("0.00"))
    is_refunded: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    free_chat_consumed: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    astrologer_payout_amount: Mapped[float] = mapped_column(Float, nullable=False, default=0.0)


class ChatMessage(Base, UUIDMixin, TimestampMixin):
    __tablename__ = "chat_messages"

    consultation_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("consultations.id", ondelete="CASCADE"), nullable=False, index=True
    )
    sender_role: Mapped[str] = mapped_column(String(20), nullable=False)  # user | astrologer | system
    sender_id: Mapped[uuid.UUID | None] = mapped_column(UUID(as_uuid=True), nullable=True)
    content: Mapped[str] = mapped_column(Text, nullable=False)
    is_read: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
