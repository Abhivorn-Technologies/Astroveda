import hashlib
import hmac
import secrets
import uuid
from datetime import UTC, datetime, timedelta

from sqlalchemy import select, update
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import settings
from app.core.exceptions import AppException
from app.core.redis import safe_redis_incr_with_ttl
from app.core.security import create_user_access_token
from app.integrations.sms import get_otp_provider
from app.modules.auth.models import OtpChallenge, PhoneEntitlement, RefreshToken, User

OTP_TTL_SECONDS = 300          # 5 minutes (FR-02)
RESEND_COOLDOWN_SECONDS = 30   # 30 seconds (FR-02)
MAX_OTP_ATTEMPTS = 3           # 3 wrong attempts (FR-03)
LOCKOUT_MINUTES = 15           # 15-minute lock (FR-03)
HOURLY_PHONE_OTP_LIMIT = 5
HOURLY_IP_OTP_LIMIT = 20


def _hmac_hash(value: str) -> str:
    return hmac.new(
        settings.effective_otp_hash_secret.encode("utf-8"),
        value.encode("utf-8"),
        hashlib.sha256,
    ).hexdigest()


async def _enforce_send_rate_limits(phone: str, client_ip: str | None) -> None:
    phone_count = await safe_redis_incr_with_ttl(f"otp:rl:phone:{phone}", 3600)
    if phone_count is not None and phone_count > HOURLY_PHONE_OTP_LIMIT:
        raise AppException(
            code="OTP_RATE_LIMITED",
            message="Too many OTP requests for this number. Please try again later.",
            status_code=429,
        )
    if client_ip:
        ip_count = await safe_redis_incr_with_ttl(f"otp:rl:ip:{client_ip}", 3600)
        if ip_count is not None and ip_count > HOURLY_IP_OTP_LIMIT:
            raise AppException(
                code="OTP_IP_RATE_LIMITED",
                message="Too many OTP requests from this network. Please try again later.",
                status_code=429,
            )


async def send_otp(
    db: AsyncSession,
    phone: str,
    accepted_terms: bool,
    client_ip: str | None = None,
) -> dict:
    if not accepted_terms:
        raise AppException(
            code="TERMS_NOT_ACCEPTED",
            message="Please accept the Terms of Service and Privacy Policy",
            status_code=400,
        )

    existing_user = (await db.execute(select(User).where(User.phone == phone))).scalar_one_or_none()
    if existing_user and existing_user.is_blocked:
        raise AppException(
            code="USER_BLOCKED",
            message="Your account is blocked. Please contact support.",
            status_code=403,
        )

    now = datetime.now(UTC)
    challenge = (
        await db.execute(select(OtpChallenge).where(OtpChallenge.phone == phone))
    ).scalar_one_or_none()

    if challenge and challenge.locked_until and challenge.locked_until > now:
        remaining = int((challenge.locked_until - now).total_seconds())
        raise AppException(
            code="OTP_LOCKED",
            message=f"Too many wrong attempts. Try again in {remaining} seconds.",
            status_code=429,
            details={"retry_after_seconds": remaining},
        )

    if challenge and challenge.resend_available_at > now:
        wait_seconds = int((challenge.resend_available_at - now).total_seconds())
        raise AppException(
            code="OTP_COOLDOWN",
            message=f"Please wait {wait_seconds} seconds before resending OTP.",
            status_code=429,
            details={"retry_after_seconds": wait_seconds},
        )

    await _enforce_send_rate_limits(phone, client_ip)

    provider = get_otp_provider()
    otp = provider.generate_otp()
    otp_hash = _hmac_hash(f"{phone}:{otp}")
    expires_at = now + timedelta(seconds=OTP_TTL_SECONDS)
    resend_available_at = now + timedelta(seconds=RESEND_COOLDOWN_SECONDS)

    if challenge is None:
        challenge = OtpChallenge(
            phone=phone,
            otp_hash=otp_hash,
            expires_at=expires_at,
            resend_available_at=resend_available_at,
            attempts=0,
            locked_until=None,
        )
        db.add(challenge)
    else:
        challenge.otp_hash = otp_hash
        challenge.expires_at = expires_at
        challenge.resend_available_at = resend_available_at
        challenge.attempts = 0
        challenge.locked_until = None

    await provider.send_otp(phone, otp)
    await db.commit()

    expose_dev_otp = settings.DEBUG and settings.APP_ENV.lower() != "production"
    return {
        "message": "OTP sent successfully",
        "resend_after_seconds": RESEND_COOLDOWN_SECONDS,
        "expires_in_seconds": OTP_TTL_SECONDS,
        "dev_otp": otp if expose_dev_otp else None,
    }


async def verify_otp(
    db: AsyncSession,
    phone: str,
    otp: str,
    client_ip: str | None = None,
    user_agent: str | None = None,
) -> dict:
    now = datetime.now(UTC)
    challenge = (
        await db.execute(select(OtpChallenge).where(OtpChallenge.phone == phone))
    ).scalar_one_or_none()

    matches_env_static = (
        settings.APP_ENV.lower() != "production"
        and settings.OTP_STATIC_CODE is not None
        and hmac.compare_digest(otp, settings.OTP_STATIC_CODE)
    )

    if challenge and challenge.locked_until and challenge.locked_until > now:
        remaining = int((challenge.locked_until - now).total_seconds())
        raise AppException(
            code="OTP_LOCKED",
            message=f"Number is locked. Try again in {remaining} seconds.",
            status_code=429,
            details={"retry_after_seconds": remaining},
        )

    if not matches_env_static:
        if not challenge:
            raise AppException(code="OTP_NOT_FOUND", message="Please request an OTP first", status_code=400)

        if challenge.expires_at <= now:
            raise AppException(code="OTP_EXPIRED", message="OTP has expired. Please resend.", status_code=400)

        expected_hash = _hmac_hash(f"{phone}:{otp}")
        if not hmac.compare_digest(challenge.otp_hash, expected_hash):
            challenge.attempts += 1
            attempts_left = max(0, MAX_OTP_ATTEMPTS - challenge.attempts)
            if attempts_left == 0:
                challenge.locked_until = now + timedelta(minutes=LOCKOUT_MINUTES)
            await db.commit()
            raise AppException(
                code="INVALID_OTP",
                message="Incorrect OTP",
                status_code=400,
                details={"attempts_left": attempts_left},
            )

    if challenge:
        await db.delete(challenge)

    user = (await db.execute(select(User).where(User.phone == phone))).scalar_one_or_none()
    is_new_user = user is None
    if user is None:
        entitlement = await db.get(PhoneEntitlement, _hmac_hash(phone))
        user = User(
            phone=phone,
            free_chat_used=bool(entitlement and entitlement.free_chat_used_at is not None),
            terms_accepted_at=now,
            terms_version=settings.TERMS_VERSION,
        )
        db.add(user)
        await db.flush()
    else:
        if user.is_blocked:
            raise AppException(
                code="USER_BLOCKED",
                message="Your account is blocked. Please contact support.",
                status_code=403,
            )
        if user.terms_accepted_at is None:
            user.terms_accepted_at = now
            user.terms_version = settings.TERMS_VERSION

    raw_refresh = secrets.token_urlsafe(48)
    db.add(
        RefreshToken(
            user_id=user.id,
            family_id=uuid.uuid4(),
            token_hash=_hmac_hash(raw_refresh),
            expires_at=now + timedelta(days=settings.JWT_REFRESH_TOKEN_EXPIRE_DAYS),
            last_used_at=now,
            client_ip=client_ip,
            user_agent=user_agent[:255] if user_agent else None,
        )
    )
    await db.commit()
    await db.refresh(user)

    return {
        "access_token": create_user_access_token(str(user.id)),
        "refresh_token": raw_refresh,
        "token_type": "bearer",
        "is_new_user": is_new_user,
        "user": user,
    }


async def refresh_access_token(
    db: AsyncSession,
    raw_refresh: str,
    client_ip: str | None = None,
    user_agent: str | None = None,
) -> dict:
    now = datetime.now(UTC)
    token_row = (
        await db.execute(
            select(RefreshToken).where(RefreshToken.token_hash == _hmac_hash(raw_refresh))
        )
    ).scalar_one_or_none()

    if not token_row:
        raise AppException(
            code="INVALID_REFRESH_TOKEN",
            message="Session expired. Please log in again.",
            status_code=401,
        )

    # Reuse detection: if a rotated/revoked token is replayed, revoke the entire token family.
    if token_row.revoked:
        await db.execute(
            update(RefreshToken)
            .where(RefreshToken.family_id == token_row.family_id)
            .values(revoked=True)
        )
        await db.commit()
        raise AppException(
            code="INVALID_REFRESH_TOKEN",
            message="Session expired. Please log in again.",
            status_code=401,
        )

    if token_row.expires_at <= now:
        raise AppException(
            code="INVALID_REFRESH_TOKEN",
            message="Session expired. Please log in again.",
            status_code=401,
        )

    user = await db.get(User, token_row.user_id)
    if not user or user.is_blocked:
        raise AppException(
            code="USER_BLOCKED",
            message="Your account is blocked. Please contact support.",
            status_code=403,
        )

    # Rotate refresh token with sliding 30-day inactivity expiry (FR-05)
    new_raw_refresh = secrets.token_urlsafe(48)
    new_token = RefreshToken(
        id=uuid.uuid4(),
        user_id=user.id,
        family_id=token_row.family_id,
        token_hash=_hmac_hash(new_raw_refresh),
        expires_at=now + timedelta(days=settings.JWT_REFRESH_TOKEN_EXPIRE_DAYS),
        last_used_at=now,
        client_ip=client_ip,
        user_agent=user_agent[:255] if user_agent else None,
    )
    db.add(new_token)
    token_row.revoked = True
    token_row.replaced_by_token_id = new_token.id
    token_row.last_used_at = now
    await db.commit()

    return {
        "access_token": create_user_access_token(str(user.id)),
        "refresh_token": new_raw_refresh,
        "token_type": "bearer",
        "is_new_user": False,
        "user": user,
    }


async def logout(db: AsyncSession, raw_refresh: str) -> None:
    token_row = (
        await db.execute(
            select(RefreshToken).where(RefreshToken.token_hash == _hmac_hash(raw_refresh))
        )
    ).scalar_one_or_none()
    if token_row:
        token_row.revoked = True
        await db.commit()


async def logout_all(db: AsyncSession, user_id: uuid.UUID) -> None:
    await db.execute(
        update(RefreshToken)
        .where(RefreshToken.user_id == user_id, RefreshToken.revoked.is_(False))
        .values(revoked=True)
    )
    await db.commit()
