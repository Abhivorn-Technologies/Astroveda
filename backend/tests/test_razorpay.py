import hashlib
import hmac

import pytest
from pydantic import ValidationError

from app.core.config import Settings
from app.core.exceptions import AppException
from app.integrations.razorpay import verify_checkout_signature, verify_webhook_signature


def test_mock_payment_provider_forbidden_in_production():
    with pytest.raises(ValidationError, match="PAYMENT_PROVIDER='mock' is forbidden"):
        Settings(
            APP_ENV="production",
            OTP_PROVIDER="exotel",
            OTP_STATIC_CODE=None,
            PAYMENT_PROVIDER="mock",
        )


def test_checkout_signature_verification(monkeypatch):
    monkeypatch.setattr("app.integrations.razorpay.settings.PAYMENT_PROVIDER", "razorpay")
    monkeypatch.setattr("app.integrations.razorpay.settings.RAZORPAY_KEY_SECRET", "rzp_secret_123")

    sig = hmac.new(b"rzp_secret_123", b"order_1|pay_1", hashlib.sha256).hexdigest()
    verify_checkout_signature("order_1", "pay_1", sig)

    with pytest.raises(AppException) as exc:
        verify_checkout_signature("order_1", "pay_1", "bad_sig")
    assert exc.value.code == "INVALID_PAYMENT_SIGNATURE"


def test_webhook_signature_verification(monkeypatch):
    monkeypatch.setattr("app.integrations.razorpay.settings.RAZORPAY_WEBHOOK_SECRET", "wh_sec_123")
    body = b'{"event":"payment.captured"}'
    sig = hmac.new(b"wh_sec_123", body, hashlib.sha256).hexdigest()

    verify_webhook_signature(body, sig)

    with pytest.raises(AppException) as exc:
        verify_webhook_signature(body, "wrong_sig")
    assert exc.value.code == "INVALID_SIGNATURE"
