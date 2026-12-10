from sqlalchemy import String, cast, or_, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.modules.astrologers.models import Astrologer
from app.modules.auth.models import PhoneEntitlement, User
from app.modules.auth.service import _hmac_hash
from app.modules.consultations.models import ConsultationCategory
from app.modules.home.models import PromotionalBanner
from app.modules.home.schemas import GlobalSearchOut, HomeDashboardOut
from app.modules.poojas.models import PoojaItem
from app.modules.store.models import StoreProduct
from app.modules.store.service import to_product_out
from app.modules.videos.models import VideoItem
from app.modules.videos.service import _to_video_list_out, has_active_subscription
from app.modules.wallet.service import get_or_create_wallet


async def get_home_dashboard(db: AsyncSession, user: User) -> HomeDashboardOut:
    """Aggregate Home Dashboard feed for the User App (FR-22, FR-24 to FR-26)."""
    wallet = await get_or_create_wallet(db, user.id)
    entitlement = await db.get(PhoneEntitlement, _hmac_hash(user.phone))
    free_chat_eligible = (
        user.is_onboarded
        and not user.free_chat_used
        and not (entitlement and entitlement.free_chat_used_at is not None)
    )

    banners = list(
        (
            await db.execute(
                select(PromotionalBanner)
                .where(PromotionalBanner.is_active.is_(True))
                .order_by(PromotionalBanner.display_order.asc(), PromotionalBanner.created_at.desc())
                .limit(10)
            )
        )
        .scalars()
        .all()
    )

    categories = list(
        (
            await db.execute(
                select(ConsultationCategory)
                .where(ConsultationCategory.is_active.is_(True))
                .order_by(ConsultationCategory.display_order.asc())
                .limit(12)
            )
        )
        .scalars()
        .all()
    )

    astrologers = list(
        (
            await db.execute(
                select(Astrologer)
                .where(Astrologer.is_active.is_(True), Astrologer.is_online.is_(True))
                .order_by(Astrologer.is_busy.asc(), Astrologer.rating_avg.desc())
                .limit(10)
            )
        )
        .scalars()
        .all()
    )

    products = list(
        (
            await db.execute(
                select(StoreProduct)
                .where(StoreProduct.is_active.is_(True), StoreProduct.is_bestseller.is_(True))
                .order_by(StoreProduct.created_at.desc())
                .limit(10)
            )
        )
        .scalars()
        .all()
    )

    videos = list(
        (
            await db.execute(
                select(VideoItem)
                .where(VideoItem.is_active.is_(True), VideoItem.is_featured.is_(True))
                .order_by(VideoItem.created_at.desc())
                .limit(10)
            )
        )
        .scalars()
        .all()
    )
    subscribed = await has_active_subscription(db, user.id)

    return HomeDashboardOut(
        greeting_name=user.full_name or "Seeker",
        wallet_balance=float(wallet.balance),
        free_chat_eligible=free_chat_eligible,
        quick_links=["Daily Horoscope", "Free Kundli", "Store", "Categories"],
        banners=banners,
        categories=categories,
        online_astrologers=astrologers,
        featured_products=[to_product_out(p) for p in products],
        featured_videos=[_to_video_list_out(v, user.language, subscribed) for v in videos],
    )


async def search_home(db: AsyncSession, q: str) -> GlobalSearchOut:
    """Unified search across astrologers, categories, poojas, and store products (FR-23)."""
    cleaned = q.strip()
    term = f"%{cleaned}%"

    astrologers = list(
        (
            await db.execute(
                select(Astrologer)
                .where(
                    Astrologer.is_active.is_(True),
                    or_(
                        Astrologer.name.ilike(term),
                        cast(Astrologer.specialities, String).ilike(term),
                    ),
                )
                .order_by(Astrologer.is_online.desc(), Astrologer.rating_avg.desc())
                .limit(10)
            )
        )
        .scalars()
        .all()
    )

    categories = list(
        (
            await db.execute(
                select(ConsultationCategory)
                .where(
                    ConsultationCategory.is_active.is_(True),
                    or_(
                        ConsultationCategory.name.ilike(term),
                        ConsultationCategory.description.ilike(term),
                    ),
                )
                .limit(10)
            )
        )
        .scalars()
        .all()
    )

    poojas = list(
        (
            await db.execute(
                select(PoojaItem)
                .where(
                    PoojaItem.is_active.is_(True),
                    or_(PoojaItem.name.ilike(term), PoojaItem.category.ilike(term)),
                )
                .limit(10)
            )
        )
        .scalars()
        .all()
    )

    products = list(
        (
            await db.execute(
                select(StoreProduct)
                .where(
                    StoreProduct.is_active.is_(True),
                    or_(StoreProduct.name.ilike(term), StoreProduct.category.ilike(term)),
                )
                .limit(10)
            )
        )
        .scalars()
        .all()
    )

    return GlobalSearchOut(
        query=cleaned,
        astrologers=astrologers,
        categories=categories,
        poojas=poojas,
        products=[to_product_out(p) for p in products],
    )
