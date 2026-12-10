from uuid import UUID

from fastapi import APIRouter, Depends, Query
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.pagination import PaginatedResponse, PaginationParams
from app.core.security import get_current_active_user
from app.db.session import get_db
from app.modules.astrologers import service
from app.modules.astrologers.schemas import (
    FollowStatusOut,
    JoinQueueRequest,
    QueueStatusOut,
    UserAstrologerDetailOut,
    UserAstrologerListOut,
)
from app.modules.auth.models import User
from app.modules.reviews import service as review_service
from app.modules.reviews.schemas import ReviewOut

router = APIRouter(prefix="/astrologers", tags=["Astrologers"])


@router.get("", response_model=PaginatedResponse[UserAstrologerListOut])
async def list_astrologers(
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
    search: str | None = Query(default=None),
    language: str | None = Query(default=None),
    speciality: str | None = Query(default=None),
    min_experience: int | None = Query(default=None, ge=0),
    max_price: float | None = Query(default=None, gt=0),
    online_only: bool = Query(default=False),
    _: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db),
):
    return await service.list_public_astrologers(
        db=db,
        pagination=PaginationParams(page=page, page_size=page_size),
        search=search,
        language=language,
        speciality=speciality,
        min_experience=min_experience,
        max_price=max_price,
        online_only=online_only,
    )


@router.get("/{astrologer_id}", response_model=UserAstrologerDetailOut)
async def get_astrologer_profile(
    astrologer_id: UUID,
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db),
):
    return await service.get_public_astrologer(db, astrologer_id, user_id=current_user.id)


@router.post("/{astrologer_id}/follow", response_model=FollowStatusOut)
async def follow_astrologer(
    astrologer_id: UUID,
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db),
):
    return await service.follow_astrologer(db, current_user.id, astrologer_id)


@router.delete("/{astrologer_id}/follow", response_model=FollowStatusOut)
async def unfollow_astrologer(
    astrologer_id: UUID,
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db),
):
    return await service.unfollow_astrologer(db, current_user.id, astrologer_id)


@router.post("/{astrologer_id}/queue", response_model=QueueStatusOut, status_code=201)
async def join_astrologer_queue(
    astrologer_id: UUID,
    payload: JoinQueueRequest,
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db),
):
    return await service.join_queue(db, current_user.id, astrologer_id, payload.mode)


@router.get("/{astrologer_id}/queue", response_model=QueueStatusOut)
async def get_astrologer_queue_status(
    astrologer_id: UUID,
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db),
):
    return await service.get_queue_status(db, current_user.id, astrologer_id)


@router.delete("/{astrologer_id}/queue", response_model=QueueStatusOut)
async def leave_astrologer_queue(
    astrologer_id: UUID,
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db),
):
    return await service.leave_queue(db, current_user.id, astrologer_id)


@router.get("/{astrologer_id}/reviews", response_model=PaginatedResponse[ReviewOut])
async def list_astrologer_reviews(
    astrologer_id: UUID,
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
    _: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db),
):
    return await review_service.list_astrologer_reviews(
        db=db,
        astrologer_id=astrologer_id,
        pagination=PaginationParams(page=page, page_size=page_size),
    )
