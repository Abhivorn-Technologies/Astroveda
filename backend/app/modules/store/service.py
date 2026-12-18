import secrets
from datetime import UTC, datetime
from decimal import Decimal
from uuid import UUID

from sqlalchemy import delete, func, or_, select, update
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.exceptions import AppException
from app.core.pagination import PaginatedResponse, PaginationParams
from app.integrations.razorpay import create_payment_order, verify_checkout_signature
from app.modules.store.models import (
    CartItem,
    Coupon,
    StoreOrder,
    StoreOrderItem,
    StoreProduct,
    UserAddress,
)
from app.modules.store.schemas import (
    AddCartItemRequest,
    AddressCreateRequest,
    CartItemOut,
    CartOut,
    CheckoutRequest,
    CouponValidationOut,
    OrderItemOut,
    StoreOrderOut,
    StoreProductOut,
)
from app.modules.wallet.service import debit_wallet


def compute_discount_percent(mrp: float, selling_price: float) -> int:
    if mrp <= 0 or selling_price >= mrp:
        return 0
    return round(((mrp - selling_price) / mrp) * 100)


def to_product_out(product: StoreProduct) -> StoreProductOut:
    mrp = float(product.mrp)
    selling_price = float(product.selling_price)
    return StoreProductOut(
        id=product.id,
        sku=product.sku,
        name=product.name,
        category=product.category,
        description=product.description,
        benefits=product.benefits,
        images=product.images,
        variants=[v["size"] if isinstance(v, dict) and "size" in v else str(v) for v in (product.variants or [])],
        mrp=mrp,
        selling_price=selling_price,
        discount_percent=compute_discount_percent(mrp, selling_price),
        stock=product.stock,
        in_stock=product.stock > 0,
        is_bestseller=product.is_bestseller,
    )


async def list_products(
    db: AsyncSession,
    pagination: PaginationParams,
    category: str | None = None,
    bestseller: bool | None = None,
    search: str | None = None,
) -> PaginatedResponse:
    filters = [StoreProduct.is_active.is_(True)]
    if category and category.strip():
        filters.append(StoreProduct.category.ilike(category.strip()))
    if bestseller is not None:
        filters.append(StoreProduct.is_bestseller.is_(bestseller))
    if search and search.strip():
        term = f"%{search.strip()}%"
        filters.append(or_(StoreProduct.name.ilike(term), StoreProduct.description.ilike(term)))

    total = int(
        (await db.execute(select(func.count()).select_from(StoreProduct).where(*filters))).scalar_one()
    )
    rows = list(
        (
            await db.execute(
                select(StoreProduct)
                .where(*filters)
                .order_by(StoreProduct.is_bestseller.desc(), StoreProduct.created_at.desc())
                .offset(pagination.offset)
                .limit(pagination.page_size)
            )
        )
        .scalars()
        .all()
    )
    return PaginatedResponse(
        items=[to_product_out(p) for p in rows],
        total=total,
        page=pagination.page,
        page_size=pagination.page_size,
    )


async def get_product(db: AsyncSession, product_id: UUID) -> StoreProductOut:
    product = await db.get(StoreProduct, product_id)
    if not product or not product.is_active:
        raise AppException(code="PRODUCT_NOT_FOUND", message="Product not found", status_code=404)
    return to_product_out(product)


def calculate_coupon_discount(coupon: Coupon, subtotal: Decimal) -> Decimal:
    if subtotal <= 0:
        return Decimal("0.00")
    if coupon.discount_type == "percent":
        discount = (subtotal * coupon.discount_value / Decimal(100)).quantize(Decimal("0.01"))
        if coupon.max_discount is not None:
            discount = min(discount, coupon.max_discount)
    else:
        discount = coupon.discount_value.quantize(Decimal("0.01"))
    return min(discount, subtotal)


async def validate_coupon_for_subtotal(
    db: AsyncSession,
    code: str,
    subtotal: Decimal,
) -> CouponValidationOut:
    normalized = code.strip().upper()
    coupon = (
        await db.execute(select(Coupon).where(Coupon.code == normalized))
    ).scalar_one_or_none()
    if not coupon or not coupon.is_active:
        raise AppException(code="INVALID_COUPON", message="Coupon code is invalid or inactive", status_code=400)
    if coupon.expires_at and coupon.expires_at <= datetime.now(UTC):
        raise AppException(code="COUPON_EXPIRED", message="Coupon has expired", status_code=400)
    if subtotal < coupon.min_order_amount:
        raise AppException(
            code="COUPON_MIN_AMOUNT",
            message=f"Minimum order amount ₹{float(coupon.min_order_amount):.0f} required for this coupon",
            status_code=400,
        )

    discount = calculate_coupon_discount(coupon, subtotal)
    final_amt = max(Decimal("0.00"), subtotal - discount)
    return CouponValidationOut(
        code=coupon.code,
        discount_type=coupon.discount_type,
        discount_value=float(coupon.discount_value),
        discount_amount=float(discount),
        final_amount=float(final_amt),
    )


async def get_cart(
    db: AsyncSession,
    user_id: UUID,
    coupon_code: str | None = None,
) -> CartOut:
    rows = (
        await db.execute(
            select(CartItem, StoreProduct)
            .join(StoreProduct, StoreProduct.id == CartItem.product_id)
            .where(CartItem.user_id == user_id)
            .order_by(CartItem.created_at.asc())
        )
    ).all()

    items: list[CartItemOut] = []
    subtotal = Decimal("0.00")
    for cart_item, product in rows:
        line_total = (product.selling_price * cart_item.quantity).quantize(Decimal("0.01"))
        subtotal += line_total
        items.append(
            CartItemOut(
                id=cart_item.id,
                product_id=product.id,
                product_name=product.name,
                product_image=product.images[0] if product.images else None,
                variant=cart_item.variant,
                quantity=cart_item.quantity,
                unit_price=float(product.selling_price),
                line_total=float(line_total),
                in_stock=product.stock >= cart_item.quantity and product.is_active,
            )
        )

    discount_amount = 0.0
    applied_code: str | None = None
    total_amount = float(subtotal)
    if coupon_code and coupon_code.strip() and subtotal > 0:
        res = await validate_coupon_for_subtotal(db, coupon_code, subtotal)
        applied_code = res.code
        discount_amount = res.discount_amount
        total_amount = res.final_amount

    return CartOut(
        items=items,
        subtotal=float(subtotal),
        coupon_code=applied_code,
        discount_amount=discount_amount,
        total_amount=total_amount,
    )


async def add_to_cart(
    db: AsyncSession,
    user_id: UUID,
    payload: AddCartItemRequest,
) -> CartOut:
    """Add product to cart; blocks out-of-stock products per FR-78."""
    product = await db.get(StoreProduct, payload.product_id)
    if not product or not product.is_active:
        raise AppException(code="PRODUCT_NOT_FOUND", message="Product not found", status_code=404)
    if product.stock <= 0:
        raise AppException(code="OUT_OF_STOCK", message="Out of stock", status_code=409)

    variant = payload.variant.strip()
    existing = (
        await db.execute(
            select(CartItem).where(
                CartItem.user_id == user_id,
                CartItem.product_id == product.id,
                CartItem.variant == variant,
            )
        )
    ).scalar_one_or_none()

    next_qty = (existing.quantity if existing else 0) + payload.quantity
    if next_qty > product.stock:
        raise AppException(
            code="INSUFFICIENT_STOCK",
            message=f"Only {product.stock} left in stock",
            status_code=409,
        )

    if existing:
        existing.quantity = next_qty
    else:
        db.add(
            CartItem(
                user_id=user_id,
                product_id=product.id,
                variant=variant,
                quantity=payload.quantity,
            )
        )
    await db.commit()
    return await get_cart(db, user_id)


async def update_cart_item(
    db: AsyncSession,
    user_id: UUID,
    item_id: UUID,
    quantity: int,
) -> CartOut:
    item = await db.get(CartItem, item_id)
    if not item or item.user_id != user_id:
        raise AppException(code="CART_ITEM_NOT_FOUND", message="Cart item not found", status_code=404)

    product = await db.get(StoreProduct, item.product_id)
    if not product or not product.is_active or product.stock <= 0:
        raise AppException(code="OUT_OF_STOCK", message="Out of stock", status_code=409)
    if quantity > product.stock:
        raise AppException(
            code="INSUFFICIENT_STOCK",
            message=f"Only {product.stock} left in stock",
            status_code=409,
        )

    item.quantity = quantity
    await db.commit()
    return await get_cart(db, user_id)


async def remove_cart_item(
    db: AsyncSession,
    user_id: UUID,
    item_id: UUID,
) -> CartOut:
    item = await db.get(CartItem, item_id)
    if not item or item.user_id != user_id:
        raise AppException(code="CART_ITEM_NOT_FOUND", message="Cart item not found", status_code=404)
    await db.delete(item)
    await db.commit()
    return await get_cart(db, user_id)


async def list_addresses(db: AsyncSession, user_id: UUID) -> list[UserAddress]:
    result = await db.execute(
        select(UserAddress)
        .where(UserAddress.user_id == user_id)
        .order_by(UserAddress.is_default.desc(), UserAddress.created_at.desc())
    )
    return list(result.scalars().all())


async def create_address(
    db: AsyncSession,
    user_id: UUID,
    payload: AddressCreateRequest,
) -> UserAddress:
    if payload.is_default:
        await db.execute(
            update(UserAddress).where(UserAddress.user_id == user_id).values(is_default=False)
        )
    addr = UserAddress(
        user_id=user_id,
        name=payload.name.strip(),
        mobile=payload.mobile,
        pin_code=payload.pin_code,
        city=payload.city.strip(),
        state=payload.state.strip(),
        address=payload.address.strip(),
        address_type=payload.address_type,
        is_default=payload.is_default,
    )
    db.add(addr)
    await db.commit()
    await db.refresh(addr)
    return addr


async def delete_address(db: AsyncSession, user_id: UUID, address_id: UUID) -> None:
    addr = await db.get(UserAddress, address_id)
    if not addr or addr.user_id != user_id:
        raise AppException(code="ADDRESS_NOT_FOUND", message="Address not found", status_code=404)
    await db.delete(addr)
    await db.commit()


def _to_order_out(
    order: StoreOrder,
    items: list[StoreOrderItem],
    razorpay_key_id: str | None = None,
) -> StoreOrderOut:
    return StoreOrderOut(
        id=order.id,
        order_number=order.order_number,
        shipping_address=order.shipping_address,
        subtotal=float(order.subtotal),
        discount_amount=float(order.discount_amount),
        total_amount=float(order.total_amount),
        coupon_code=order.coupon_code,
        payment_method=order.payment_method,
        payment_status=order.payment_status,
        gateway_order_id=order.gateway_order_id,
        razorpay_key_id=razorpay_key_id,
        status=order.status,
        courier_name=order.courier_name,
        tracking_number=order.tracking_number,
        delivery_rating=order.delivery_rating,
        delivery_feedback=order.delivery_feedback,
        items=[OrderItemOut.model_validate(i) for i in items],
        created_at=order.created_at,
    )


async def checkout_order(
    db: AsyncSession,
    user_id: UUID,
    payload: CheckoutRequest,
) -> StoreOrderOut:
    """Checkout from cart or Buy Now with wallet or gateway payment (FR-73 to FR-76)."""
    if payload.address_id is not None:
        addr = await db.get(UserAddress, payload.address_id)
        if not addr or addr.user_id != user_id:
            raise AppException(code="ADDRESS_NOT_FOUND", message="Delivery address not found", status_code=404)
        shipping_dict = {
            "name": addr.name,
            "mobile": addr.mobile,
            "pin_code": addr.pin_code,
            "city": addr.city,
            "state": addr.state,
            "address": addr.address,
            "address_type": addr.address_type,
        }
    elif payload.shipping_address is not None:
        s = payload.shipping_address
        shipping_dict = {
            "name": s.name.strip(),
            "mobile": s.mobile,
            "pin_code": s.pin_code,
            "city": s.city.strip(),
            "state": s.state.strip(),
            "address": s.address.strip(),
            "address_type": s.address_type,
        }
        if payload.save_address:
            if s.is_default:
                await db.execute(
                    update(UserAddress).where(UserAddress.user_id == user_id).values(is_default=False)
                )
            db.add(UserAddress(user_id=user_id, is_default=s.is_default, **shipping_dict))
    else:
        raise AppException(
            code="ADDRESS_REQUIRED",
            message="Provide either address_id or shipping_address",
            status_code=400,
        )

    line_specs: list[tuple[UUID, str, int]] = []
    if payload.buy_now_item is not None:
        line_specs.append(
            (payload.buy_now_item.product_id, payload.buy_now_item.variant.strip(), payload.buy_now_item.quantity)
        )
    else:
        cart_rows = list(
            (await db.execute(select(CartItem).where(CartItem.user_id == user_id))).scalars().all()
        )
        if not cart_rows:
            raise AppException(code="EMPTY_CART", message="Your cart is empty", status_code=400)
        for ci in cart_rows:
            line_specs.append((ci.product_id, ci.variant, ci.quantity))

    subtotal = Decimal("0.00")
    order_items: list[StoreOrderItem] = []
    for prod_id, variant, qty in line_specs:
        product = (
            await db.execute(select(StoreProduct).where(StoreProduct.id == prod_id).with_for_update())
        ).scalar_one_or_none()
        if not product or not product.is_active:
            raise AppException(code="PRODUCT_NOT_FOUND", message="Product not found", status_code=404)
        if product.stock < qty:
            raise AppException(
                code="OUT_OF_STOCK",
                message=f"'{product.name}' has insufficient stock ({product.stock} available)",
                status_code=409,
            )
        product.stock -= qty
        line_total = (product.selling_price * qty).quantize(Decimal("0.01"))
        subtotal += line_total
        order_items.append(
            StoreOrderItem(
                product_id=product.id,
                product_name=product.name,
                variant=variant or None,
                quantity=qty,
                unit_price=product.selling_price,
                line_total=line_total,
            )
        )

    discount_dec = Decimal("0.00")
    applied_coupon: str | None = None
    if payload.coupon_code and payload.coupon_code.strip():
        coupon_res = await validate_coupon_for_subtotal(db, payload.coupon_code, subtotal)
        discount_dec = Decimal(f"{coupon_res.discount_amount:.2f}")
        applied_coupon = coupon_res.code

    total_amount = max(Decimal("0.00"), subtotal - discount_dec)
    order_number = f"AV-{secrets.token_hex(4).upper()}"

    razorpay_key_id: str | None = None
    if payload.payment_method == "wallet":
        if total_amount > 0:
            await debit_wallet(
                db,
                user_id,
                total_amount,
                txn_type="order",
                description=f"Store order {order_number}",
            )
        payment_status = "paid"
        order_status = "confirmed"
        gateway_order_id = None
    else:
        payment_status = "pending"
        order_status = "pending_payment"
        gateway_order_id, razorpay_key_id = await create_payment_order(
            amount_inr=total_amount,
            receipt=order_number,
            notes={"purpose": "store_order", "order_number": order_number},
        )

    order = StoreOrder(
        order_number=order_number,
        user_id=user_id,
        shipping_address=shipping_dict,
        subtotal=subtotal,
        discount_amount=discount_dec,
        total_amount=total_amount,
        coupon_code=applied_coupon,
        payment_method=payload.payment_method,
        payment_status=payment_status,
        gateway_order_id=gateway_order_id,
        status=order_status,
    )
    db.add(order)
    await db.flush()

    for item in order_items:
        item.order_id = order.id
        db.add(item)

    if payload.buy_now_item is None:
        await db.execute(delete(CartItem).where(CartItem.user_id == user_id))

    await db.commit()
    await db.refresh(order)
    return _to_order_out(order, order_items, razorpay_key_id=razorpay_key_id)


async def confirm_order_payment(
    db: AsyncSession,
    user_id: UUID,
    order_id: UUID,
    status: str,
    gateway_payment_id: str | None = None,
    signature: str | None = None,
) -> StoreOrderOut:
    order = (
        await db.execute(
            select(StoreOrder)
            .where(StoreOrder.id == order_id, StoreOrder.user_id == user_id)
            .with_for_update()
        )
    ).scalar_one_or_none()
    if not order:
        raise AppException(code="ORDER_NOT_FOUND", message="Order not found", status_code=404)

    items = list(
        (await db.execute(select(StoreOrderItem).where(StoreOrderItem.order_id == order.id)))
        .scalars()
        .all()
    )
    if order.payment_status == "paid":
        return _to_order_out(order, items)

    if status == "paid":
        if order.gateway_order_id:
            verify_checkout_signature(order.gateway_order_id, gateway_payment_id, signature)
        order.payment_status = "paid"
        order.status = "confirmed"
    else:
        order.payment_status = "failed"
        order.status = "cancelled"
        for item in items:
            if item.product_id:
                product = await db.get(StoreProduct, item.product_id)
                if product:
                    product.stock += item.quantity

    await db.commit()
    await db.refresh(order)
    return _to_order_out(order, items)


async def list_user_orders(
    db: AsyncSession,
    user_id: UUID,
    pagination: PaginationParams,
) -> PaginatedResponse:
    total = int(
        (
            await db.execute(
                select(func.count()).select_from(StoreOrder).where(StoreOrder.user_id == user_id)
            )
        ).scalar_one()
    )
    orders = list(
        (
            await db.execute(
                select(StoreOrder)
                .where(StoreOrder.user_id == user_id)
                .order_by(StoreOrder.created_at.desc())
                .offset(pagination.offset)
                .limit(pagination.page_size)
            )
        )
        .scalars()
        .all()
    )
    items_out: list[StoreOrderOut] = []
    for order in orders:
        order_items = list(
            (await db.execute(select(StoreOrderItem).where(StoreOrderItem.order_id == order.id)))
            .scalars()
            .all()
        )
        items_out.append(_to_order_out(order, order_items))
    return PaginatedResponse(
        items=items_out,
        total=total,
        page=pagination.page,
        page_size=pagination.page_size,
    )


async def get_user_order(db: AsyncSession, user_id: UUID, order_id: UUID) -> StoreOrderOut:
    order = await db.get(StoreOrder, order_id)
    if not order or order.user_id != user_id:
        raise AppException(code="ORDER_NOT_FOUND", message="Order not found", status_code=404)
    items = list(
        (await db.execute(select(StoreOrderItem).where(StoreOrderItem.order_id == order.id)))
        .scalars()
        .all()
    )
    return _to_order_out(order, items)


async def get_order_invoice(db: AsyncSession, user_id: UUID, order_id: UUID) -> dict:
    order = await db.get(StoreOrder, order_id)
    if not order or order.user_id != user_id:
        raise AppException(code="ORDER_NOT_FOUND", message="Order not found", status_code=404)
    if order.status not in ("delivered", "return_requested", "returned"):
        raise AppException(
            code="INVOICE_UNAVAILABLE",
            message="Invoice is available after delivery",
            status_code=409,
        )
    items = list(
        (await db.execute(select(StoreOrderItem).where(StoreOrderItem.order_id == order.id)))
        .scalars()
        .all()
    )
    return {
        "order_number": order.order_number,
        "order_date": order.created_at,
        "status": order.status,
        "shipping_address": order.shipping_address,
        "items": [OrderItemOut.model_validate(i) for i in items],
        "subtotal": float(order.subtotal),
        "discount_amount": float(order.discount_amount),
        "total_amount": float(order.total_amount),
        "payment_method": order.payment_method,
        "payment_status": order.payment_status,
        "taxes_included": True,
    }


async def rate_order_delivery(
    db: AsyncSession,
    user_id: UUID,
    order_id: UUID,
    rating: int,
    feedback: str | None = None,
) -> StoreOrderOut:
    order = await db.get(StoreOrder, order_id)
    if not order or order.user_id != user_id:
        raise AppException(code="ORDER_NOT_FOUND", message="Order not found", status_code=404)
    if order.status != "delivered":
        raise AppException(
            code="RATING_NOT_ALLOWED",
            message="Delivery can only be rated after the order is delivered",
            status_code=409,
        )
    order.delivery_rating = rating
    order.delivery_feedback = feedback.strip() if feedback else None
    await db.commit()
    await db.refresh(order)
    items = list(
        (await db.execute(select(StoreOrderItem).where(StoreOrderItem.order_id == order.id)))
        .scalars()
        .all()
    )
    return _to_order_out(order, items)


async def request_order_return(
    db: AsyncSession,
    user_id: UUID,
    order_id: UUID,
    reason: str,
) -> StoreOrderOut:
    order = await db.get(StoreOrder, order_id)
    if not order or order.user_id != user_id:
        raise AppException(code="ORDER_NOT_FOUND", message="Order not found", status_code=404)
    if order.status != "delivered":
        raise AppException(
            code="RETURN_NOT_ALLOWED",
            message="Only delivered orders can be requested for return",
            status_code=409,
        )
    order.status = "return_requested"
    order.delivery_feedback = reason.strip()
    await db.commit()
    await db.refresh(order)
    items = list(
        (await db.execute(select(StoreOrderItem).where(StoreOrderItem.order_id == order.id)))
        .scalars()
        .all()
    )
    return _to_order_out(order, items)
