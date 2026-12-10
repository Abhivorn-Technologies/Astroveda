import hashlib
import hmac
import logging
import secrets
from decimal import Decimal

import httpx

from app.core.config import settings
from app.core.exceptions import AppException

logger = logging.getLogger(__name__)

RAZORPAY_ORDERS_URL = "https://api.razorpay.com/v1/orders"


async def create_payment_order(
    amount_inr: Decimal | float,
    receipt: str,
    notes: dict[str, str] | None = None,
) -> tuple[str, str | None]:
    """Create a Razorpay order (or mock order in dev) and return (order_id, razorpay_key_id)."""
    if settings.PAYMENT_PROVIDER == "mock":
        return f"order_mock_{secrets.token_hex(8)}", None

    if not settings.RAZORPAY_KEY_ID or not settings.RAZORPAY_KEY_SECRET:
        raise AppException(
            code="PAYMENT_NOT_CONFIGURED",
            message="Razorpay credentials are not configured",
            status_code=500,
        )

    amount_paise = int((Decimal(str(amount_inr)) * 100).quantize(Decimal(1)))
    payload = {
        "amount": amount_paise,
        "currency": "INR",
        "receipt": receipt[:40],
        "notes": notes or {},
    }
    try:
        async with httpx.AsyncClient(timeout=10.0) as client:
            resp = await client.post(
                RAZORPAY_ORDERS_URL,
                json=payload,
                auth=(settings.RAZORPAY_KEY_ID, settings.RAZORPAY_KEY_SECRET),
            )
            resp.raise_for_status()
            data = resp.json()
            return str(data["id"]), settings.RAZORPAY_KEY_ID
    except (httpx.HTTPError, KeyError) as exc:
        logger.error("Razorpay order creation failed: %s", exc)
        raise AppException(
            code="PAYMENT_GATEWAY_ERROR",
            message="Unable to initiate payment right now. Please try again.",
            status_code=502,
        ) from exc


def verify_checkout_signature(order_id: str, payment_id: str | None, signature: str | None) -> None:
    """Verify Razorpay checkout HMAC-SHA256 signature when PAYMENT_PROVIDER='razorpay'."""
    if settings.PAYMENT_PROVIDER == "mock":
        return

    if not settings.RAZORPAY_KEY_SECRET:
        raise AppException(
            code="PAYMENT_NOT_CONFIGURED",
            message="Razorpay secret is not configured",
            status_code=500,
        )
    if not payment_id or not signature:
        raise AppException(
            code="INVALID_PAYMENT_SIGNATURE",
            message="Missing payment ID or signature",
            status_code=400,
        )

    msg = f"{order_id}|{payment_id}".encode()
    expected = hmac.new(
        settings.RAZORPAY_KEY_SECRET.encode("utf-8"),
        msg,
        hashlib.sha256,
    ).hexdigest()
    if not hmac.compare_digest(expected, signature):
        raise AppException(
            code="INVALID_PAYMENT_SIGNATURE",
            message="Payment signature verification failed",
            status_code=400,
        )


def verify_webhook_signature(raw_body: bytes, signature: str | None) -> None:
    """Verify Razorpay X-Razorpay-Signature webhook header."""
    if not settings.RAZORPAY_WEBHOOK_SECRET:
        raise AppException(
            code="WEBHOOK_NOT_CONFIGURED",
            message="Razorpay webhook secret is not configured",
            status_code=500,
        )
    if not signature:
        raise AppException(code="INVALID_SIGNATURE", message="Missing webhook signature", status_code=401)

    expected = hmac.new(
        settings.RAZORPAY_WEBHOOK_SECRET.encode("utf-8"),
        raw_body,
        hashlib.sha256,
    ).hexdigest()
    if not hmac.compare_digest(expected, signature):
        raise AppException(code="INVALID_SIGNATURE", message="Invalid webhook signature", status_code=401)
