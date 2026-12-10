from fastapi import APIRouter, Depends, Query
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.pagination import PaginatedResponse, PaginationParams
from app.core.security import get_current_active_user
from app.db.session import get_db
from app.modules.astrologers import service as astrologer_service
from app.modules.astrologers.schemas import UserAstrologerListOut
from app.modules.auth.models import User
from app.modules.users import service
from app.modules.users.schemas import (
    DeleteAccountRequest,
    LanguageUpdateRequest,
    OnboardingRequest,
    UserProfileOut,
    UserProfileUpdateRequest,
)

router = APIRouter(prefix="/users", tags=["Users"])


@router.put("/onboarding", response_model=UserProfileOut)
async def submit_onboarding(
    payload: OnboardingRequest,
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db),
):
    return await service.complete_onboarding(db, current_user, payload)


@router.get("/me", response_model=UserProfileOut)
async def get_my_profile(current_user: User = Depends(get_current_active_user)):
    return current_user


@router.patch("/me", response_model=UserProfileOut)
async def update_my_profile(
    payload: UserProfileUpdateRequest,
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db),
):
    return await service.update_profile(db, current_user, payload)


@router.patch("/me/language", response_model=UserProfileOut)
async def update_my_language(
    payload: LanguageUpdateRequest,
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db),
):
    return await service.update_language(db, current_user, payload)


@router.delete("/me")
async def delete_my_account(
    payload: DeleteAccountRequest,
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db),
) -> dict[str, str]:
    await service.delete_account(db, current_user, payload.confirm)
    return {"message": "Account deleted permanently"}


@router.get("/me/following", response_model=PaginatedResponse[UserAstrologerListOut])
async def get_my_following(
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db),
):
    return await astrologer_service.list_followed_astrologers(
        db, current_user.id, PaginationParams(page=page, page_size=page_size)
    )
