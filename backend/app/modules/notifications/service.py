from datetime import UTC, datetime
from uuid import UUID

from sqlalchemy import func, select, update
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.exceptions import AppException
from app.core.pagination import PaginationParams
from app.modules.notifications.models import AppNotification
from app.modules.notifications.schemas import NotificationListOut


async def create_notification(
    db: AsyncSession,
    user_id: UUID,
    title: str,
    body: str,
    category: str = "general",
    reference_type: str | None = None,
    reference_id: UUID | None = None,
) -> AppNotification:
    """Add an in-app notification inside the caller's transaction (no commit)."""
    notif = AppNotification(
        user_id=user_id,
        title=title.strip(),
        body=body.strip(),
        category=category,
        reference_type=reference_type,
        reference_id=reference_id,
    )
    db.add(notif)
    return notif


async def list_notifications(
    db: AsyncSession,
    user_id: UUID,
    pagination: PaginationParams,
) -> NotificationListOut:
    total = int(
        (
            await db.execute(
                select(func.count())
                .select_from(AppNotification)
                .where(AppNotification.user_id == user_id)
            )
        ).scalar_one()
    )
    unread_count = int(
        (
            await db.execute(
                select(func.count())
                .select_from(AppNotification)
                .where(AppNotification.user_id == user_id, AppNotification.is_read.is_(False))
            )
        ).scalar_one()
    )
    items = list(
        (
            await db.execute(
                select(AppNotification)
                .where(AppNotification.user_id == user_id)
                .order_by(AppNotification.created_at.desc())
                .offset(pagination.offset)
                .limit(pagination.page_size)
            )
        )
        .scalars()
        .all()
    )
    return NotificationListOut(
        items=items,
        total=total,
        unread_count=unread_count,
        page=pagination.page,
        page_size=pagination.page_size,
    )


async def mark_notification_read(
    db: AsyncSession,
    user_id: UUID,
    notification_id: UUID,
) -> AppNotification:
    notif = await db.get(AppNotification, notification_id)
    if not notif or notif.user_id != user_id:
        raise AppException(code="NOTIFICATION_NOT_FOUND", message="Notification not found", status_code=404)
    if not notif.is_read:
        notif.is_read = True
        notif.read_at = datetime.now(UTC)
        await db.commit()
        await db.refresh(notif)
    return notif


async def mark_all_read(db: AsyncSession, user_id: UUID) -> int:
    now = datetime.now(UTC)
    result = await db.execute(
        update(AppNotification)
        .where(AppNotification.user_id == user_id, AppNotification.is_read.is_(False))
        .values(is_read=True, read_at=now)
    )
    await db.commit()
    return int(result.rowcount or 0)
