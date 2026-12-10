from typing import Literal

from fastapi import APIRouter, Depends, Query
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.pagination import PaginatedResponse, PaginationParams
from app.core.security import get_current_active_user
from app.db.session import get_db
from app.modules.auth.models import User
from app.modules.wallet import service
from app.modules.wallet.schemas import (
    RechargeConfirmRequest,
    RechargeOrderOut,
    RechargeOrderRequest,
    WalletSummaryOut,
    WalletTransactionOut,
)

router = APIRouter(prefix="/wallet", tags=["Wallet"])


@router.get("", response_model=WalletSummaryOut)
async def get_my_wallet(
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db),
):
    return await service.get_wallet_summary(db, current_user.id)


@router.post("/recharge/order", response_model=RechargeOrderOut, status_code=201)
async def create_recharge_order(
    payload: RechargeOrderRequest,
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db),
):
    return await service.create_recharge_order(db, current_user.id, payload)


@router.post("/recharge/confirm", response_model=WalletTransactionOut)
async def confirm_recharge(
    payload: RechargeConfirmRequest,
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db),
):
    return await service.confirm_recharge(db, current_user.id, payload)


@router.get("/transactions", response_model=PaginatedResponse[WalletTransactionOut])
async def list_transactions(
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
    txn_type: Literal["recharge", "consultation", "refund", "order"] | None = Query(default=None),
    month: str | None = Query(default=None, description="YYYY-MM"),
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db),
):
    return await service.list_transactions(
        db=db,
        user_id=current_user.id,
        pagination=PaginationParams(page=page, page_size=page_size),
        txn_type=txn_type,
        month=month,
    )
