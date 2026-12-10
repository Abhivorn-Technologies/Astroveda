from datetime import date
from uuid import UUID

from fastapi import APIRouter, Depends, Query
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.pagination import PaginatedResponse, PaginationParams
from app.core.security import get_current_active_user
from app.db.session import get_db
from app.modules.auth.models import User
from app.modules.poojas import service
from app.modules.poojas.schemas import (
    CancelPoojaBookingOut,
    ConfirmPoojaBookingRequest,
    CreatePoojaBookingRequest,
    PoojaBookingOut,
    PoojaDetailOut,
    PoojaListOut,
    PoojaSlotOut,
    RatePoojaBookingRequest,
)

router = APIRouter(prefix="/poojas", tags=["Remedies & Poojas"])


@router.get("", response_model=PaginatedResponse[PoojaListOut])
async def list_poojas(
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
    category: str | None = Query(default=None),
    search: str | None = Query(default=None),
    _: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db),
):
    return await service.list_poojas(
        db=db,
        pagination=PaginationParams(page=page, page_size=page_size),
        category=category,
        search=search,
    )


@router.get("/bookings/me", response_model=PaginatedResponse[PoojaBookingOut])
async def list_my_pooja_bookings(
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db),
):
    return await service.list_my_bookings(
        db, current_user.id, PaginationParams(page=page, page_size=page_size)
    )


@router.post("/bookings", response_model=PoojaBookingOut, status_code=201)
async def create_pooja_booking(
    payload: CreatePoojaBookingRequest,
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db),
):
    return await service.create_pooja_booking(db, current_user.id, payload)


@router.post("/bookings/confirm", response_model=PoojaBookingOut)
async def confirm_pooja_booking(
    payload: ConfirmPoojaBookingRequest,
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db),
):
    return await service.confirm_pooja_booking(
        db,
        current_user.id,
        payload.booking_id,
        payload.status,
        gateway_payment_id=payload.gateway_payment_id,
        signature=payload.signature,
    )


@router.post("/bookings/{booking_id}/cancel", response_model=CancelPoojaBookingOut)
async def cancel_pooja_booking(
    booking_id: UUID,
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db),
):
    return await service.cancel_pooja_booking(db, current_user.id, booking_id)


@router.post("/bookings/{booking_id}/rate", response_model=PoojaBookingOut)
async def rate_pooja_booking(
    booking_id: UUID,
    payload: RatePoojaBookingRequest,
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db),
):
    return await service.rate_pooja_booking(
        db, current_user.id, booking_id, payload.rating, payload.tags, payload.comment
    )


@router.get("/{pooja_id}", response_model=PoojaDetailOut)
async def get_pooja_detail(
    pooja_id: UUID,
    _: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db),
):
    return await service.get_pooja_detail(db, pooja_id)


@router.get("/{pooja_id}/slots", response_model=list[PoojaSlotOut])
async def get_pooja_slots(
    pooja_id: UUID,
    booking_date: date = Query(..., description="YYYY-MM-DD (IST)"),
    _: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db),
):
    return await service.get_pooja_slots(db, pooja_id, booking_date)
