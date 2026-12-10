import uuid
from datetime import UTC, datetime

from app.modules.admin.schemas import AdminSendNotificationRequest
from app.modules.notifications.schemas import NotificationListOut, NotificationOut


def test_notification_schemas():
    uid = uuid.uuid4()
    item = NotificationOut(
        id=uuid.uuid4(),
        title="Order Shipped",
        body="Your Rudraksha mala is on the way.",
        category="order",
        reference_type="store_order",
        reference_id=uuid.uuid4(),
        is_read=False,
        read_at=None,
        created_at=datetime.now(UTC),
    )
    lst = NotificationListOut(items=[item], total=1, unread_count=1, page=1, page_size=20)
    assert lst.unread_count == 1

    send_req = AdminSendNotificationRequest(
        user_id=uid,
        title="Wallet Recharged",
        body="₹500 added.",
        category="payment",
    )
    assert send_req.category == "payment"
