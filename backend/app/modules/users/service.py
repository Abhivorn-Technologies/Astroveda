from datetime import UTC, datetime

from sqlalchemy import delete
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.exceptions import AppException
from app.modules.auth.models import OtpChallenge, PhoneEntitlement, User
from app.modules.auth.service import _hmac_hash
from app.modules.users.schemas import (
    LanguageUpdateRequest,
    OnboardingRequest,
    UserProfileUpdateRequest,
)


async def complete_onboarding(db: AsyncSession, user: User, payload: OnboardingRequest) -> User:
    """Save 5-step onboarding details and mark user onboarded (FR-07 to FR-12)."""
    user.full_name = payload.full_name
    user.gender = payload.gender
    user.birth_date = payload.birth_date
    user.birth_time = payload.birth_time
    user.birth_time_unknown = payload.birth_time_unknown
    user.birth_place = payload.birth_place
    user.birth_latitude = payload.birth_latitude
    user.birth_longitude = payload.birth_longitude
    user.birth_timezone = payload.birth_timezone
    user.is_onboarded = True

    await db.commit()
    await db.refresh(user)
    return user


async def update_profile(db: AsyncSession, user: User, payload: UserProfileUpdateRequest) -> User:
    """Partially update editable profile fields (FR-11, FR-99)."""
    updates = payload.model_dump(exclude_unset=True)

    next_unknown = updates.get("birth_time_unknown", user.birth_time_unknown)
    next_time = updates.get("birth_time", user.birth_time)
    if next_unknown:
        updates["birth_time"] = None
    elif "birth_time_unknown" in updates and next_time is None:
        raise AppException(
            code="BIRTH_TIME_REQUIRED",
            message="birth_time is required unless birth_time_unknown is true",
            status_code=422,
        )

    for field, value in updates.items():
        setattr(user, field, value)

    await db.commit()
    await db.refresh(user)
    return user


async def update_language(db: AsyncSession, user: User, payload: LanguageUpdateRequest) -> User:
    """Update app language preference (FR-95 to FR-97)."""
    user.language = payload.language
    await db.commit()
    await db.refresh(user)
    return user


async def delete_account(db: AsyncSession, user: User, confirm: bool) -> None:
    """Permanently delete user account while preserving free-chat phone entitlement (FR-19, FR-102)."""
    if not confirm:
        raise AppException(
            code="CONFIRMATION_REQUIRED",
            message="Please confirm that you want to permanently delete your account",
            status_code=400,
        )

    if user.free_chat_used:
        phone_hash = _hmac_hash(user.phone)
        entitlement = await db.get(PhoneEntitlement, phone_hash)
        if entitlement is None:
            db.add(PhoneEntitlement(phone_hash=phone_hash, free_chat_used_at=datetime.now(UTC)))
        elif entitlement.free_chat_used_at is None:
            entitlement.free_chat_used_at = datetime.now(UTC)

    await db.execute(delete(OtpChallenge).where(OtpChallenge.phone == user.phone))
    await db.delete(user)
    await db.commit()
