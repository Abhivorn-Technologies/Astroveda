from fastapi import APIRouter, Depends, Query
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.security import get_current_active_user
from app.db.session import get_db
from app.modules.auth.models import User
from app.modules.home import service
from app.modules.home.schemas import GlobalSearchOut, HomeDashboardOut

router = APIRouter(tags=["Home & Search"])


@router.get("/home", response_model=HomeDashboardOut)
async def get_home_dashboard(
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db),
):
    return await service.get_home_dashboard(db, current_user)


@router.get("/search", response_model=GlobalSearchOut)
async def global_search(
    q: str = Query(..., min_length=1, max_length=100),
    _: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db),
):
    return await service.search_home(db, q)
