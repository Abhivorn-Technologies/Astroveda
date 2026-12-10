from datetime import datetime
from uuid import UUID

from pydantic import BaseModel


class StoreProductOut(BaseModel):
    """User-facing store product (FR-71, FR-72, FR-78)."""

    id: UUID
    sku: str
    name: str
    category: str
    description: str | None = None
    benefits: list[str]
    images: list[str]
    variants: list[str]
    mrp: float
    selling_price: float
    discount_percent: int
    stock: int
    in_stock: bool
    is_bestseller: bool
    taxes_included: bool = True
from pydantic import Field


class AddCartItemRequest(BaseModel):
    product_id: UUID
    variant: str = Field(default="", max_length=80, examples=["8mm"])
    quantity: int = Field(default=1, ge=1, le=50, examples=[1])


class UpdateCartItemRequest(BaseModel):
    quantity: int = Field(..., ge=1, le=50, examples=[2])


class CartItemOut(BaseModel):
    id: UUID
    product_id: UUID
    product_name: str
    product_image: str | None = None
    variant: str
    quantity: int
    unit_price: float
    line_total: float
    in_stock: bool


class CartOut(BaseModel):
    items: list[CartItemOut]
    subtotal: float
    coupon_code: str | None = None
    discount_amount: float = 0.0
    total_amount: float


class ValidateCouponRequest(BaseModel):
    code: str = Field(..., min_length=1, max_length=40, examples=["ASTRO10"])
    subtotal: float | None = Field(default=None, ge=0)


class CouponValidationOut(BaseModel):
    code: str
    discount_type: str
    discount_value: float
    discount_amount: float
    final_amount: float
from typing import Literal

from pydantic import field_validator

from app.modules.auth.schemas import normalize_indian_phone


class AddressCreateRequest(BaseModel):
    name: str = Field(..., min_length=1, max_length=120, examples=["Aarav Sharma"])
    mobile: str = Field(..., examples=["9876543210"])
    pin_code: str = Field(..., pattern=r"^\d{6}$", examples=["500081"])
    city: str = Field(..., min_length=1, max_length=80, examples=["Hyderabad"])
    state: str = Field(..., min_length=1, max_length=80, examples=["Telangana"])
    address: str = Field(..., min_length=5, max_length=500, examples=["Flat 402, Madhapur"])
    address_type: Literal["home", "work", "other"] = Field("home", examples=["home"])
    is_default: bool = False

    @field_validator("mobile")
    @classmethod
    def validate_mobile(cls, v: str) -> str:
        return normalize_indian_phone(v)


class AddressOut(BaseModel):
    id: UUID
    name: str
    mobile: str
    pin_code: str
    city: str
    state: str
    address: str
    address_type: str
    is_default: bool

    model_config = {"from_attributes": True}


class BuyNowItemInput(BaseModel):
    product_id: UUID
    variant: str = Field(default="", max_length=80)
    quantity: int = Field(default=1, ge=1, le=50)


class CheckoutRequest(BaseModel):
    address_id: UUID | None = None
    shipping_address: AddressCreateRequest | None = None
    save_address: bool = False
    buy_now_item: BuyNowItemInput | None = None
    coupon_code: str | None = None
    payment_method: Literal["wallet", "upi", "card", "netbanking"] = Field("wallet", examples=["wallet"])


class OrderConfirmPaymentRequest(BaseModel):
    order_id: UUID
    gateway_payment_id: str | None = None
    signature: str | None = None
    status: Literal["paid", "failed"] = "paid"


class OrderItemOut(BaseModel):
    id: UUID
    product_id: UUID | None = None
    product_name: str
    variant: str | None = None
    quantity: int
    unit_price: float
    line_total: float

    model_config = {"from_attributes": True}


class StoreOrderOut(BaseModel):
    id: UUID
    order_number: str
    shipping_address: dict
    subtotal: float
    discount_amount: float
    total_amount: float
    coupon_code: str | None = None
    payment_method: str
    payment_status: str
    gateway_order_id: str | None = None
    razorpay_key_id: str | None = None
    status: str
    courier_name: str | None = None
    tracking_number: str | None = None
    delivery_rating: int | None = None
    delivery_feedback: str | None = None
    items: list[OrderItemOut] = []
    created_at: datetime

    model_config = {"from_attributes": True}


class RateOrderRequest(BaseModel):
    rating: int = Field(..., ge=1, le=5, examples=[5])
    feedback: str | None = Field(default=None, max_length=500, examples=["Fast delivery, well packed!"])


class ReturnOrderRequest(BaseModel):
    reason: str = Field(..., min_length=3, max_length=500, examples=["Damaged bead"])


class OrderInvoiceOut(BaseModel):
    order_number: str
    order_date: datetime
    status: str
    shipping_address: dict
    items: list[OrderItemOut]
    subtotal: float
    discount_amount: float
    total_amount: float
    payment_method: str
    payment_status: str
    taxes_included: bool = True
