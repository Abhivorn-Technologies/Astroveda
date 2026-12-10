import re
import secrets
from datetime import UTC, datetime
from decimal import Decimal
from uuid import UUID

from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.exceptions import AppException
from app.core.pagination import PaginatedResponse, PaginationParams
from app.integrations.razorpay import create_payment_order, verify_checkout_signature
from app.modules.admin.models import SystemSetting
from app.modules.wallet.models import Wallet, WalletTransaction
from app.modules.wallet.schemas import (
    RechargeConfirmRequest,
    RechargeOrderOut,
    RechargeOrderRequest,
    WalletSummaryOut,
    WalletTransactionOut,
)

DEFAULT_MIN_RECHARGE = 50.0
DEFAULT_MAX_RECHARGE = 50000.0
DEFAULT_PRESET_AMOUNTS = [100.0, 200.0, 500.0, 1000.0, 2000.0]
MONTH_RE = re.compile(r"^(\d{4})-(0[1-9]|1[0-2])$")


async def get_or_create_wallet(db: AsyncSession, user_id: UUID) -> Wallet:
    wallet = (await db.execute(select(Wallet).where(Wallet.user_id == user_id))).scalar_one_or_none()
    if wallet is None:
        wallet = Wallet(user_id=user_id, balance=Decimal("0.00"))
        db.add(wallet)
        await db.commit()
        await db.refresh(wallet)
    return wallet


async def get_recharge_config(db: AsyncSession) -> tuple[float, float, list[float]]:
    setting = await db.get(SystemSetting, "wallet_recharge_limits")
    if setting and isinstance(setting.value, dict):
        min_amt = float(setting.value.get("min_amount", DEFAULT_MIN_RECHARGE))
        max_amt = float(setting.value.get("max_amount", DEFAULT_MAX_RECHARGE))
        presets_raw = setting.value.get("preset_amounts", DEFAULT_PRESET_AMOUNTS)
        presets = [float(x) for x in presets_raw] if isinstance(presets_raw, list) else DEFAULT_PRESET_AMOUNTS
        return min_amt, max_amt, presets
    return DEFAULT_MIN_RECHARGE, DEFAULT_MAX_RECHARGE, DEFAULT_PRESET_AMOUNTS


async def get_wallet_summary(db: AsyncSession, user_id: UUID) -> WalletSummaryOut:
    wallet = await get_or_create_wallet(db, user_id)
    min_amt, max_amt, presets = await get_recharge_config(db)
    return WalletSummaryOut(
        wallet_id=wallet.id,
        balance=float(wallet.balance),
        currency="INR",
        min_recharge=min_amt,
        max_recharge=max_amt,
        preset_amounts=presets,
    )


async def create_recharge_order(
    db: AsyncSession,
    user_id: UUID,
    payload: RechargeOrderRequest,
) -> RechargeOrderOut:
    """Create a pending wallet recharge order within admin min/max limits (FR-28, FR-29)."""
    min_amt, max_amt, _ = await get_recharge_config(db)
    if payload.amount < min_amt or payload.amount > max_amt:
        raise AppException(
            code="AMOUNT_OUT_OF_RANGE",
            message=f"Recharge amount must be between ₹{int(min_amt)} and ₹{int(max_amt)}",
            status_code=400,
        )

    wallet = await get_or_create_wallet(db, user_id)
    amount_dec = Decimal(f"{payload.amount:.2f}")
    order_id, razorpay_key_id = await create_payment_order(
        amount_inr=amount_dec,
        receipt=f"wal_{user_id.hex[:12]}_{secrets.token_hex(4)}",
        notes={"purpose": "wallet_recharge", "user_id": str(user_id)},
    )

    txn = WalletTransaction(
        wallet_id=wallet.id,
        user_id=user_id,
        txn_type="recharge",
        direction="credit",
        amount=amount_dec,
        balance_after=wallet.balance,
        status="pending",
        gateway_order_id=order_id,
        description=f"Wallet recharge via {payload.payment_method.upper()}",
    )
    db.add(txn)
    await db.commit()
    await db.refresh(txn)

    return RechargeOrderOut(
        transaction_id=txn.id,
        gateway_order_id=order_id,
        razorpay_key_id=razorpay_key_id,
        amount=float(txn.amount),
        currency="INR",
        payment_method=payload.payment_method,
        status=txn.status,
    )


async def confirm_recharge(
    db: AsyncSession,
    user_id: UUID,
    payload: RechargeConfirmRequest,
) -> WalletTransactionOut:
    """Credit wallet only after gateway confirms payment (FR-30), idempotently."""
    txn = (
        await db.execute(
            select(WalletTransaction)
            .where(
                WalletTransaction.gateway_order_id == payload.gateway_order_id,
                WalletTransaction.user_id == user_id,
            )
            .with_for_update()
        )
    ).scalar_one_or_none()
    if not txn:
        raise AppException(code="TRANSACTION_NOT_FOUND", message="Recharge order not found", status_code=404)

    if txn.status == "success":
        return WalletTransactionOut.model_validate(txn)

    if payload.status == "failed":
        txn.status = "failed"
        if payload.gateway_payment_id:
            txn.gateway_payment_id = payload.gateway_payment_id
        await db.commit()
        await db.refresh(txn)
        return WalletTransactionOut.model_validate(txn)

    verify_checkout_signature(
        payload.gateway_order_id,
        payload.gateway_payment_id,
        payload.signature,
    )
    wallet = (
        await db.execute(select(Wallet).where(Wallet.id == txn.wallet_id).with_for_update())
    ).scalar_one()
    wallet.balance = (wallet.balance + txn.amount).quantize(Decimal("0.01"))
    txn.balance_after = wallet.balance
    txn.status = "success"
    txn.gateway_payment_id = payload.gateway_payment_id or f"pay_{secrets.token_hex(8)}"

    await db.commit()
    await db.refresh(txn)
    return WalletTransactionOut.model_validate(txn)


async def list_transactions(
    db: AsyncSession,
    user_id: UUID,
    pagination: PaginationParams,
    txn_type: str | None = None,
    month: str | None = None,
) -> PaginatedResponse:
    """List wallet transactions filtered by type and YYYY-MM month (FR-32)."""
    filters = [WalletTransaction.user_id == user_id]
    if txn_type:
        filters.append(WalletTransaction.txn_type == txn_type)
    if month:
        match = MONTH_RE.match(month.strip())
        if not match:
            raise AppException(
                code="INVALID_MONTH",
                message="month must be in YYYY-MM format (e.g. 2026-12)",
                status_code=400,
            )
        year, mon = int(match.group(1)), int(match.group(2))
        start = datetime(year, mon, 1, tzinfo=UTC)
        end = datetime(year + 1, 1, 1, tzinfo=UTC) if mon == 12 else datetime(year, mon + 1, 1, tzinfo=UTC)
        filters.append(WalletTransaction.created_at >= start)
        filters.append(WalletTransaction.created_at < end)

    count_stmt = select(func.count()).select_from(WalletTransaction).where(*filters)
    data_stmt = (
        select(WalletTransaction)
        .where(*filters)
        .order_by(WalletTransaction.created_at.desc())
        .offset(pagination.offset)
        .limit(pagination.page_size)
    )
    total = int((await db.execute(count_stmt)).scalar_one())
    rows = list((await db.execute(data_stmt)).scalars().all())
    return PaginatedResponse(
        items=[WalletTransactionOut.model_validate(r) for r in rows],
        total=total,
        page=pagination.page,
        page_size=pagination.page_size,
    )


async def debit_wallet(
    db: AsyncSession,
    user_id: UUID,
    amount: Decimal,
    txn_type: str = "consultation",
    description: str | None = None,
) -> WalletTransaction:
    """Atomically debit user wallet inside the caller's DB transaction (no commit)."""
    wallet = (
        await db.execute(select(Wallet).where(Wallet.user_id == user_id).with_for_update())
    ).scalar_one_or_none()
    if wallet is None:
        wallet = Wallet(user_id=user_id, balance=Decimal("0.00"))
        db.add(wallet)
        await db.flush()

    amount_dec = Decimal(amount).quantize(Decimal("0.01"))
    if wallet.balance < amount_dec:
        shortfall = float((amount_dec - wallet.balance).quantize(Decimal("0.01")))
        raise AppException(
            code="INSUFFICIENT_BALANCE",
            message="Insufficient wallet balance. Please recharge.",
            status_code=409,
            details={
                "required_amount": float(amount_dec),
                "balance": float(wallet.balance),
                "shortfall": shortfall,
            },
        )

    wallet.balance = (wallet.balance - amount_dec).quantize(Decimal("0.01"))
    txn = WalletTransaction(
        wallet_id=wallet.id,
        user_id=user_id,
        txn_type=txn_type,
        direction="debit",
        amount=amount_dec,
        balance_after=wallet.balance,
        status="success",
        description=description,
    )
    db.add(txn)
    return txn


async def credit_wallet(
    db: AsyncSession,
    user_id: UUID,
    amount: Decimal,
    txn_type: str = "refund",
    description: str | None = None,
) -> WalletTransaction:
    """Atomically credit user wallet inside the caller's DB transaction (no commit)."""
    wallet = (
        await db.execute(select(Wallet).where(Wallet.user_id == user_id).with_for_update())
    ).scalar_one_or_none()
    if wallet is None:
        wallet = Wallet(user_id=user_id, balance=Decimal("0.00"))
        db.add(wallet)
        await db.flush()

    amount_dec = Decimal(amount).quantize(Decimal("0.01"))
    wallet.balance = (wallet.balance + amount_dec).quantize(Decimal("0.01"))
    txn = WalletTransaction(
        wallet_id=wallet.id,
        user_id=user_id,
        txn_type=txn_type,
        direction="credit",
        amount=amount_dec,
        balance_after=wallet.balance,
        status="success",
        description=description,
    )
    db.add(txn)
    return txn
