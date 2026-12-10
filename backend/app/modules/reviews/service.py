from datetime import UTC, datetime, timedelta
from uuid import UUID

from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.exceptions import AppException
from app.core.pagination import PaginatedResponse, PaginationParams
from app.modules.astrologers.models import Astrologer
from app.modules.auth.models import User
from app.modules.consultations.models import Consultation
from app.modules.reviews.models import AstrologerReview
from app.modules.reviews.schemas import CreateReviewRequest, ReviewOut, UpdateReviewRequest

REVIEW_EDIT_WINDOW_HOURS = 24


def extract_first_name(full_name: str | None) -> str:
    """Return user's first name only for public review display (FR-58)."""
    if not full_name or not full_name.strip():
        return "Seeker"
    return full_name.strip().split()[0]


def _to_review_out(review: AstrologerReview, first_name: str) -> ReviewOut:
    return ReviewOut(
        id=review.id,
        consultation_id=review.consultation_id,
        astrologer_id=review.astrologer_id,
        reviewer_first_name=first_name,
        rating=review.rating,
        tags=review.tags,
        comment=review.comment,
        astrologer_reply=review.astrologer_reply,
        replied_at=review.replied_at,
        created_at=review.created_at,
        updated_at=review.updated_at,
    )


async def recalculate_astrologer_rating(db: AsyncSession, astrologer_id: UUID) -> None:
    """Recalculate astrologer's average rating & count across visible reviews (FR-59)."""
    row = (
        await db.execute(
            select(
                func.count(AstrologerReview.id),
                func.avg(AstrologerReview.rating),
            ).where(
                AstrologerReview.astrologer_id == astrologer_id,
                AstrologerReview.is_hidden.is_(False),
            )
        )
    ).one()
    count = int(row[0] or 0)
    avg_rating = round(float(row[1]), 2) if row[1] is not None else 5.0

    astrologer = await db.get(Astrologer, astrologer_id)
    if astrologer:
        astrologer.review_count = count
        astrologer.rating_avg = avg_rating


async def create_review(
    db: AsyncSession,
    user: User,
    payload: CreateReviewRequest,
) -> ReviewOut:
    """Create a 1-to-5 star review for a completed consultation (FR-55 to FR-57)."""
    consultation = await db.get(Consultation, payload.consultation_id)
    if not consultation:
        raise AppException(code="CONSULTATION_NOT_FOUND", message="Consultation not found", status_code=404)
    if consultation.user_id != user.id:
        raise AppException(code="FORBIDDEN", message="Not authorized for this consultation", status_code=403)
    if consultation.status != "completed" or not consultation.astrologer_id:
        raise AppException(
            code="REVIEW_NOT_ALLOWED",
            message="Only completed consultations can be reviewed",
            status_code=409,
        )

    existing = (
        await db.execute(
            select(AstrologerReview).where(AstrologerReview.consultation_id == consultation.id)
        )
    ).scalar_one_or_none()
    if existing:
        raise AppException(
            code="REVIEW_ALREADY_EXISTS",
            message="You have already reviewed this consultation",
            status_code=409,
        )

    review = AstrologerReview(
        consultation_id=consultation.id,
        user_id=user.id,
        astrologer_id=consultation.astrologer_id,
        rating=payload.rating,
        tags=list(dict.fromkeys(payload.tags)),
        comment=payload.comment,
    )
    db.add(review)
    await db.flush()
    await recalculate_astrologer_rating(db, consultation.astrologer_id)
    await db.commit()
    await db.refresh(review)
    return _to_review_out(review, extract_first_name(user.full_name))


async def update_review(
    db: AsyncSession,
    user: User,
    review_id: UUID,
    payload: UpdateReviewRequest,
) -> ReviewOut:
    """Edit own review within 24 hours of creation (FR-57)."""
    review = await db.get(AstrologerReview, review_id)
    if not review:
        raise AppException(code="REVIEW_NOT_FOUND", message="Review not found", status_code=404)
    if review.user_id != user.id:
        raise AppException(code="FORBIDDEN", message="Not authorized to edit this review", status_code=403)

    now = datetime.now(UTC)
    if now - review.created_at > timedelta(hours=REVIEW_EDIT_WINDOW_HOURS):
        raise AppException(
            code="EDIT_WINDOW_EXPIRED",
            message="Reviews can only be edited within 24 hours of submission",
            status_code=409,
        )

    updates = payload.model_dump(exclude_unset=True)
    if "tags" in updates and updates["tags"] is not None:
        updates["tags"] = list(dict.fromkeys(updates["tags"]))
    for k, v in updates.items():
        setattr(review, k, v)

    await db.flush()
    await recalculate_astrologer_rating(db, review.astrologer_id)
    await db.commit()
    await db.refresh(review)
    return _to_review_out(review, extract_first_name(user.full_name))


async def list_astrologer_reviews(
    db: AsyncSession,
    astrologer_id: UUID,
    pagination: PaginationParams,
) -> PaginatedResponse:
    """List visible reviews for an astrologer profile with first name only (FR-58)."""
    filters = [
        AstrologerReview.astrologer_id == astrologer_id,
        AstrologerReview.is_hidden.is_(False),
    ]
    total = int(
        (await db.execute(select(func.count()).select_from(AstrologerReview).where(*filters))).scalar_one()
    )
    rows = (
        await db.execute(
            select(AstrologerReview, User.full_name)
            .join(User, User.id == AstrologerReview.user_id)
            .where(*filters)
            .order_by(AstrologerReview.created_at.desc())
            .offset(pagination.offset)
            .limit(pagination.page_size)
        )
    ).all()

    items = [_to_review_out(review, extract_first_name(full_name)) for review, full_name in rows]
    return PaginatedResponse(
        items=items,
        total=total,
        page=pagination.page,
        page_size=pagination.page_size,
    )
