import logging
import secrets
from typing import Protocol

import httpx

from app.core.config import settings
from app.core.exceptions import AppException

logger = logging.getLogger(__name__)


def mask_phone(phone: str) -> str:
    """Mask middle digits for safe logging (e.g. +91******3210)."""
    if len(phone) <= 4:
        return "****"
    return f"{phone[:3]}{'*' * (len(phone) - 7)}{phone[-4:]}"


class OtpProvider(Protocol):
    def generate_otp(self) -> str: ...
    async def send_otp(self, phone: str, otp: str) -> None: ...


class StaticEnvOtpProvider:
    """Dev/staging provider: generates a real 6-digit OTP without external SMS; .env OTP_STATIC_CODE is also accepted on verify."""

    def generate_otp(self) -> str:
        return f"{secrets.randbelow(1_000_000):06d}"

    async def send_otp(self, phone: str, otp: str) -> None:
        if settings.DEBUG:
            logger.info("Dev OTP generated for %s (SMS skipped in static mode)", mask_phone(phone))


class ExotelOtpProvider:
    """Production Indian SMS OTP sender via Exotel (TRAI DLT-compliant)."""

    def generate_otp(self) -> str:
        return f"{secrets.randbelow(1_000_000):06d}"

    async def send_otp(self, phone: str, otp: str) -> None:
        if not settings.EXOTEL_API_KEY or not settings.EXOTEL_API_TOKEN or not settings.EXOTEL_SID:
            raise AppException(
                code="SMS_NOT_CONFIGURED",
                message="Exotel SMS credentials are not configured",
                status_code=500,
            )

        url = f"https://{settings.EXOTEL_SUBDOMAIN}/v1/Accounts/{settings.EXOTEL_SID}/Sms/send.json"
        data: dict[str, str] = {
            "From": settings.EXOTEL_SENDER_ID,
            "To": phone,
            "Body": f"Your Astroveda login OTP is {otp}. Valid for 5 minutes. Do not share it with anyone.",
        }
        if settings.EXOTEL_DLT_ENTITY_ID:
            data["DltEntityId"] = settings.EXOTEL_DLT_ENTITY_ID
        if settings.EXOTEL_DLT_TEMPLATE_ID:
            data["DltTemplateId"] = settings.EXOTEL_DLT_TEMPLATE_ID

        try:
            async with httpx.AsyncClient(timeout=10.0) as client:
                resp = await client.post(
                    url,
                    data=data,
                    auth=(settings.EXOTEL_API_KEY, settings.EXOTEL_API_TOKEN),
                )
                resp.raise_for_status()
        except httpx.HTTPError as exc:
            logger.error("Exotel OTP send failed for %s: %s", mask_phone(phone), exc)
            raise AppException(
                code="SMS_DELIVERY_FAILED",
                message="Unable to send OTP right now. Please try again.",
                status_code=502,
            ) from exc


class Msg91OtpProvider:
    """Production Indian SMS OTP sender via MSG91 (TRAI DLT-compliant)."""

    BASE_URL = "https://control.msg91.com/api/v5/otp"

    def generate_otp(self) -> str:
        return f"{secrets.randbelow(1_000_000):06d}"

    async def send_otp(self, phone: str, otp: str) -> None:
        if not settings.MSG91_AUTH_KEY or not settings.MSG91_TEMPLATE_ID:
            raise AppException(
                code="SMS_NOT_CONFIGURED",
                message="SMS provider credentials are not configured",
                status_code=500,
            )
        mobile = phone.lstrip("+")
        payload = {
            "template_id": settings.MSG91_TEMPLATE_ID,
            "mobile": mobile,
            "otp": otp,
            "sender": settings.MSG91_SENDER_ID,
        }
        headers = {"authkey": settings.MSG91_AUTH_KEY, "Content-Type": "application/json"}
        try:
            async with httpx.AsyncClient(timeout=10.0) as client:
                resp = await client.post(self.BASE_URL, json=payload, headers=headers)
                resp.raise_for_status()
        except httpx.HTTPError as exc:
            logger.error("MSG91 OTP send failed for %s: %s", mask_phone(phone), exc)
            raise AppException(
                code="SMS_DELIVERY_FAILED",
                message="Unable to send OTP right now. Please try again.",
                status_code=502,
            ) from exc


def get_otp_provider() -> OtpProvider:
    if settings.OTP_PROVIDER == "static":
        return StaticEnvOtpProvider()
    if settings.OTP_PROVIDER == "exotel":
        return ExotelOtpProvider()
    if settings.OTP_PROVIDER == "msg91":
        return Msg91OtpProvider()
    raise AppException(
        code="OTP_PROVIDER_UNSUPPORTED",
        message=f"OTP provider '{settings.OTP_PROVIDER}' is not implemented yet",
        status_code=500,
    )
