from uuid import UUID

from fastapi import APIRouter, Depends, Query
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.pagination import PaginationParams
from app.core.security import get_current_active_user
from app.db.session import get_db
from app.modules.auth.models import User
from app.modules.support import service
from app.modules.support.schemas import (
    LegalPageOut,
    SupportInfoOut,
    SupportMessageCreateRequest,
    SupportTicketCreateRequest,
    SupportTicketDetailOut,
    SupportTicketListOut,
)

support_router = APIRouter(prefix="/support", tags=["Help & Support"])
legal_router = APIRouter(prefix="/legal", tags=["Legal Pages"])


@support_router.get("/info", response_model=SupportInfoOut)
async def get_support_info(
    category: str | None = Query(default=None),
    _: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db),
):
    return await service.get_support_info(db, category=category)


@support_router.post("/tickets", response_model=SupportTicketDetailOut, status_code=201)
async def create_support_ticket(
    payload: SupportTicketCreateRequest,
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db),
):
    return await service.create_support_ticket(db, current_user.id, payload)


@support_router.get("/tickets", response_model=SupportTicketListOut)
async def list_my_support_tickets(
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db),
):
    return await service.list_user_tickets(
        db, current_user.id, PaginationParams(page=page, page_size=page_size)
    )


@support_router.get("/tickets/{ticket_id}", response_model=SupportTicketDetailOut)
async def get_my_support_ticket(
    ticket_id: UUID,
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db),
):
    return await service.get_user_ticket_detail(db, current_user.id, ticket_id)


@support_router.post("/tickets/{ticket_id}/messages", response_model=SupportTicketDetailOut)
async def send_support_ticket_message(
    ticket_id: UUID,
    payload: SupportMessageCreateRequest,
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db),
):
    return await service.add_user_ticket_message(db, current_user.id, ticket_id, payload)


@legal_router.get("", response_model=list[LegalPageOut])
async def list_legal_pages(
    db: AsyncSession = Depends(get_db),
):
    return await service.list_legal_pages(db)


@legal_router.get("/{slug}", response_model=LegalPageOut)
async def get_legal_page(
    slug: str,
    db: AsyncSession = Depends(get_db),
):
    return await service.get_legal_page(db, slug)
