from typing import Literal
from uuid import UUID

from fastapi import APIRouter, Depends, Query
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.pagination import PaginatedResponse, PaginationParams
from app.core.security import get_current_active_user
from app.db.session import get_db
from app.modules.auth.models import User
from app.modules.videos import service
from app.modules.videos.schemas import (
    ConfirmSubscriptionRequest,
    ReferralValidationOut,
    SubscribeRequest,
    SubscriptionPlanOut,
    UserSubscriptionOut,
    VideoDetailOut,
    VideoListOut,
)

router = APIRouter(prefix="/videos", tags=["Videos & Subscriptions"])


@router.get("", response_model=PaginatedResponse[VideoListOut])
async def list_videos(
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
    category: str | None = Query(default=None),
    is_premium: bool | None = Query(default=None),
    featured: bool | None = Query(default=None),
    search: str | None = Query(default=None),
    language: Literal["en", "te"] | None = Query(default=None),
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db),
):
    lang = language or current_user.language
    return await service.list_videos(
        db=db,
        user_id=current_user.id,
        lang=lang,
        pagination=PaginationParams(page=page, page_size=page_size),
        category=category,
        is_premium=is_premium,
        featured=featured,
        search=search,
    )


@router.get("/plans", response_model=list[SubscriptionPlanOut])
async def list_subscription_plans(
    _: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db),
):
    return await service.list_active_plans(db)


@router.get("/referral/validate", response_model=ReferralValidationOut)
async def validate_referral(
    code: str = Query(..., min_length=2, max_length=24),
    _: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db),
):
    return await service.validate_referral_code(db, code)


@router.get("/subscription/me", response_model=UserSubscriptionOut | None)
async def get_my_subscription(
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db),
):
    return await service.get_my_subscription(db, current_user.id)


@router.post("/subscription/subscribe", response_model=UserSubscriptionOut, status_code=201)
async def subscribe(
    payload: SubscribeRequest,
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db),
):
    return await service.subscribe_to_plan(db, current_user.id, payload)


@router.post("/subscription/confirm", response_model=UserSubscriptionOut)
async def confirm_subscription(
    payload: ConfirmSubscriptionRequest,
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db),
):
    return await service.confirm_subscription(
        db,
        current_user.id,
        payload.subscription_id,
        payload.status,
        gateway_payment_id=payload.gateway_payment_id,
        signature=payload.signature,
    )


@router.post("/subscription/cancel", response_model=UserSubscriptionOut)
async def cancel_subscription(
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db),
):
    return await service.cancel_subscription(db, current_user.id)


@router.get("/{video_id}", response_model=VideoDetailOut)
async def get_video(
    video_id: UUID,
    language: Literal["en", "te"] | None = Query(default=None),
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db),
):
    lang = language or current_user.language
    return await service.get_video_detail(db, current_user.id, video_id, lang)
