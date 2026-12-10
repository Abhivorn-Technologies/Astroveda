from fastapi import Depends, HTTPException, status
from fastapi.security import (
    HTTPAuthorizationCredentials,
    HTTPBasic,
    HTTPBasicCredentials,
)
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import settings
from app.core.security import bearer_scheme, decode_token, verify_password
from app.db.session import get_db
from app.modules.admin.models import AdminUser

basic_scheme = HTTPBasic(auto_error=False)


async def require_super_admin_docs(
    bearer: HTTPAuthorizationCredentials | None = Depends(bearer_scheme),
    basic: HTTPBasicCredentials | None = Depends(basic_scheme),
    db: AsyncSession = Depends(get_db),
) -> None:
    """Restrict Swagger/ReDoc/OpenAPI to authenticated super_admin users only."""
    if bearer is not None:
        payload = decode_token(bearer.credentials, settings.ADMIN_JWT_SECRET_KEY, audience="admin")
        if payload.get("role") != "super_admin":
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Super Admin access required for API docs",
            )
        return

    if basic is not None:
        result = await db.execute(
            select(AdminUser).where(AdminUser.email == basic.username.lower().strip())
        )
        admin = result.scalar_one_or_none()
        if not admin or not admin.is_active or not verify_password(basic.password, admin.password_hash):
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Invalid Super Admin credentials",
                headers={"WWW-Authenticate": 'Basic realm="Astroveda Docs"'},
            )
        if admin.role != "super_admin":
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Super Admin access required for API docs",
            )
        return

    raise HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="Super Admin authentication required",
        headers={"WWW-Authenticate": 'Basic realm="Astroveda Docs"'},
    )
