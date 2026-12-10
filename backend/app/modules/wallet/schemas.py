from datetime import datetime
from typing import Literal
from uuid import UUID

from pydantic import BaseModel, Field, field_validator


class WalletSummaryOut(BaseModel):
    wallet_id: UUID
    balance: float
    currency: str = "INR"
    min_recharge: float
    max_recharge: float
    preset_amounts: list[float]


class RechargeOrderRequest(BaseModel):
    amount: float = Field(..., gt=0, examples=[500.0])
    payment_method: Literal["upi", "card", "netbanking"] = Field("upi", examples=["upi"])


class RechargeOrderOut(BaseModel):
    transaction_id: UUID
    gateway_order_id: str
    razorpay_key_id: str | None = None
    amount: float
    currency: str = "INR"
    payment_method: str
    status: str


class RechargeConfirmRequest(BaseModel):
    gateway_order_id: str = Field(..., min_length=1, examples=["order_a1b2c3d4"])
    gateway_payment_id: str | None = Field(default=None, examples=["pay_xyz123"])
    signature: str | None = Field(default=None, examples=["hmac_signature"])
    status: Literal["success", "failed"] = Field("success", examples=["success"])

    @field_validator("gateway_order_id")
    @classmethod
    def clean_order_id(cls, v: str) -> str:
        cleaned = v.strip()
        if not cleaned:
            raise ValueError("gateway_order_id cannot be blank")
        return cleaned


class WalletTransactionOut(BaseModel):
    id: UUID
    txn_type: str
    direction: str
    amount: float
    balance_after: float
    status: str
    gateway_order_id: str | None = None
    gateway_payment_id: str | None = None
    description: str | None = None
    created_at: datetime

    model_config = {"from_attributes": True}
