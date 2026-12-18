import uuid
from datetime import date, datetime
from decimal import Decimal

from sqlalchemy import Boolean, Date, DateTime, Float, ForeignKey, Integer, Numeric, String, Text
from sqlalchemy.dialects.postgresql import JSONB, UUID
from sqlalchemy.orm import Mapped, mapped_column

from app.db.mixins import Base, TimestampMixin, UUIDMixin


class PoojaItem(Base, UUIDMixin, TimestampMixin):
    """Pooja / Remedy catalog item (FR-79, FR-80)."""

    __tablename__ = "poojas"

    name: Mapped[str] = mapped_column(String(160), nullable=False)
    category: Mapped[str] = mapped_column(
        String(60), nullable=False, index=True
    )  # Puja & Homam | Dosha remedies | Vastu remedies | Others
    description: Mapped[str | None] = mapped_column(Text, nullable=True)
    benefits: Mapped[list[str]] = mapped_column(JSONB, nullable=False, default=list)
    preparation_checklist: Mapped[list[str]] = mapped_column(JSONB, nullable=False, default=list)
    online_price: Mapped[Decimal] = mapped_column(Numeric(10, 2), nullable=False)
    offline_price: Mapped[Decimal] = mapped_column(Numeric(10, 2), nullable=False)
    premium_price: Mapped[Decimal | None] = mapped_column(Numeric(10, 2), nullable=True)
    duration_minutes: Mapped[int] = mapped_column(Integer, nullable=False, default=60)
    max_slots_per_time: Mapped[int] = mapped_column(Integer, nullable=False, default=3)
    available_slots: Mapped[list[str]] = mapped_column(
        JSONB, nullable=False, default=lambda: ["07:00", "09:00", "11:00", "17:00"]
    )
    rating_avg: Mapped[float] = mapped_column(Float, nullable=False, default=5.0)
    booking_count: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    is_active: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True, index=True)


class PoojaBooking(Base, UUIDMixin, TimestampMixin):
    """Online or offline pooja booking (FR-81 to FR-88)."""

    __tablename__ = "pooja_bookings"

    booking_number: Mapped[str] = mapped_column(String(40), unique=True, nullable=False, index=True)
    user_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True
    )
    pooja_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("poojas.id", ondelete="RESTRICT"), nullable=False, index=True
    )
    mode: Mapped[str | None] = mapped_column(String(12), nullable=True)  # online | offline (set by admin/team)
    booking_date: Mapped[date | None] = mapped_column(Date, nullable=True, index=True)
    slot_time: Mapped[str | None] = mapped_column(String(16), nullable=True)  # IST e.g. "09:00"
    slot_at_utc: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)

    participant_name: Mapped[str] = mapped_column(String(120), nullable=False)
    participant_mobile: Mapped[str] = mapped_column(String(15), nullable=False)
    participant_email: Mapped[str | None] = mapped_column(String(255), nullable=True)
    city: Mapped[str | None] = mapped_column(String(120), nullable=True)
    gotra: Mapped[str] = mapped_column(String(80), nullable=False)
    language: Mapped[str] = mapped_column(String(40), nullable=False)
    address: Mapped[str | None] = mapped_column(Text, nullable=True)
    landmark: Mapped[str | None] = mapped_column(String(200), nullable=True)

    pooja_fee: Mapped[Decimal] = mapped_column(Numeric(10, 2), nullable=False)
    platform_fee: Mapped[Decimal] = mapped_column(Numeric(10, 2), nullable=False, default=Decimal("0.00"))
    taxes: Mapped[Decimal] = mapped_column(Numeric(10, 2), nullable=False, default=Decimal("0.00"))
    total_amount: Mapped[Decimal] = mapped_column(Numeric(12, 2), nullable=False)

    payment_method: Mapped[str] = mapped_column(String(20), nullable=False)
    payment_status: Mapped[str] = mapped_column(String(20), nullable=False, default="paid")
    gateway_order_id: Mapped[str | None] = mapped_column(String(100), nullable=True)
    status: Mapped[str] = mapped_column(
        String(24), nullable=False, default="confirmed", index=True
    )  # pending_payment | confirmed | completed | cancelled

    assigned_pandit_name: Mapped[str | None] = mapped_column(String(120), nullable=True)
    visit_status: Mapped[str] = mapped_column(
        String(24), nullable=False, default="scheduled"
    )  # scheduled | on_the_way | started | completed
    meeting_url: Mapped[str | None] = mapped_column(String(500), nullable=True)

    rating: Mapped[int | None] = mapped_column(Integer, nullable=True)
    rating_tags: Mapped[list[str]] = mapped_column(JSONB, nullable=False, default=list)
    rating_comment: Mapped[str | None] = mapped_column(String(500), nullable=True)
