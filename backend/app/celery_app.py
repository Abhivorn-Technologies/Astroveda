import os
import ssl

from celery import Celery

from app.core.config import settings

BROKER_URL = os.getenv("CELERY_BROKER_URL") or settings.REDIS_URL
RESULT_BACKEND = os.getenv("CELERY_RESULT_BACKEND") or settings.REDIS_URL

celery_app = Celery(
    "astroveda",
    broker=BROKER_URL,
    backend=RESULT_BACKEND,
)

ssl_options = {"ssl_cert_reqs": ssl.CERT_REQUIRED}

celery_app.conf.update(
    task_serializer="json",
    accept_content=["json"],
    result_serializer="json",
    timezone="UTC",
    enable_utc=True,
    task_track_started=True,
    task_acks_late=True,
    worker_prefetch_multiplier=1,
    broker_connection_retry_on_startup=True,
    beat_schedule={},
    **({"broker_use_ssl": ssl_options} if BROKER_URL.startswith("rediss://") else {}),
    **({"redis_backend_use_ssl": ssl_options} if RESULT_BACKEND.startswith("rediss://") else {}),
)

celery_app.autodiscover_tasks(
    [
        "app.modules.admin",
        "app.modules.astrologers",
        "app.modules.auth",
        "app.modules.consultations",
        "app.modules.home",
        "app.modules.notifications",
        "app.modules.poojas",
        "app.modules.reviews",
        "app.modules.store",
        "app.modules.support",
        "app.modules.users",
        "app.modules.videos",
        "app.modules.wallet",
        "app.modules.webhooks",
    ]
)


@celery_app.task(name="app.celery_app.health_ping")
def health_ping() -> str:
    """Minimal task for verifying worker execution."""
    return "pong"
