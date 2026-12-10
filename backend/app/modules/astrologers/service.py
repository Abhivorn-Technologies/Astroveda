from uuid import UUID

from sqlalchemy import String, cast, func, or_, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.exceptions import AppException
from app.core.pagination import PaginatedResponse, PaginationParams
from app.modules.astrologers.models import Astrologer, AstrologerFollow, AstrologerQueueEntry
from app.modules.astrologers.schemas import (
    FollowStatusOut,
    QueueStatusOut,
    UserAstrologerDetailOut,
)


async def list_public_astrologers(
    db: AsyncSession,
    pagination: PaginationParams,
    search: str | None = None,
    language: str | None = None,
    speciality: str | None = None,
    min_experience: int | None = None,
    max_price: float | None = None,
    online_only: bool = False,
) -> PaginatedResponse:
    """List active astrologers for the User App Chat tab (FR-34, FR-35)."""
    filters = [Astrologer.is_active.is_(True)]

    if search and search.strip():
        term = f"%{search.strip()}%"
        filters.append(
            or_(
                Astrologer.name.ilike(term),
                cast(Astrologer.specialities, String).ilike(term),
            )
        )
    if language and language.strip():
        filters.append(cast(Astrologer.languages, String).ilike(f"%{language.strip()}%"))
    if speciality and speciality.strip():
        filters.append(cast(Astrologer.specialities, String).ilike(f"%{speciality.strip()}%"))
    if min_experience is not None:
        filters.append(Astrologer.experience_years >= min_experience)
    if max_price is not None:
        filters.append(Astrologer.rate_per_minute <= max_price)
    if online_only:
        filters.append(Astrologer.is_online.is_(True))

    count_stmt = select(func.count()).select_from(Astrologer).where(*filters)
    data_stmt = (
        select(Astrologer)
        .where(*filters)
        .order_by(
            Astrologer.is_online.desc(),
            Astrologer.is_busy.asc(),
            Astrologer.rating_avg.desc(),
        )
    )

    total = int((await db.execute(count_stmt)).scalar_one())
    items = list(
        (await db.execute(data_stmt.offset(pagination.offset).limit(pagination.page_size)))
        .scalars()
        .all()
    )
    return PaginatedResponse(
        items=items,
        total=total,
        page=pagination.page,
        page_size=pagination.page_size,
    )


async def get_public_astrologer(
    db: AsyncSession,
    astrologer_id: UUID,
    user_id: UUID | None = None,
) -> UserAstrologerDetailOut:
    """Fetch a single active astrologer profile when a user taps on them (FR-36)."""
    astrologer = await db.get(Astrologer, astrologer_id)
    if not astrologer or not astrologer.is_active:
        raise AppException(code="ASTROLOGER_NOT_FOUND", message="Astrologer not found", status_code=404)

    follower_count = int(
        (
            await db.execute(
                select(func.count())
                .select_from(AstrologerFollow)
                .where(AstrologerFollow.astrologer_id == astrologer.id)
            )
        ).scalar_one()
    )
    is_following = False
    if user_id is not None:
        follow_row = (
            await db.execute(
                select(AstrologerFollow).where(
                    AstrologerFollow.user_id == user_id,
                    AstrologerFollow.astrologer_id == astrologer.id,
                )
            )
        ).scalar_one_or_none()
        is_following = follow_row is not None

    return UserAstrologerDetailOut(
        id=astrologer.id,
        name=astrologer.name,
        photo_url=astrologer.photo_url,
        bio=astrologer.bio,
        specialities=astrologer.specialities,
        languages=astrologer.languages,
        experience_years=astrologer.experience_years,
        rate_per_minute=astrologer.rate_per_minute,
        rating_avg=astrologer.rating_avg,
        review_count=astrologer.review_count,
        is_online=astrologer.is_online,
        is_busy=astrologer.is_busy,
        is_enrolled_free_chat=astrologer.is_enrolled_free_chat,
        is_following=is_following,
        follower_count=follower_count,
    )


async def follow_astrologer(db: AsyncSession, user_id: UUID, astrologer_id: UUID) -> FollowStatusOut:
    astrologer = await db.get(Astrologer, astrologer_id)
    if not astrologer or not astrologer.is_active:
        raise AppException(code="ASTROLOGER_NOT_FOUND", message="Astrologer not found", status_code=404)

    existing = (
        await db.execute(
            select(AstrologerFollow).where(
                AstrologerFollow.user_id == user_id,
                AstrologerFollow.astrologer_id == astrologer_id,
            )
        )
    ).scalar_one_or_none()
    if existing is None:
        db.add(AstrologerFollow(user_id=user_id, astrologer_id=astrologer_id))
        await db.commit()

    count = int(
        (
            await db.execute(
                select(func.count())
                .select_from(AstrologerFollow)
                .where(AstrologerFollow.astrologer_id == astrologer_id)
            )
        ).scalar_one()
    )
    return FollowStatusOut(astrologer_id=astrologer_id, following=True, follower_count=count)


async def unfollow_astrologer(db: AsyncSession, user_id: UUID, astrologer_id: UUID) -> FollowStatusOut:
    existing = (
        await db.execute(
            select(AstrologerFollow).where(
                AstrologerFollow.user_id == user_id,
                AstrologerFollow.astrologer_id == astrologer_id,
            )
        )
    ).scalar_one_or_none()
    if existing is not None:
        await db.delete(existing)
        await db.commit()

    count = int(
        (
            await db.execute(
                select(func.count())
                .select_from(AstrologerFollow)
                .where(AstrologerFollow.astrologer_id == astrologer_id)
            )
        ).scalar_one()
    )
    return FollowStatusOut(astrologer_id=astrologer_id, following=False, follower_count=count)


async def list_followed_astrologers(
    db: AsyncSession,
    user_id: UUID,
    pagination: PaginationParams,
) -> PaginatedResponse:
    total = int(
        (
            await db.execute(
                select(func.count())
                .select_from(AstrologerFollow)
                .where(AstrologerFollow.user_id == user_id)
            )
        ).scalar_one()
    )
    rows = list(
        (
            await db.execute(
                select(Astrologer)
                .join(AstrologerFollow, AstrologerFollow.astrologer_id == Astrologer.id)
                .where(AstrologerFollow.user_id == user_id, Astrologer.is_active.is_(True))
                .order_by(AstrologerFollow.created_at.desc())
                .offset(pagination.offset)
                .limit(pagination.page_size)
            )
        )
        .scalars()
        .all()
    )
    return PaginatedResponse(items=rows, total=total, page=pagination.page, page_size=pagination.page_size)


async def join_queue(
    db: AsyncSession,
    user_id: UUID,
    astrologer_id: UUID,
    mode: str,
) -> QueueStatusOut:
    astrologer = await db.get(Astrologer, astrologer_id)
    if not astrologer or not astrologer.is_active:
        raise AppException(code="ASTROLOGER_NOT_FOUND", message="Astrologer not found", status_code=404)
    if not astrologer.is_online:
        raise AppException(code="ASTROLOGER_OFFLINE", message="Astrologer is currently offline", status_code=409)
    if not astrologer.is_busy:
        raise AppException(
            code="ASTROLOGER_AVAILABLE",
            message="Astrologer is available now; no need to join a queue",
            status_code=409,
        )

    existing = (
        await db.execute(
            select(AstrologerQueueEntry).where(
                AstrologerQueueEntry.user_id == user_id,
                AstrologerQueueEntry.astrologer_id == astrologer_id,
                AstrologerQueueEntry.status == "waiting",
            )
        )
    ).scalar_one_or_none()
    if existing is None:
        existing = AstrologerQueueEntry(
            user_id=user_id,
            astrologer_id=astrologer_id,
            mode=mode,
            status="waiting",
        )
        db.add(existing)
        await db.commit()
        await db.refresh(existing)

    return await get_queue_status(db, user_id, astrologer_id)


async def get_queue_status(db: AsyncSession, user_id: UUID, astrologer_id: UUID) -> QueueStatusOut:
    entry = (
        await db.execute(
            select(AstrologerQueueEntry).where(
                AstrologerQueueEntry.user_id == user_id,
                AstrologerQueueEntry.astrologer_id == astrologer_id,
                AstrologerQueueEntry.status == "waiting",
            )
        )
    ).scalar_one_or_none()
    if entry is None:
        return QueueStatusOut(astrologer_id=astrologer_id, in_queue=False)

    ahead = int(
        (
            await db.execute(
                select(func.count())
                .select_from(AstrologerQueueEntry)
                .where(
                    AstrologerQueueEntry.astrologer_id == astrologer_id,
                    AstrologerQueueEntry.status == "waiting",
                    AstrologerQueueEntry.created_at <= entry.created_at,
                )
            )
        ).scalar_one()
    )
    position = max(1, ahead)
    return QueueStatusOut(
        astrologer_id=astrologer_id,
        in_queue=True,
        mode=entry.mode,
        position=position,
        estimated_wait_minutes=position * 5,
    )


async def leave_queue(db: AsyncSession, user_id: UUID, astrologer_id: UUID) -> QueueStatusOut:
    entry = (
        await db.execute(
            select(AstrologerQueueEntry).where(
                AstrologerQueueEntry.user_id == user_id,
                AstrologerQueueEntry.astrologer_id == astrologer_id,
                AstrologerQueueEntry.status == "waiting",
            )
        )
    ).scalar_one_or_none()
    if entry is not None:
        entry.status = "cancelled"
        await db.commit()
    return QueueStatusOut(astrologer_id=astrologer_id, in_queue=False)
