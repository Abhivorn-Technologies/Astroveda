from fastapi import APIRouter, Depends, Request
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.security import get_current_active_user
from app.db.session import get_db
from app.modules.auth import service
from app.modules.auth.models import User
from app.modules.auth.schemas import (
    AuthTokensResponse,
    RefreshTokenRequest,
    SendOtpRequest,
    SendOtpResponse,
    UserAuthOut,
    VerifyOtpRequest,
)

router = APIRouter(prefix="/auth", tags=["Auth"])


def _extract_client_ip(request: Request) -> str | None:
    forwarded = request.headers.get("x-forwarded-for")
    if forwarded:
        return forwarded.split(",")[0].strip()
    return request.client.host if request.client else None


@router.post("/otp/send", response_model=SendOtpResponse)
async def send_otp(
    payload: SendOtpRequest,
    request: Request,
    db: AsyncSession = Depends(get_db),
):
    return await service.send_otp(
        db,
        payload.phone,
        payload.accepted_terms,
        client_ip=_extract_client_ip(request),
    )


@router.post("/otp/verify", response_model=AuthTokensResponse)
async def verify_otp(
    payload: VerifyOtpRequest,
    request: Request,
    db: AsyncSession = Depends(get_db),
):
    return await service.verify_otp(
        db,
        payload.phone,
        payload.otp,
        client_ip=_extract_client_ip(request),
        user_agent=request.headers.get("user-agent"),
    )


@router.post("/refresh", response_model=AuthTokensResponse)
async def refresh_token(
    payload: RefreshTokenRequest,
    request: Request,
    db: AsyncSession = Depends(get_db),
):
    return await service.refresh_access_token(
        db,
        payload.refresh_token,
        client_ip=_extract_client_ip(request),
        user_agent=request.headers.get("user-agent"),
    )


@router.post("/logout")
async def logout(
    payload: RefreshTokenRequest,
    db: AsyncSession = Depends(get_db),
) -> dict[str, str]:
    await service.logout(db, payload.refresh_token)
    return {"message": "Logged out"}


@router.post("/logout-all")
async def logout_all(
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db),
) -> dict[str, str]:
    await service.logout_all(db, current_user.id)
    return {"message": "Logged out from all devices"}


@router.get("/me", response_model=UserAuthOut)
async def get_me(current_user: User = Depends(get_current_active_user)):
    return current_user
