#!/bin/sh
set -e

echo "Waiting for PostgreSQL database to become reachable..."
python - <<'PY'
import asyncio
import os
import ssl
import sys
import time

import asyncpg
from app.core.config import settings


async def check_db() -> None:
    dsn = settings.async_database_url.replace("postgresql+asyncpg://", "postgresql://", 1)
    ssl_ctx = ssl.create_default_context() if settings.database_ssl_required else None
    conn = await asyncpg.connect(dsn=dsn, ssl=ssl_ctx, timeout=5)
    try:
        await conn.execute("SELECT 1")
    finally:
        await conn.close()


max_attempts = int(os.getenv("DB_WAIT_MAX_ATTEMPTS", "30"))
delay_seconds = float(os.getenv("DB_WAIT_DELAY_SECONDS", "2"))

for attempt in range(1, max_attempts + 1):
    try:
        asyncio.run(check_db())
        print("Database is ready.")
        sys.exit(0)
    except Exception as exc:
        print(f"Database not ready (attempt {attempt}/{max_attempts}): {exc}")
        time.sleep(delay_seconds)

print("Timed out waiting for database.", file=sys.stderr)
sys.exit(1)
PY

if [ "${RUN_MIGRATIONS:-true}" = "true" ]; then
    echo "Running Alembic migrations..."
    alembic upgrade head
fi

exec "$@"
