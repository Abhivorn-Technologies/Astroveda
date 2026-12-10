# Import Base and every module's models.py here so Alembic autogenerate detects them.
from app.db.mixins import Base  # noqa: F401
from app.modules.admin.models import AdminAuditLog, AdminRefreshToken, AdminUser, SystemSetting  # noqa: F401
from app.modules.astrologers.models import (  # noqa: F401
    Astrologer,
    AstrologerFollow,
    AstrologerQueueEntry,
)
from app.modules.auth.models import OtpChallenge, PhoneEntitlement, RefreshToken, User  # noqa: F401
from app.modules.consultations.models import ChatMessage, Consultation, ConsultationCategory  # noqa: F401
from app.modules.home.models import PromotionalBanner  # noqa: F401
from app.modules.notifications.models import AppNotification  # noqa: F401
from app.modules.poojas.models import PoojaBooking, PoojaItem  # noqa: F401
from app.modules.reviews.models import AstrologerReview  # noqa: F401
from app.modules.store.models import (  # noqa: F401
    CartItem,
    Coupon,
    StoreOrder,
    StoreOrderItem,
    StoreProduct,
    UserAddress,
)
from app.modules.support.models import (  # noqa: F401
    LegalPage,
    SupportFaq,
    SupportMessage,
    SupportTicket,
)
from app.modules.videos.models import (  # noqa: F401
    AstrologerReferralCommission,
    SubscriptionPlan,
    UserSubscription,
    VideoItem,
)
from app.modules.wallet.models import Wallet, WalletTransaction  # noqa: F401
