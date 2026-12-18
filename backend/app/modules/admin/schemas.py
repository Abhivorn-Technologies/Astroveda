from datetime import date, datetime, time
from typing import Any, Literal
from uuid import UUID

from pydantic import BaseModel, EmailStr, Field, field_validator

from app.modules.auth.schemas import normalize_indian_phone


class AdminLoginRequest(BaseModel):
    email: EmailStr
    password: str


class AdminUserOut(BaseModel):
    id: UUID
    email: str
    full_name: str
    role: str
    is_active: bool

    model_config = {"from_attributes": True}


class AdminTokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    admin: AdminUserOut


class SystemSettingOut(BaseModel):
    key: str
    value: dict[str, Any]
    description: str | None = None

    model_config = {"from_attributes": True}


class SystemSettingUpdate(BaseModel):
    value: dict[str, Any]
    description: str | None = None


class AdminManagedUserOut(BaseModel):
    id: UUID
    phone: str
    full_name: str | None = None
    gender: str | None = None
    birth_date: date | None = None
    birth_time: time | None = None
    birth_time_unknown: bool
    birth_place: str | None = None
    language: str
    is_onboarded: bool
    is_blocked: bool
    free_chat_used: bool
    terms_accepted_at: datetime | None = None
    created_at: datetime

    model_config = {"from_attributes": True}


class AdminBlockUserRequest(BaseModel):
    is_blocked: bool


class AdminUserStatsOut(BaseModel):
    total_users: int
    active_users: int
    onboarded_users: int
    blocked_users: int


class AdminCreateAstrologerRequest(BaseModel):
    name: str = Field(..., min_length=1, max_length=120, examples=["Acharya Raghav"])
    phone: str = Field(..., examples=["9876501234"])
    photo_url: str | None = Field(default=None, max_length=500)
    bio: str | None = Field(default=None, examples=["15+ years in Vedic Astrology & Kundli matching."])
    specialities: list[str] = Field(default_factory=list, examples=[["Vedic", "Career", "Marriage"]])
    languages: list[str] = Field(default_factory=lambda: ["en"], examples=[["en", "te"]])
    experience_years: int = Field(default=0, ge=0, le=80, examples=[12])
    rate_per_minute: float = Field(default=20.0, gt=0, examples=[25.0])
    is_online: bool = Field(default=False, examples=[True])
    is_enrolled_free_chat: bool = Field(default=True, examples=[True])
    referral_code: str | None = Field(default=None, max_length=24, examples=["AV10001"])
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

    @field_validator("name")
    @classmethod
    def clean_name(cls, v: str) -> str:
        cleaned = v.strip()
        if not cleaned:
            raise ValueError("name cannot be blank")
        return cleaned

    @field_validator("phone")
    @classmethod
    def validate_phone(cls, v: str) -> str:
        return normalize_indian_phone(v)


class AdminAstrologerOut(BaseModel):
    id: UUID
    name: str
    phone: str
    referral_code: str | None = None
    photo_url: str | None = None
    bio: str | None = None
    specialities: list[str]
    languages: list[str]
    experience_years: int
    rate_per_minute: float
    rating_avg: float
    review_count: int
    is_online: bool
    is_busy: bool
    is_enrolled_free_chat: bool
    is_active: bool
    email: str | None = None
    gender: str | None = None
    city: str | None = None
    remedy_commission: float | None = None
    pan: str | None = None
    aadhaar_last4: str | None = None
    account_holder: str | None = None
    account_number: str | None = None
    ifsc: str | None = None
    account_type: str | None = None
    bank: str | None = None
    created_at: datetime

    model_config = {"from_attributes": True}


class AdminUpdateAstrologerRequest(BaseModel):
    rate_per_minute: float | None = Field(default=None, gt=0)
    is_online: bool | None = None
    is_enrolled_free_chat: bool | None = None
    is_active: bool | None = None


class AdminCategoryCreateRequest(BaseModel):
    name: str = Field(..., min_length=1, max_length=80, examples=["Career"])
    slug: str = Field(..., min_length=1, max_length=80, pattern=r"^[a-z0-9-]+$", examples=["career"])
    description: str | None = Field(default=None, examples=["Job change, promotion, business growth & timing."])
    topics: list[str] = Field(default_factory=list, examples=[["Job switch", "Promotion", "Business"]])
    duration_seconds: int = Field(..., ge=60, le=3600, examples=[360])
    price: float = Field(..., gt=0, examples=[200.0])
    premium_price: float | None = Field(default=None, gt=0, examples=[190.0])
    disclaimer: str | None = Field(
        default=None,
        examples=[None],
        description="Optional disclaimer (e.g. for Health/Finance per FR-45)",
    )
    display_order: int = Field(default=0, ge=0, examples=[1])
    is_active: bool = True


class AdminCategoryUpdateRequest(BaseModel):
    name: str | None = Field(default=None, min_length=1, max_length=80)
    description: str | None = None
    topics: list[str] | None = None
    duration_seconds: int | None = Field(default=None, ge=60, le=3600)
    price: float | None = Field(default=None, gt=0)
    premium_price: float | None = Field(default=None, gt=0)
    disclaimer: str | None = None
    display_order: int | None = Field(default=None, ge=0)
    is_active: bool | None = None


class AdminCategoryOut(BaseModel):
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
    is_active: bool
    created_at: datetime

    model_config = {"from_attributes": True}


class AdminReviewVisibilityRequest(BaseModel):
    is_hidden: bool


class AdminReviewModerationOut(BaseModel):
    id: UUID
    astrologer_id: UUID
    is_hidden: bool

    model_config = {"from_attributes": True}


class AdminProductVariant(BaseModel):
    size: str = Field(..., min_length=1, max_length=80)
    mrp: float = Field(..., gt=0)
    price: float = Field(..., gt=0)
    stock: int = Field(default=0, ge=0)


class AdminProductCreateRequest(BaseModel):
    sku: str = Field(..., min_length=1, max_length=64, examples=["RUD-5M-001"])
    name: str = Field(..., min_length=1, max_length=160, examples=["5 Mukhi Rudraksha Mala"])
    category: str = Field(..., min_length=1, max_length=60, examples=["Rudraksha"])
    description: str | None = Field(default=None, examples=["Authentic Nepal 5 Mukhi Rudraksha."])
    benefits: list[str] = Field(default_factory=list, examples=[["Peace", "Focus", "Health"]])
    images: list[str] = Field(default_factory=list)
    variants: list[str | AdminProductVariant] = Field(default_factory=list, examples=[["6mm", "8mm"]])
    mrp: float = Field(..., gt=0, examples=[1499.0])
    selling_price: float = Field(..., gt=0, examples=[999.0])
    stock: int = Field(default=0, ge=0, examples=[25])
    is_bestseller: bool = False
    is_active: bool = True


class AdminProductUpdateRequest(BaseModel):
    name: str | None = Field(default=None, min_length=1, max_length=160)
    category: str | None = Field(default=None, min_length=1, max_length=60)
    description: str | None = None
    benefits: list[str] | None = None
    images: list[str] | None = None
    variants: list[str | AdminProductVariant] | None = None
    mrp: float | None = Field(default=None, gt=0)
    selling_price: float | None = Field(default=None, gt=0)
    stock: int | None = Field(default=None, ge=0)
    is_bestseller: bool | None = None
    is_active: bool | None = None


class AdminProductOut(BaseModel):
    id: UUID
    sku: str
    name: str
    category: str
    description: str | None = None
    benefits: list[str]
    images: list[str]
    variants: list[str | AdminProductVariant]
    mrp: float
    selling_price: float
    stock: int
    is_bestseller: bool
    is_active: bool
    created_at: datetime

    model_config = {"from_attributes": True}


class AdminCouponCreateRequest(BaseModel):
    code: str = Field(..., min_length=2, max_length=40, examples=["ASTRO10"])
    discount_type: Literal["percent", "flat"] = Field("percent", examples=["percent"])
    discount_value: float = Field(..., gt=0, examples=[10.0])
    min_order_amount: float = Field(default=0.0, ge=0, examples=[500.0])
    max_discount: float | None = Field(default=None, gt=0, examples=[200.0])
    expires_at: datetime | None = None
    is_active: bool = True
    used_on: Literal["Store", "Pooja", "Both"] = "Store"
    usage_limit: int | None = Field(default=None, ge=1)
    per_user_limit: int | None = Field(default=1, ge=1)
    starts_at: str | None = None


class AdminCouponOut(BaseModel):
    id: UUID
    code: str
    discount_type: str
    discount_value: float
    min_order_amount: float
    max_discount: float | None = None
    expires_at: datetime | None = None
    is_active: bool
    used_count: int = 0
    used_on: str = "Store"
    usage_limit: int | None = None
    per_user_limit: int | None = None
    starts_at: str | None = None
    created_at: datetime

    model_config = {"from_attributes": True}


class AdminOrderStatusUpdateRequest(BaseModel):
    status: Literal[
        "confirmed",
        "preparing",
        "shipped",
        "in_transit",
        "delivered",
        "returned",
        "cancelled",
    ]
    courier_name: str | None = Field(default=None, max_length=80, examples=["Delhivery"])
    tracking_number: str | None = Field(default=None, max_length=100, examples=["DLV88412093IN"])


class AdminVideoCreateRequest(BaseModel):
    title_en: str = Field(..., min_length=1, max_length=200, examples=["Understanding Saturn Transit"])
    title_te: str | None = Field(default=None, max_length=200)
    description_en: str | None = Field(default=None, examples=["Detailed guide on Shani Gochar."])
    description_te: str | None = None
    category: str = Field(..., min_length=1, max_length=60, examples=["Planets"])
    thumbnail_url: str | None = Field(default=None, max_length=500)
    video_url_en: str = Field(..., min_length=1, max_length=500, examples=["https://cdn.astroveda.com/v1.mp4"])
    video_url_te: str | None = Field(default=None, max_length=500)
    qualities: list[str] = Field(default_factory=lambda: ["480p", "720p", "1080p"])
    duration_seconds: int = Field(default=300, ge=1)
    is_premium: bool = False
    is_featured: bool = False
    is_active: bool = True


class AdminVideoOut(BaseModel):
    id: UUID
    title_en: str
    title_te: str | None = None
    category: str
    duration_seconds: int
    is_premium: bool
    is_featured: bool
    is_active: bool
    created_at: datetime

    model_config = {"from_attributes": True}


class AdminPlanCreateRequest(BaseModel):
    name: str = Field(..., min_length=1, max_length=80, examples=["Monthly Premium"])
    billing_cycle: Literal["monthly", "yearly"] = Field("monthly", examples=["monthly"])
    price: float = Field(..., gt=0, examples=[149.0])
    duration_days: int = Field(default=30, ge=1, examples=[30])
    category_discount_percent: float = Field(default=0.0, ge=0, le=100, examples=[5.0])
    referral_commission_percent: float = Field(default=0.0, ge=0, le=100, examples=[10.0])
    features: list[str] = Field(default_factory=lambda: ["All premium videos", "HD streaming"])
    is_active: bool = True


class AdminPlanUpdateRequest(BaseModel):
    name: str | None = Field(default=None, min_length=1, max_length=80)
    price: float | None = Field(default=None, gt=0)
    duration_days: int | None = Field(default=None, ge=1)
    category_discount_percent: float | None = Field(default=None, ge=0, le=100)
    referral_commission_percent: float | None = Field(default=None, ge=0, le=100)
    features: list[str] | None = None
    is_active: bool | None = None


class AdminPlanOut(BaseModel):
    id: UUID
    name: str
    billing_cycle: str
    price: float
    duration_days: int
    category_discount_percent: float
    referral_commission_percent: float
    features: list[str]
    is_active: bool
    created_at: datetime

    model_config = {"from_attributes": True}


class AdminSettleCommissionRequest(BaseModel):
    settlement_reference: str = Field(..., min_length=2, max_length=100, examples=["UTR99887766"])


class AdminReferralCommissionOut(BaseModel):
    id: UUID
    astrologer_id: UUID
    subscription_id: UUID
    user_id: UUID
    plan_price: float
    commission_rate_percent: float
    commission_amount: float
    status: str
    settled_at: datetime | None = None
    settlement_reference: str | None = None
    created_at: datetime

    model_config = {"from_attributes": True}


class AdminPoojaCreateRequest(BaseModel):
    name: str = Field(..., min_length=1, max_length=160, examples=["Navagraha Shanti Pooja"])
    category: str = Field(..., min_length=1, max_length=60, examples=["Puja & Homam"])
    description: str | None = Field(default=None, examples=["Pacifies all nine planetary doshas."])
    benefits: list[str] = Field(default_factory=list, examples=[["Removes obstacles", "Peace"]])
    preparation_checklist: list[str] = Field(
        default_factory=list, examples=[["Take bath before pooja", "Keep flowers ready"]]
    )
    online_price: float = Field(..., gt=0, examples=[1100.0])
    offline_price: float = Field(..., gt=0, examples=[3100.0])
    premium_price: float | None = Field(default=None, gt=0, examples=[999.0])
    duration_minutes: int = Field(default=60, ge=15, examples=[60])
    max_slots_per_time: int = Field(default=3, ge=1, examples=[3])
    available_slots: list[str] = Field(default_factory=lambda: ["07:00", "09:00", "11:00", "17:00"])
    is_active: bool = True


class AdminPoojaOut(BaseModel):
    id: UUID
    name: str
    category: str
    online_price: float
    offline_price: float
    premium_price: float | None = None
    duration_minutes: int
    max_slots_per_time: int
    available_slots: list[str]
    rating_avg: float
    booking_count: int
    is_active: bool
    created_at: datetime

    model_config = {"from_attributes": True}


class AdminPoojaBookingUpdateRequest(BaseModel):
    mode: Literal["online", "offline"] | None = None
    booking_date: date | None = None
    slot_time: str | None = Field(default=None, pattern=r"^\d{2}:\d{2}$")
    assigned_pandit_name: str | None = Field(default=None, max_length=120, examples=["Pandit Venkat Shastri"])
    visit_status: Literal["scheduled", "on_the_way", "started", "completed"] | None = None
    meeting_url: str | None = Field(default=None, max_length=500, examples=["https://meet.astroveda.com/pj-123"])
    status: Literal["confirmed", "completed", "cancelled"] | None = None


class AdminBannerCreateRequest(BaseModel):
    title: str = Field(..., min_length=1, max_length=160, examples=["Diwali Muhurat Consultation"])
    subtitle: str | None = Field(default=None, max_length=255)
    image_url: str = Field(..., min_length=1, max_length=500, examples=["https://cdn.astroveda.com/banner1.png"])
    deep_link: str | None = Field(default=None, max_length=255, examples=["/categories/muhurtas"])
    cta_text: str | None = Field(default=None, max_length=60, examples=["Book Now"])
    display_order: int = Field(default=0, ge=0)
    is_active: bool = True


class AdminBannerUpdateRequest(BaseModel):
    title: str | None = Field(default=None, min_length=1, max_length=160)
    subtitle: str | None = None
    image_url: str | None = None
    deep_link: str | None = None
    cta_text: str | None = None
    display_order: int | None = Field(default=None, ge=0)
    is_active: bool | None = None


class AdminBannerOut(BaseModel):
    id: UUID
    title: str
    subtitle: str | None = None
    image_url: str
    deep_link: str | None = None
    cta_text: str | None = None
    display_order: int
    is_active: bool
    created_at: datetime

    model_config = {"from_attributes": True}


class AdminSendNotificationRequest(BaseModel):
    user_id: UUID
    title: str = Field(..., min_length=1, max_length=160, examples=["Wallet Recharged"])
    body: str = Field(..., min_length=1, max_length=1000, examples=["₹500 has been added to your wallet."])
    category: Literal["session", "payment", "order", "pooja", "general"] = "general"
    reference_type: str | None = Field(default=None, max_length=32, examples=["wallet_transaction"])
    reference_id: UUID | None = None


class AdminSupportContactUpdateRequest(BaseModel):
    support_phone: str = Field(..., min_length=5, max_length=32, examples=["+91 80000 00000"])
    support_email: str = Field(..., min_length=5, max_length=160, examples=["support@astroveda.com"])
    support_hours: str = Field(..., min_length=2, max_length=160, examples=["Mon-Sun, 9:00 AM - 9:00 PM IST"])
    whatsapp_number: str | None = Field(default=None, max_length=32, examples=["+91 80000 00000"])


class AdminFaqCreateRequest(BaseModel):
    question: str = Field(..., min_length=3, max_length=300)
    answer: str = Field(..., min_length=3, max_length=4000)
    category: str = Field(default="general", min_length=2, max_length=60)
    display_order: int = Field(default=0, ge=0)
    is_active: bool = True


class AdminFaqUpdateRequest(BaseModel):
    question: str | None = Field(default=None, min_length=3, max_length=300)
    answer: str | None = Field(default=None, min_length=3, max_length=4000)
    category: str | None = Field(default=None, min_length=2, max_length=60)
    display_order: int | None = Field(default=None, ge=0)
    is_active: bool | None = None


class AdminSupportTicketReplyRequest(BaseModel):
    message: str = Field(..., min_length=1, max_length=4000)
    status: Literal["open", "in_progress", "resolved", "closed"] | None = None


class AdminLegalPageUpsertRequest(BaseModel):
    title: str = Field(..., min_length=2, max_length=160)
    content: str = Field(..., min_length=10)
    version: str = Field(default="1.0", min_length=1, max_length=32)
    is_published: bool = True
