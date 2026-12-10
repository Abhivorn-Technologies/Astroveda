from uuid import UUID

from fastapi import APIRouter, Depends
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.security import get_current_active_user
from app.db.session import get_db
from app.modules.auth.models import User
from app.modules.reviews import service
from app.modules.reviews.schemas import CreateReviewRequest, ReviewOut, UpdateReviewRequest

router = APIRouter(prefix="/reviews", tags=["Reviews"])


@router.post("", response_model=ReviewOut, status_code=201)
async def create_review(
    payload: CreateReviewRequest,
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db),
):
    return await service.create_review(db, current_user, payload)


@router.patch("/{review_id}", response_model=ReviewOut)
async def update_review(
    review_id: UUID,
    payload: UpdateReviewRequest,
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db),
):
    return await service.update_review(db, current_user, review_id, payload)
