import uuid
from datetime import datetime
from decimal import Decimal

from sqlalchemy import Boolean, DateTime, ForeignKey, Integer, Numeric, String, Text
from sqlalchemy.dialects.postgresql import JSONB, UUID
from sqlalchemy.orm import Mapped, mapped_column

from app.db.mixins import Base, TimestampMixin, UUIDMixin


class VideoItem(Base, UUIDMixin, TimestampMixin):
    """Astrology & spiritual videos (FR-89, FR-90, FR-92, FR-94)."""

    __tablename__ = "videos"

    title_en: Mapped[str] = mapped_column(String(200), nullable=False)
    title_te: Mapped[str | None] = mapped_column(String(200), nullable=True)
    description_en: Mapped[str | None] = mapped_column(Text, nullable=True)
    description_te: Mapped[str | None] = mapped_column(Text, nullable=True)
    category: Mapped[str] = mapped_column(String(60), nullable=False, index=True)
    thumbnail_url: Mapped[str | None] = mapped_column(String(500), nullable=True)
    video_url_en: Mapped[str] = mapped_column(String(500), nullable=False)
    video_url_te: Mapped[str | None] = mapped_column(String(500), nullable=True)
    qualities: Mapped[list[str]] = mapped_column(JSONB, nullable=False, default=lambda: ["480p", "720p"])
    duration_seconds: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    is_premium: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False, index=True)
    is_featured: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    is_active: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True, index=True)


class SubscriptionPlan(Base, UUIDMixin, TimestampMixin):
    """Monthly and yearly video subscription plans priced by admin (FR-91)."""

    __tablename__ = "subscription_plans"

    name: Mapped[str] = mapped_column(String(80), nullable=False)
    billing_cycle: Mapped[str] = mapped_column(String(16), unique=True, nullable=False)  # monthly | yearly
    price: Mapped[Decimal] = mapped_column(Numeric(10, 2), nullable=False)
    duration_days: Mapped[int] = mapped_column(Integer, nullable=False)
    category_discount_percent: Mapped[Decimal] = mapped_column(
        Numeric(5, 2), nullable=False, default=Decimal("0.00")
    )
    referral_commission_percent: Mapped[Decimal] = mapped_column(
        Numeric(5, 2), nullable=False, default=Decimal("0.00")
    )
    features: Mapped[list[str]] = mapped_column(JSONB, nullable=False, default=list)
    is_active: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True)


class UserSubscription(Base, UUIDMixin, TimestampMixin):
    """User's video subscription with auto-renew & period-end access (FR-91, FR-93, Section 5.6)."""

    __tablename__ = "user_subscriptions"

    user_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True
    )
    plan_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("subscription_plans.id", ondelete="RESTRICT"), nullable=False
    )
    status: Mapped[str] = mapped_column(
        String(24), nullable=False, default="active", index=True
    )  # pending_payment | active | cancelled | expired
    payment_method: Mapped[str] = mapped_column(String(24), nullable=False)  # upi_autopay | card_mandate | wallet
    gateway_subscription_id: Mapped[str | None] = mapped_column(String(100), nullable=True)
    auto_renew: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True)
    current_period_start: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    current_period_end: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    cancelled_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    referred_by_astrologer_id: Mapped[uuid.UUID | None] = mapped_column(
        UUID(as_uuid=True), ForeignKey("astrologers.id", ondelete="SET NULL"), nullable=True, index=True
    )
    referral_code_used: Mapped[str | None] = mapped_column(String(24), nullable=True)


class AstrologerReferralCommission(Base, UUIDMixin, TimestampMixin):
    """Commission earned by an astrologer when a user subscribes with their Referral ID."""

    __tablename__ = "astrologer_referral_commissions"

    astrologer_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("astrologers.id", ondelete="CASCADE"), nullable=False, index=True
    )
    subscription_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("user_subscriptions.id", ondelete="CASCADE"),
        unique=True,
        nullable=False,
    )
    user_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("users.id", ondelete="CASCADE"), nullable=False
    )
    plan_price: Mapped[Decimal] = mapped_column(Numeric(10, 2), nullable=False)
    commission_rate_percent: Mapped[Decimal] = mapped_column(Numeric(5, 2), nullable=False)
    commission_amount: Mapped[Decimal] = mapped_column(Numeric(10, 2), nullable=False)
    status: Mapped[str] = mapped_column(
        String(20), nullable=False, default="pending", index=True
    )  # pending | settled
    settled_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    settled_by_admin_id: Mapped[uuid.UUID | None] = mapped_column(UUID(as_uuid=True), nullable=True)
    settlement_reference: Mapped[str | None] = mapped_column(String(100), nullable=True)
