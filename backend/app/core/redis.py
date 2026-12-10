import logging

import redis.asyncio as aioredis
from redis.exceptions import RedisError

from app.core.config import settings

logger = logging.getLogger(__name__)

_redis_client: aioredis.Redis | None = None


def get_redis() -> aioredis.Redis:
    global _redis_client
    if _redis_client is None:
        _redis_client = aioredis.from_url(
            settings.REDIS_URL,
            encoding="utf-8",
            decode_responses=True,
            socket_connect_timeout=2,
            socket_timeout=2,
        )
    return _redis_client


async def safe_redis_incr_with_ttl(key: str, ttl_seconds: int) -> int | None:
    """Increment a Redis rate-limit key with TTL, returning None if Redis is unavailable."""
    try:
        client = get_redis()
        pipe = client.pipeline()
        pipe.incr(key)
        pipe.expire(key, ttl_seconds, nx=True)
        count, _ = await pipe.execute()
        return int(count)
    except (RedisError, OSError, TimeoutError) as exc:
        logger.warning("Redis unavailable for rate limiting (%s): %s", key, exc)
        return None
