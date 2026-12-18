from datetime import date, datetime
from typing import Any, Literal
from uuid import UUID

from pydantic import BaseModel, EmailStr, Field


class AdminProfileUpdateRequest(BaseModel):
    full_name: str = Field(..., min_length=1, max_length=120)
    email: EmailStr


class AdminChangePasswordRequest(BaseModel):
    current_password: str = Field(..., min_length=1)
    new_password: str = Field(..., min_length=8, max_length=128)


class AdminForgotPasswordRequest(BaseModel):
    email: EmailStr


class AdminVerifyResetCodeRequest(BaseModel):
    email: EmailStr
    code: str = Field(..., min_length=6, max_length=6)


class AdminVerifyResetCodeResponse(BaseModel):
    reset_token: str


class AdminResetPasswordRequest(BaseModel):
    reset_token: str = Field(..., min_length=10)
    new_password: str = Field(..., min_length=8, max_length=128)


class AdminNavCountsOut(BaseModel):
    live: int = 0
    approvals: int = 0
    pooja: int = 0
    store: int = 0
    support: int = 0


class AdminDashboardOut(BaseModel):
    nav_counts: AdminNavCountsOut
    total_users: int = 0
    active_users: int = 0
    total_astrologers: int = 0
    online_astrologers: int = 0
    live_sessions_count: int = 0
    completed_sessions_count: int = 0
    total_session_revenue: float = 0.0
    pending_pooja_orders: int = 0
    pending_store_orders: int = 0
    open_support_tickets: int = 0


class AdminSessionOut(BaseModel):
    id: UUID
    user_id: UUID
    user_name: str
    user_phone: str
    astrologer_id: UUID | None = None
    astrologer_name: str
    consultation_type: str
    mode: str
    status: str
    category_name: str | None = None
    duration_seconds: int
    rate_per_minute: float
    amount_charged: float
    is_refunded: bool
    requested_at: datetime
    accepted_at: datetime | None = None
    ended_at: datetime | None = None


class AdminAstrologerFullUpdateRequest(BaseModel):
    name: str | None = Field(default=None, min_length=1, max_length=120)
    phone: str | None = None
    photo_url: str | None = None
    bio: str | None = None
    specialities: list[str] | None = None
    languages: list[str] | None = None
    experience_years: int | None = Field(default=None, ge=0, le=80)
    rate_per_minute: float | None = Field(default=None, gt=0)
    referral_code: str | None = Field(default=None, max_length=24)
    is_online: bool | None = None
    is_enrolled_free_chat: bool | None = None
    is_active: bool | None = None
    email: str | None = Field(default=None, max_length=255)
    gender: str | None = Field(default=None, max_length=20)
    city: str | None = Field(default=None, max_length=120)
    remedy_commission: float | None = Field(default=None, ge=0, le=100)
    pan: str | None = Field(default=None, max_length=16)
    aadhaar_last4: str | None = Field(default=None, max_length=4)
    account_holder: str | None = Field(default=None, max_length=120)
    account_number: str | None = Field(default=None, max_length=32)
    ifsc: str | None = Field(default=None, max_length=16)
    account_type: str | None = Field(default=None, max_length=20)
    bank: str | None = Field(default=None, max_length=120)


class AdminTransactionOut(BaseModel):
    id: UUID
    user_id: UUID
    user_name: str
    txn_type: str
    direction: str
    amount: float
    balance_after: float
    status: str
    gateway_payment_id: str | None = None
    description: str | None = None
    created_at: datetime


class AdminUserSubscriptionOut(BaseModel):
    id: UUID
    user_id: UUID
    user_name: str
    plan_name: str
    billing_cycle: str
    plan_price: float
    status: str
    referral_code_used: str | None = None
    referrer_name: str | None = None
    current_period_start: datetime
    current_period_end: datetime
    created_at: datetime


class AdminPoojaUpdateRequest(BaseModel):
    name: str | None = Field(default=None, min_length=1, max_length=160)
    category: str | None = Field(default=None, min_length=1, max_length=60)
    description: str | None = None
    benefits: list[str] | None = None
    preparation_checklist: list[str] | None = None
    online_price: float | None = Field(default=None, gt=0)
    offline_price: float | None = Field(default=None, gt=0)
    premium_price: float | None = Field(default=None, gt=0)
    duration_minutes: int | None = Field(default=None, ge=15)
    is_active: bool | None = None


class AdminPoojaRefundRequest(BaseModel):
    reason: str = Field(..., min_length=2, max_length=300)
    amount: float = Field(..., gt=0)
    refund_to: Literal["Original payment", "Wallet"] = "Original payment"


class AdminCouponUpdateRequest(BaseModel):
    is_active: bool | None = None
    discount_type: Literal["percent", "flat"] | None = None
    discount_value: float | None = Field(default=None, gt=0)
    min_order_amount: float | None = Field(default=None, ge=0)
    expires_at: datetime | None = None
    clear_expiry: bool = False
    used_on: Literal["Store", "Pooja", "Both"] | None = None
    usage_limit: int | None = Field(default=None, ge=1)
    clear_usage_limit: bool = False


class AdminVideoUpdateRequest(BaseModel):
    title_en: str | None = Field(default=None, min_length=1, max_length=200)
    title_te: str | None = None
    description_en: str | None = None
    category: str | None = None
    thumbnail_url: str | None = None
    video_url_en: str | None = None
    duration_seconds: int | None = Field(default=None, ge=1)
    is_premium: bool | None = None
    is_featured: bool | None = None
    is_active: bool | None = None


class AdminApprovalActionRequest(BaseModel):
    reason: str | None = None


class AdminSettleDeletionRequest(BaseModel):
    utr: str = Field(..., min_length=2, max_length=100)


class AdminMarkSettledRequest(BaseModel):
    ids: list[str] = Field(..., min_length=1)
    utr: str = Field(..., min_length=2, max_length=100)
    date: str = Field(..., min_length=2, max_length=40)
    note: str = ""


class AdminPanditCreateRequest(BaseModel):
    name: str = Field(..., min_length=1, max_length=120)
    mobile: str = Field(..., min_length=6, max_length=20)
    modes: Literal["Both", "Online", "Offline"] = "Both"
    city: str = Field(..., min_length=1, max_length=80)
    active: bool = True


class AdminPanditUpdateRequest(BaseModel):
    active: bool | None = None
    name: str | None = None
    mobile: str | None = None
    modes: Literal["Both", "Online", "Offline"] | None = None
    city: str | None = None


class AdminOfferCreateRequest(BaseModel):
    name: str = Field(..., min_length=1, max_length=120)
    sub: str = Field(default="", max_length=240)
    who: str = Field(..., min_length=1, max_length=160)
    value: str = Field(..., min_length=1, max_length=80)
    dates: str = Field(default="Always", min_length=1, max_length=120)
    live: bool = True


class AdminOfferUpdateRequest(BaseModel):
    name: str | None = Field(default=None, min_length=1, max_length=120)
    sub: str | None = Field(default=None, max_length=240)
    who: str | None = Field(default=None, min_length=1, max_length=160)
    live: bool | None = None
    value: str | None = Field(default=None, min_length=1, max_length=80)
    dates: str | None = Field(default=None, min_length=1, max_length=120)


class AdminOffersSummaryOut(BaseModel):
    astrologers_using_offers: int
    total_astrologers: int
    monthly_coupon_discount: float
    monthly_discount_orders: int
    month_label: str


class AdminHoroscopeEntry(BaseModel):
    sign: str
    done: bool = True
    text: str = ""
    colour: str = ""
    number: str = ""
    time: str = ""
    scores: dict[str, int] = Field(default_factory=lambda: {"Love": 4, "Career": 4, "Health": 4, "Finance": 4})


class AdminNoticeCreateRequest(BaseModel):
    subject: str = Field(..., min_length=1, max_length=200)
    message: str = Field(..., min_length=1, max_length=4000)
    type: Literal["Action required", "Terms update", "Warning"] = "Action required"
    sentTo: str = "All astrologers"
    total: int = 0
    dueDate: str | None = None
    acknowledge: bool = True
    target: str | None = None
    targetAstrologerId: str | None = None


class AdminNoticeRemindRequest(BaseModel):
    astrologer_id: str | None = None


class AdminPushCreateRequest(BaseModel):
    title: str = Field(..., min_length=1, max_length=160)
    message: str = Field(..., min_length=1, max_length=1000)
    opens: str = "Home"
    audience: str = "All users"
    when: str = "Now"
    status: Literal["Scheduled", "Sent", "Cancelled"] = "Scheduled"


class AdminPushUpdateRequest(BaseModel):
    status: Literal["Scheduled", "Sent", "Cancelled"] | None = None
    title: str | None = None
    message: str | None = None
    opens: str | None = None
    audience: str | None = None
    when: str | None = None


class AdminUserDetailOut(BaseModel):
    user: dict[str, Any]
    wallet_balance: float = 0.0
    sessions_count: int = 0
    premium_plan: str | None = None
    consultations: list[AdminSessionOut] = Field(default_factory=list)
    pooja_bookings: list[dict[str, Any]] = Field(default_factory=list)
