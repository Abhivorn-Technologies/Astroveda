import uuid

import pytest
from pydantic import ValidationError

from app.modules.wallet.schemas import (
    RechargeConfirmRequest,
    RechargeOrderRequest,
    WalletSummaryOut,
)


def test_wallet_summary_out_schema():
    out = WalletSummaryOut(
        wallet_id=uuid.uuid4(),
        balance=250.0,
        min_recharge=50.0,
        max_recharge=50000.0,
        preset_amounts=[100.0, 200.0, 500.0, 1000.0, 2000.0],
    )
    assert out.currency == "INR"
    assert out.balance == 250.0


def test_recharge_order_request_valid_and_invalid():
    req = RechargeOrderRequest(amount=500.0, payment_method="upi")
    assert req.amount == 500.0
    assert req.payment_method == "upi"

    with pytest.raises(ValidationError):
        RechargeOrderRequest(amount=-10.0, payment_method="upi")
    with pytest.raises(ValidationError):
        RechargeOrderRequest(amount=100.0, payment_method="crypto")


def test_recharge_confirm_request_strips_order_id():
    req = RechargeConfirmRequest(gateway_order_id="  order_1234  ", status="success")
    assert req.gateway_order_id == "order_1234"
    with pytest.raises(ValidationError):
        RechargeConfirmRequest(gateway_order_id="   ", status="success")
