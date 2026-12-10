from decimal import Decimal
from uuid import UUID

from fastapi import APIRouter, Depends, Query
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.pagination import PaginatedResponse, PaginationParams
from app.core.security import get_current_active_user
from app.db.session import get_db
from app.modules.auth.models import User
from app.modules.store import service
from app.modules.store.schemas import (
    AddCartItemRequest,
    AddressCreateRequest,
    AddressOut,
    CartOut,
    CheckoutRequest,
    CouponValidationOut,
    OrderConfirmPaymentRequest,
    OrderInvoiceOut,
    RateOrderRequest,
    ReturnOrderRequest,
    StoreOrderOut,
    StoreProductOut,
    UpdateCartItemRequest,
    ValidateCouponRequest,
)

router = APIRouter(prefix="/store", tags=["Store"])


@router.get("/products", response_model=PaginatedResponse[StoreProductOut])
async def list_store_products(
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
    category: str | None = Query(default=None),
    bestseller: bool | None = Query(default=None),
    search: str | None = Query(default=None),
    _: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db),
):
    return await service.list_products(
        db=db,
        pagination=PaginationParams(page=page, page_size=page_size),
        category=category,
        bestseller=bestseller,
        search=search,
    )


@router.get("/products/{product_id}", response_model=StoreProductOut)
async def get_store_product(
    product_id: UUID,
    _: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db),
):
    return await service.get_product(db, product_id)


@router.get("/cart", response_model=CartOut)
async def get_my_cart(
    coupon_code: str | None = Query(default=None),
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db),
):
    return await service.get_cart(db, current_user.id, coupon_code=coupon_code)


@router.post("/cart/items", response_model=CartOut, status_code=201)
async def add_cart_item(
    payload: AddCartItemRequest,
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db),
):
    return await service.add_to_cart(db, current_user.id, payload)


@router.patch("/cart/items/{item_id}", response_model=CartOut)
async def update_cart_item(
    item_id: UUID,
    payload: UpdateCartItemRequest,
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db),
):
    return await service.update_cart_item(db, current_user.id, item_id, payload.quantity)


@router.delete("/cart/items/{item_id}", response_model=CartOut)
async def delete_cart_item(
    item_id: UUID,
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db),
):
    return await service.remove_cart_item(db, current_user.id, item_id)


@router.post("/coupons/validate", response_model=CouponValidationOut)
async def validate_coupon(
    payload: ValidateCouponRequest,
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db),
):
    if payload.subtotal is not None:
        subtotal = Decimal(f"{payload.subtotal:.2f}")
    else:
        cart = await service.get_cart(db, current_user.id)
        subtotal = Decimal(f"{cart.subtotal:.2f}")
    return await service.validate_coupon_for_subtotal(db, payload.code, subtotal)


@router.get("/addresses", response_model=list[AddressOut])
async def list_my_addresses(
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db),
):
    return await service.list_addresses(db, current_user.id)


@router.post("/addresses", response_model=AddressOut, status_code=201)
async def create_my_address(
    payload: AddressCreateRequest,
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db),
):
    return await service.create_address(db, current_user.id, payload)


@router.delete("/addresses/{address_id}")
async def delete_my_address(
    address_id: UUID,
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db),
) -> dict[str, str]:
    await service.delete_address(db, current_user.id, address_id)
    return {"message": "Address deleted"}


@router.post("/orders/checkout", response_model=StoreOrderOut, status_code=201)
async def checkout_store_order(
    payload: CheckoutRequest,
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db),
):
    return await service.checkout_order(db, current_user.id, payload)


@router.post("/orders/confirm", response_model=StoreOrderOut)
async def confirm_store_order_payment(
    payload: OrderConfirmPaymentRequest,
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db),
):
    return await service.confirm_order_payment(
        db,
        current_user.id,
        payload.order_id,
        payload.status,
        gateway_payment_id=payload.gateway_payment_id,
        signature=payload.signature,
    )


@router.get("/orders", response_model=PaginatedResponse[StoreOrderOut])
async def list_my_orders(
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db),
):
    return await service.list_user_orders(
        db, current_user.id, PaginationParams(page=page, page_size=page_size)
    )


@router.get("/orders/{order_id}", response_model=StoreOrderOut)
async def get_my_order(
    order_id: UUID,
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db),
):
    return await service.get_user_order(db, current_user.id, order_id)


@router.get("/orders/{order_id}/invoice", response_model=OrderInvoiceOut)
async def get_my_order_invoice(
    order_id: UUID,
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db),
):
    return await service.get_order_invoice(db, current_user.id, order_id)


@router.post("/orders/{order_id}/rate", response_model=StoreOrderOut)
async def rate_my_order(
    order_id: UUID,
    payload: RateOrderRequest,
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db),
):
    return await service.rate_order_delivery(
        db, current_user.id, order_id, payload.rating, payload.feedback
    )


@router.post("/orders/{order_id}/return", response_model=StoreOrderOut)
async def return_my_order(
    order_id: UUID,
    payload: ReturnOrderRequest,
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db),
):
    return await service.request_order_return(db, current_user.id, order_id, payload.reason)
