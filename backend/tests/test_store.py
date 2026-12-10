import uuid
from decimal import Decimal

from app.modules.store.models import Coupon, StoreProduct
from app.modules.store.schemas import AddCartItemRequest, AddressCreateRequest, CheckoutRequest
from app.modules.store.service import (
    calculate_coupon_discount,
    compute_discount_percent,
    to_product_out,
)


def test_compute_discount_percent():
    assert compute_discount_percent(1500.0, 999.0) == 33
    assert compute_discount_percent(1000.0, 1000.0) == 0
    assert compute_discount_percent(0.0, 100.0) == 0


def test_to_product_out_in_stock_and_out_of_stock():
    p_in = StoreProduct(
        id=uuid.uuid4(),
        sku="RUD-01",
        name="5 Mukhi Rudraksha",
        category="Rudraksha",
        benefits=["Peace"],
        images=[],
        variants=["6mm", "8mm"],
        mrp=Decimal("1000.00"),
        selling_price=Decimal("750.00"),
        stock=10,
        is_bestseller=True,
        is_active=True,
    )
    out = to_product_out(p_in)
    assert out.in_stock is True
    assert out.discount_percent == 25
    assert out.taxes_included is True

    p_out = StoreProduct(
        id=uuid.uuid4(),
        sku="RUD-02",
        name="Out of Stock Mala",
        category="Rudraksha",
        benefits=[],
        images=[],
        variants=[],
        mrp=Decimal("500.00"),
        selling_price=Decimal("500.00"),
        stock=0,
        is_bestseller=False,
        is_active=True,
    )
    assert to_product_out(p_out).in_stock is False


def test_coupon_discount_percent_with_cap_and_flat():
    pct_coupon = Coupon(
        code="ASTRO20",
        discount_type="percent",
        discount_value=Decimal("20.00"),
        min_order_amount=Decimal("500.00"),
        max_discount=Decimal("150.00"),
    )
    assert calculate_coupon_discount(pct_coupon, Decimal("1000.00")) == Decimal("150.00")
    assert calculate_coupon_discount(pct_coupon, Decimal("500.00")) == Decimal("100.00")

    flat_coupon = Coupon(
        code="FLAT100",
        discount_type="flat",
        discount_value=Decimal("100.00"),
        min_order_amount=Decimal("0.00"),
    )
    assert calculate_coupon_discount(flat_coupon, Decimal("80.00")) == Decimal("80.00")


def test_add_cart_item_request_schema():
    req = AddCartItemRequest(product_id=uuid.uuid4(), variant="8mm", quantity=2)
    assert req.quantity == 2


def test_address_create_request_normalizes_mobile():
    addr = AddressCreateRequest(
        name="Aarav Sharma",
        mobile="9876543210",
        pin_code="500081",
        city="Hyderabad",
        state="Telangana",
        address="Flat 402, Madhapur",
        address_type="home",
    )
    assert addr.mobile == "+919876543210"
    assert addr.pin_code == "500081"


def test_checkout_request_schema():
    req = CheckoutRequest(address_id=uuid.uuid4(), payment_method="wallet", coupon_code="ASTRO10")
    assert req.payment_method == "wallet"


def test_rate_and_return_order_schemas():
    from app.modules.admin.schemas import AdminOrderStatusUpdateRequest
    from app.modules.store.schemas import RateOrderRequest, ReturnOrderRequest

    rate = RateOrderRequest(rating=5, feedback="Well packed!")
    assert rate.rating == 5
    ret = ReturnOrderRequest(reason="Damaged item")
    assert ret.reason == "Damaged item"
    adm = AdminOrderStatusUpdateRequest(
        status="shipped",
        courier_name="Delhivery",
        tracking_number="DLV123456",
    )
    assert adm.tracking_number == "DLV123456"
