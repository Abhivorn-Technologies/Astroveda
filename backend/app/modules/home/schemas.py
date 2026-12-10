from uuid import UUID

from pydantic import BaseModel

from app.modules.astrologers.schemas import UserAstrologerListOut
from app.modules.consultations.schemas import ConsultationCategoryOut
from app.modules.poojas.schemas import PoojaListOut
from app.modules.store.schemas import StoreProductOut
from app.modules.videos.schemas import VideoListOut


class BannerOut(BaseModel):
    id: UUID
    title: str
    subtitle: str | None = None
    image_url: str
    deep_link: str | None = None
    cta_text: str | None = None
    display_order: int

    model_config = {"from_attributes": True}


class HomeDashboardOut(BaseModel):
    """User Home Dashboard feed (FR-22, FR-24, FR-25, FR-26)."""

    greeting_name: str
    wallet_balance: float
    free_chat_eligible: bool
    quick_links: list[str]
    banners: list[BannerOut]
    categories: list[ConsultationCategoryOut]
    online_astrologers: list[UserAstrologerListOut]
    featured_products: list[StoreProductOut]
    featured_videos: list[VideoListOut]


class GlobalSearchOut(BaseModel):
    """Unified search across astrologers, categories, poojas, and store products (FR-23)."""

    query: str
    astrologers: list[UserAstrologerListOut]
    categories: list[ConsultationCategoryOut]
    poojas: list[PoojaListOut]
    products: list[StoreProductOut]
