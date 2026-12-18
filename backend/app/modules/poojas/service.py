import secrets
from datetime import UTC, date, datetime, time, timedelta, timezone
from decimal import Decimal
from uuid import UUID

from sqlalchemy import func, or_, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.exceptions import AppException
from app.core.pagination import PaginatedResponse, PaginationParams
from app.integrations.razorpay import create_payment_order, verify_checkout_signature
from app.modules.admin.models import SystemSetting
from app.modules.poojas.models import PoojaBooking, PoojaItem
from app.modules.poojas.schemas import (
    CancelPoojaBookingOut,
    CreatePoojaBookingRequest,
    PoojaBookingOut,
    PoojaSlotOut,
)
from app.modules.videos.service import has_active_subscription
from app.modules.wallet.service import credit_wallet, debit_wallet

IST = timezone(timedelta(hours=5, minutes=30))
CANCELLATION_REFUND_HOURS = 24


def compute_ist_slot_utc(booking_date: date, slot_time: str) -> datetime:
    parts = slot_time.split(":")
    hour, minute = int(parts[0]), int(parts[1])
    ist_dt = datetime.combine(booking_date, time(hour, minute), tzinfo=IST)
    return ist_dt.astimezone(UTC)


async def _get_pooja_fee_config(db: AsyncSession) -> tuple[Decimal, Decimal]:
    platform_fee = Decimal("0.00")
    tax_percent = Decimal("0.00")
    setting = await db.get(SystemSetting, "pooja_fee_config")
    if setting and isinstance(setting.value, dict):
        if setting.value.get("platform_fee") is not None:
            platform_fee = Decimal(str(setting.value["platform_fee"])).quantize(Decimal("0.01"))
        if setting.value.get("tax_percent") is not None:
            tax_percent = Decimal(str(setting.value["tax_percent"])).quantize(Decimal("0.01"))
    return platform_fee, tax_percent


def _to_booking_out(
    booking: PoojaBooking,
    checklist: list[str] | None = None,
    razorpay_key_id: str | None = None,
) -> PoojaBookingOut:
    return PoojaBookingOut(
        id=booking.id,
        booking_number=booking.booking_number,
        pooja_id=booking.pooja_id,
        mode=booking.mode,
        booking_date=booking.booking_date,
        slot_time=booking.slot_time,
        participant_name=booking.participant_name,
        participant_mobile=booking.participant_mobile,
        participant_email=booking.participant_email,
        city=booking.city,
        gotra=booking.gotra,
        language=booking.language,
        address=booking.address,
        landmark=booking.landmark,
        pooja_fee=float(booking.pooja_fee),
        platform_fee=float(booking.platform_fee),
        taxes=float(booking.taxes),
        total_amount=float(booking.total_amount),
        payment_method=booking.payment_method,
        payment_status=booking.payment_status,
        gateway_order_id=booking.gateway_order_id,
        razorpay_key_id=razorpay_key_id,
        status=booking.status,
        assigned_pandit_name=booking.assigned_pandit_name,
        visit_status=booking.visit_status,
        meeting_url=booking.meeting_url,
        preparation_checklist=checklist or [],
        rating=booking.rating,
        rating_tags=booking.rating_tags,
        rating_comment=booking.rating_comment,
        created_at=booking.created_at,
    )


async def list_poojas(
    db: AsyncSession,
    pagination: PaginationParams,
    category: str | None = None,
    search: str | None = None,
) -> PaginatedResponse:
    filters = [PoojaItem.is_active.is_(True)]
    if category and category.strip():
        filters.append(PoojaItem.category.ilike(category.strip()))
    if search and search.strip():
        term = f"%{search.strip()}%"
        filters.append(or_(PoojaItem.name.ilike(term), PoojaItem.description.ilike(term)))

    total = int(
        (await db.execute(select(func.count()).select_from(PoojaItem).where(*filters))).scalar_one()
    )
    items = list(
        (
            await db.execute(
                select(PoojaItem)
                .where(*filters)
                .order_by(PoojaItem.booking_count.desc(), PoojaItem.created_at.desc())
                .offset(pagination.offset)
                .limit(pagination.page_size)
            )
        )
        .scalars()
        .all()
    )
    return PaginatedResponse(items=items, total=total, page=pagination.page, page_size=pagination.page_size)


async def get_pooja_detail(db: AsyncSession, pooja_id: UUID) -> PoojaItem:
    pooja = await db.get(PoojaItem, pooja_id)
    if not pooja or not pooja.is_active:
        raise AppException(code="POOJA_NOT_FOUND", message="Pooja not found", status_code=404)
    return pooja


async def get_pooja_slots(
    db: AsyncSession,
    pooja_id: UUID,
    booking_date: date,
) -> list[PoojaSlotOut]:
    pooja = await get_pooja_detail(db, pooja_id)
    now_utc = datetime.now(UTC)

    counts_rows = (
        await db.execute(
            select(PoojaBooking.slot_time, func.count(PoojaBooking.id))
            .where(
                PoojaBooking.pooja_id == pooja.id,
                PoojaBooking.booking_date == booking_date,
                PoojaBooking.status.in_(["pending_payment", "confirmed", "completed"]),
            )
            .group_by(PoojaBooking.slot_time)
        )
    ).all()
    booked_map = {str(slot): int(cnt) for slot, cnt in counts_rows}

    slots: list[PoojaSlotOut] = []
    for slot_time in pooja.available_slots:
        slot_utc = compute_ist_slot_utc(booking_date, slot_time)
        booked = booked_map.get(slot_time, 0)
        remaining = max(0, pooja.max_slots_per_time - booked)
        is_future = slot_utc > now_utc
        slots.append(
            PoojaSlotOut(
                slot_time=slot_time,
                available=is_future and remaining > 0,
                remaining_spots=remaining if is_future else 0,
            )
        )
    return slots


async def create_pooja_booking(
    db: AsyncSession,
    user_id: UUID,
    payload: CreatePoojaBookingRequest,
) -> PoojaBookingOut:
    pooja = await get_pooja_detail(db, payload.pooja_id)

    pooja_fee = pooja.online_price
    if pooja.premium_price is not None and await has_active_subscription(db, user_id):
        pooja_fee = pooja.premium_price
    platform_fee, tax_pct = await _get_pooja_fee_config(db)
    taxes = ((pooja_fee + platform_fee) * tax_pct / Decimal(100)).quantize(Decimal("0.01"))
    total_amount = (pooja_fee + platform_fee + taxes).quantize(Decimal("0.01"))

    booking_number = f"PJ-{secrets.token_hex(4).upper()}"
    razorpay_key_id: str | None = None
    if payload.payment_method == "wallet":
        await debit_wallet(
            db,
            user_id,
            total_amount,
            txn_type="order",
            description=f"Pooja booking {booking_number}: {pooja.name}",
        )
        payment_status = "paid"
        status = "confirmed"
        gateway_order_id = None
        pooja.booking_count += 1
    else:
        payment_status = "pending"
        status = "pending_payment"
        gateway_order_id, razorpay_key_id = await create_payment_order(
            amount_inr=total_amount,
            receipt=booking_number,
            notes={"purpose": "pooja_booking", "booking_number": booking_number},
        )

    booking = PoojaBooking(
        booking_number=booking_number,
        user_id=user_id,
        pooja_id=pooja.id,
        mode=None,
        booking_date=None,
        slot_time=None,
        slot_at_utc=None,
        participant_name=payload.participant_name.strip(),
        participant_mobile=payload.participant_mobile,
        participant_email=payload.participant_email,
        city=payload.city.strip(),
        gotra=payload.gotra.strip(),
        language=payload.language.strip(),
        address=payload.address.strip() if payload.address else None,
        landmark=payload.landmark.strip() if payload.landmark else None,
        pooja_fee=pooja_fee,
        platform_fee=platform_fee,
        taxes=taxes,
        total_amount=total_amount,
        payment_method=payload.payment_method,
        payment_status=payment_status,
        gateway_order_id=gateway_order_id,
        status=status,
    )
    db.add(booking)
    await db.commit()
    await db.refresh(booking)
    return _to_booking_out(booking, pooja.preparation_checklist, razorpay_key_id=razorpay_key_id)


async def confirm_pooja_booking(
    db: AsyncSession,
    user_id: UUID,
    booking_id: UUID,
    status: str,
    gateway_payment_id: str | None = None,
    signature: str | None = None,
) -> PoojaBookingOut:
    booking = (
        await db.execute(
            select(PoojaBooking)
            .where(PoojaBooking.id == booking_id, PoojaBooking.user_id == user_id)
            .with_for_update()
        )
    ).scalar_one_or_none()
    if not booking:
        raise AppException(code="BOOKING_NOT_FOUND", message="Pooja booking not found", status_code=404)

    pooja = await db.get(PoojaItem, booking.pooja_id)
    checklist = pooja.preparation_checklist if pooja else []
    if booking.payment_status == "paid":
        return _to_booking_out(booking, checklist)

    if status == "paid":
        if booking.gateway_order_id:
            verify_checkout_signature(booking.gateway_order_id, gateway_payment_id, signature)
        booking.payment_status = "paid"
        booking.status = "confirmed"
        if pooja:
            pooja.booking_count += 1
    else:
        booking.payment_status = "failed"
        booking.status = "cancelled"

    await db.commit()
    await db.refresh(booking)
    return _to_booking_out(booking, checklist)


async def list_my_bookings(
    db: AsyncSession,
    user_id: UUID,
    pagination: PaginationParams,
) -> PaginatedResponse:
    total = int(
        (
            await db.execute(
                select(func.count()).select_from(PoojaBooking).where(PoojaBooking.user_id == user_id)
            )
        ).scalar_one()
    )
    rows = (
        await db.execute(
            select(PoojaBooking, PoojaItem.preparation_checklist)
            .join(PoojaItem, PoojaItem.id == PoojaBooking.pooja_id)
            .where(PoojaBooking.user_id == user_id)
            .order_by(PoojaBooking.created_at.desc())
            .offset(pagination.offset)
            .limit(pagination.page_size)
        )
    ).all()
    return PaginatedResponse(
        items=[_to_booking_out(b, checklist) for b, checklist in rows],
        total=total,
        page=pagination.page,
        page_size=pagination.page_size,
    )


async def cancel_pooja_booking(
    db: AsyncSession,
    user_id: UUID,
    booking_id: UUID,
) -> CancelPoojaBookingOut:
    """Cancel booking; full refund if >= 24h before IST slot, else no refund (FR-88)."""
    booking = (
        await db.execute(
            select(PoojaBooking)
            .where(PoojaBooking.id == booking_id, PoojaBooking.user_id == user_id)
            .with_for_update()
        )
    ).scalar_one_or_none()
    if not booking:
        raise AppException(code="BOOKING_NOT_FOUND", message="Pooja booking not found", status_code=404)
    if booking.status in ("completed", "cancelled"):
        raise AppException(
            code="CANNOT_CANCEL",
            message=f"Booking cannot be cancelled in '{booking.status}' state",
            status_code=409,
        )

    now = datetime.now(UTC)
    eligible_for_refund = (
        booking.slot_at_utc is None
        or (booking.slot_at_utc - now) >= timedelta(hours=CANCELLATION_REFUND_HOURS)
    )
    refunded = False
    refund_amount = 0.0

    if eligible_for_refund and booking.payment_status == "paid" and booking.total_amount > 0:
        await credit_wallet(
            db,
            user_id,
            booking.total_amount,
            txn_type="refund",
            description=f"Full refund for cancelled pooja {booking.booking_number}",
        )
        booking.payment_status = "refunded"
        refunded = True
        refund_amount = float(booking.total_amount)

    booking.status = "cancelled"
    await db.commit()

    msg = (
        "Booking cancelled with full refund to wallet."
        if refunded
        else "Booking cancelled. Cancellations within 24 hours of slot are non-refundable."
    )
    return CancelPoojaBookingOut(
        booking_id=booking.id,
        status=booking.status,
        refunded=refunded,
        refund_amount=refund_amount,
        message=msg,
    )


async def rate_pooja_booking(
    db: AsyncSession,
    user_id: UUID,
    booking_id: UUID,
    rating: int,
    tags: list[str],
    comment: str | None,
) -> PoojaBookingOut:
    booking = await db.get(PoojaBooking, booking_id)
    if not booking or booking.user_id != user_id:
        raise AppException(code="BOOKING_NOT_FOUND", message="Pooja booking not found", status_code=404)
    if booking.status != "completed":
        raise AppException(
            code="RATING_NOT_ALLOWED",
            message="Pooja can only be rated after completion",
            status_code=409,
        )

    booking.rating = rating
    booking.rating_tags = list(dict.fromkeys(tags))
    booking.rating_comment = comment.strip() if comment else None
    await db.flush()

    avg_val = (
        await db.execute(
            select(func.avg(PoojaBooking.rating)).where(
                PoojaBooking.pooja_id == booking.pooja_id,
                PoojaBooking.rating.is_not(None),
            )
        )
    ).scalar_one()
    pooja = await db.get(PoojaItem, booking.pooja_id)
    if pooja and avg_val is not None:
        pooja.rating_avg = round(float(avg_val), 2)

    await db.commit()
    await db.refresh(booking)
    return _to_booking_out(booking, pooja.preparation_checklist if pooja else [])
