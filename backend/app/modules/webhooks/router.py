import json
from datetime import UTC, datetime, timedelta
from decimal import Decimal

from fastapi import APIRouter, Depends, Header, Request
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.db.session import get_db
from app.integrations.razorpay import verify_webhook_signature
from app.modules.poojas.models import PoojaBooking, PoojaItem
from app.modules.store.models import StoreOrder, StoreOrderItem, StoreProduct
from app.modules.videos.models import SubscriptionPlan, UserSubscription
from app.modules.videos.service import _create_referral_commission_if_applicable
from app.modules.wallet.models import Wallet, WalletTransaction

router = APIRouter(prefix="/webhooks", tags=["Webhooks"])


@router.post("/razorpay")
async def razorpay_webhook(
    request: Request,
    x_razorpay_signature: str | None = Header(default=None, alias="X-Razorpay-Signature"),
    db: AsyncSession = Depends(get_db),
) -> dict[str, str]:
    raw_body = await request.body()
    verify_webhook_signature(raw_body, x_razorpay_signature)

    event_payload = json.loads(raw_body.decode("utf-8"))
    event_name = event_payload.get("event", "")
    payment_entity = event_payload.get("payload", {}).get("payment", {}).get("entity", {})
    order_id = payment_entity.get("order_id")
    payment_id = payment_entity.get("id")

    if not order_id or event_name not in ("payment.captured", "payment.failed"):
        return {"status": "ignored"}

    is_success = event_name == "payment.captured"

    # 1. Wallet recharge transaction
    txn = (
        await db.execute(
            select(WalletTransaction)
            .where(WalletTransaction.gateway_order_id == order_id)
            .with_for_update()
        )
    ).scalar_one_or_none()
    if txn:
        if txn.status != "success":
            if is_success:
                wallet = (
                    await db.execute(select(Wallet).where(Wallet.id == txn.wallet_id).with_for_update())
                ).scalar_one()
                wallet.balance = (wallet.balance + txn.amount).quantize(Decimal("0.01"))
                txn.balance_after = wallet.balance
                txn.status = "success"
                txn.gateway_payment_id = payment_id
            else:
                txn.status = "failed"
                txn.gateway_payment_id = payment_id
            await db.commit()
        return {"status": "processed", "target": "wallet"}

    # 2. Store order
    order = (
        await db.execute(
            select(StoreOrder).where(StoreOrder.gateway_order_id == order_id).with_for_update()
        )
    ).scalar_one_or_none()
    if order:
        if order.payment_status != "paid":
            if is_success:
                order.payment_status = "paid"
                order.status = "confirmed"
            else:
                order.payment_status = "failed"
                order.status = "cancelled"
                items = list(
                    (await db.execute(select(StoreOrderItem).where(StoreOrderItem.order_id == order.id)))
                    .scalars()
                    .all()
                )
                for item in items:
                    if item.product_id:
                        product = await db.get(StoreProduct, item.product_id)
                        if product:
                            product.stock += item.quantity
            await db.commit()
        return {"status": "processed", "target": "store_order"}

    # 3. Video subscription
    sub = (
        await db.execute(
            select(UserSubscription)
            .where(UserSubscription.gateway_subscription_id == order_id)
            .with_for_update()
        )
    ).scalar_one_or_none()
    if sub:
        if sub.status != "active":
            plan = await db.get(SubscriptionPlan, sub.plan_id)
            now = datetime.now(UTC)
            if is_success and plan:
                sub.status = "active"
                sub.current_period_start = now
                sub.current_period_end = now + timedelta(days=plan.duration_days)
                await _create_referral_commission_if_applicable(db, sub, plan)
            else:
                sub.status = "expired"
                sub.auto_renew = False
            await db.commit()
        return {"status": "processed", "target": "subscription"}

    # 4. Pooja booking
    booking = (
        await db.execute(
            select(PoojaBooking)
            .where(PoojaBooking.gateway_order_id == order_id)
            .with_for_update()
        )
    ).scalar_one_or_none()
    if booking:
        if booking.payment_status != "paid":
            if is_success:
                booking.payment_status = "paid"
                booking.status = "confirmed"
                pooja = await db.get(PoojaItem, booking.pooja_id)
                if pooja:
                    pooja.booking_count += 1
            else:
                booking.payment_status = "failed"
                booking.status = "cancelled"
            await db.commit()
        return {"status": "processed", "target": "pooja_booking"}

    return {"status": "not_found"}
