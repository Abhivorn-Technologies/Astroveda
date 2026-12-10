import uuid

from app.modules.home.schemas import BannerOut, GlobalSearchOut, HomeDashboardOut


def test_home_dashboard_and_search_schemas():
    banner = BannerOut(
        id=uuid.uuid4(),
        title="Diwali Muhurat",
        subtitle="Book now",
        image_url="https://cdn.astroveda.com/b1.png",
        deep_link="/categories/muhurtas",
        cta_text="Book",
        display_order=1,
    )
    home = HomeDashboardOut(
        greeting_name="Aarav",
        wallet_balance=500.0,
        free_chat_eligible=True,
        quick_links=["Daily Horoscope", "Free Kundli", "Store", "Categories"],
        banners=[banner],
        categories=[],
        online_astrologers=[],
        featured_products=[],
        featured_videos=[],
    )
    assert home.greeting_name == "Aarav"
    assert len(home.banners) == 1

    search = GlobalSearchOut(
        query="career",
        astrologers=[],
        categories=[],
        poojas=[],
        products=[],
    )
    assert search.query == "career"
