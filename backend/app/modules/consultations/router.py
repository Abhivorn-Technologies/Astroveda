import asyncio
from collections import defaultdict
from datetime import UTC, datetime
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Query, WebSocket, WebSocketDisconnect
from sqlalchemy import update
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import settings
from app.core.exceptions import AppException
from app.core.pagination import PaginatedResponse, PaginationParams
from app.core.security import decode_token, get_current_active_user
from app.db.session import AsyncSessionLocal, get_db
from app.modules.auth.models import User
from app.modules.consultations import service
from app.modules.consultations.models import ChatMessage, Consultation
from app.modules.consultations.schemas import (
    CategoryStartRequest,
    ChatMessageOut,
    ConsultationCategoryOut,
    ConsultationOut,
    FreeChatEligibilityOut,
    PerMinuteStartRequest,
    SendMessageRequest,
)

router = APIRouter(prefix="/consultations", tags=["Consultations"])


class _RoomManager:
    def __init__(self) -> None:
        self._rooms: dict[UUID, set[WebSocket]] = defaultdict(set)

    async def connect(self, consultation_id: UUID, ws: WebSocket) -> None:
        await ws.accept()
        self._rooms[consultation_id].add(ws)

    def disconnect(self, consultation_id: UUID, ws: WebSocket) -> None:
        self._rooms[consultation_id].discard(ws)
        if not self._rooms[consultation_id]:
            self._rooms.pop(consultation_id, None)

    async def broadcast(self, consultation_id: UUID, payload: dict) -> None:
        dead: list[WebSocket] = []
        for ws in list(self._rooms.get(consultation_id, ())):
            try:
                await ws.send_json(payload)
            except (WebSocketDisconnect, RuntimeError, OSError):
                dead.append(ws)
        for ws in dead:
            self.disconnect(consultation_id, ws)


room_manager = _RoomManager()


@router.get("/categories", response_model=list[ConsultationCategoryOut])
async def list_categories(
    _: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db),
):
    return await service.list_active_categories(db)


@router.get("/free-chat/eligibility", response_model=FreeChatEligibilityOut)
async def check_free_chat_eligibility(
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db),
):
    return await service.get_free_chat_eligibility(db, current_user)


@router.post("/free-chat/start", response_model=ConsultationOut, status_code=201)
async def start_free_chat(
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db),
):
    return await service.start_free_chat(db, current_user.id)


@router.post("/category/start", response_model=ConsultationOut, status_code=201)
async def start_category_consultation(
    payload: CategoryStartRequest,
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db),
):
    return await service.start_category_consultation(db, current_user.id, payload)


@router.post("/per-minute/start", response_model=ConsultationOut, status_code=201)
async def start_per_minute_consultation(
    payload: PerMinuteStartRequest,
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db),
):
    return await service.start_per_minute_consultation(db, current_user.id, payload)


@router.get("", response_model=PaginatedResponse[ConsultationOut])
async def list_consultations(
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db),
):
    return await service.list_user_consultations(
        db, current_user.id, PaginationParams(page=page, page_size=page_size)
    )


@router.get("/{consultation_id}", response_model=ConsultationOut)
async def get_consultation(
    consultation_id: UUID,
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db),
):
    return await service.get_user_consultation(db, consultation_id, current_user.id)


@router.post("/{consultation_id}/accept", response_model=ConsultationOut)
async def accept_consultation(
    consultation_id: UUID,
    db: AsyncSession = Depends(get_db),
):
    out = await service.accept_consultation(db, consultation_id)
    await room_manager.broadcast(
        consultation_id,
        {"type": "session_started", "remaining_seconds": out.remaining_seconds},
    )
    return out


@router.post("/{consultation_id}/end", response_model=ConsultationOut)
async def end_consultation(
    consultation_id: UUID,
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db),
):
    out = await service.end_consultation(db, consultation_id, requester_user_id=current_user.id)
    await room_manager.broadcast(
        consultation_id,
        {
            "type": "session_ended",
            "status": out.status,
            "prompt_recharge": out.prompt_recharge,
        },
    )
    return out


@router.get("/{consultation_id}/messages", response_model=list[ChatMessageOut])
async def get_messages(
    consultation_id: UUID,
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db),
):
    return await service.list_messages(db, consultation_id, current_user.id)


@router.post("/{consultation_id}/messages", response_model=ChatMessageOut, status_code=201)
async def post_message(
    consultation_id: UUID,
    payload: SendMessageRequest,
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db),
):
    msg = await service.send_user_message(db, consultation_id, current_user.id, payload.content)
    msg_out = ChatMessageOut.model_validate(msg)
    await room_manager.broadcast(
        consultation_id,
        {"type": "message", "data": msg_out.model_dump(mode="json")},
    )
    return msg_out


async def _timer_loop(consultation_id: UUID, ws: WebSocket) -> None:
    """Push remaining_seconds, low-balance warning, and auto-lock chat at 0:00 (FR-16, FR-39, FR-53)."""
    warned_low_balance = False
    while True:
        await asyncio.sleep(1)
        async with AsyncSessionLocal() as db:
            consultation = await db.get(Consultation, consultation_id)
            if not consultation:
                break
            changed = await service.sync_consultation_timeouts(db, consultation)
            if consultation.status == "active":
                rem = service.compute_remaining_seconds(consultation, datetime.now(UTC))
                await ws.send_json({"type": "timer_tick", "remaining_seconds": rem})
                if (
                    not warned_low_balance
                    and consultation.consultation_type == "per_minute"
                    and rem <= 60
                ):
                    warned_low_balance = True
                    await ws.send_json({"type": "low_balance_warning", "remaining_seconds": rem})
            elif changed or consultation.status in ("completed", "no_answer", "dropped_early", "cancelled"):
                await ws.send_json(
                    {
                        "type": "session_ended",
                        "status": consultation.status,
                        "prompt_recharge": consultation.free_chat_consumed and consultation.status == "completed",
                    }
                )
                break


@router.websocket("/{consultation_id}/ws")
async def consultation_websocket(
    websocket: WebSocket,
    consultation_id: UUID,
    token: str = Query(...),
):
    try:
        payload = decode_token(token, settings.JWT_SECRET_KEY, audience="user")
        user_id = UUID(str(payload["sub"]))
    except (HTTPException, ValueError):
        await websocket.close(code=1008)
        return

    async with AsyncSessionLocal() as db:
        user = await db.get(User, user_id)
        consultation = await db.get(Consultation, consultation_id)
        if not user or user.is_blocked or not consultation or consultation.user_id != user_id:
            await websocket.close(code=1008)
            return

    await room_manager.connect(consultation_id, websocket)
    timer_task = asyncio.create_task(_timer_loop(consultation_id, websocket))
    try:
        while True:
            event = await websocket.receive_json()
            ev_type = event.get("type")
            if ev_type == "typing":
                await room_manager.broadcast(
                    consultation_id,
                    {"type": "typing", "sender_role": "user", "is_typing": bool(event.get("is_typing", True))},
                )
            elif ev_type == "read":
                async with AsyncSessionLocal() as db:
                    await db.execute(
                        update(ChatMessage)
                        .where(
                            ChatMessage.consultation_id == consultation_id,
                            ChatMessage.sender_role != "user",
                            ChatMessage.is_read.is_(False),
                        )
                        .values(is_read=True)
                    )
                    await db.commit()
                await room_manager.broadcast(consultation_id, {"type": "read", "reader_role": "user"})
            elif ev_type == "message":
                content = str(event.get("content", "")).strip()
                if not content:
                    continue
                async with AsyncSessionLocal() as db:
                    try:
                        msg = await service.send_user_message(db, consultation_id, user_id, content)
                        msg_out = ChatMessageOut.model_validate(msg)
                        await room_manager.broadcast(
                            consultation_id,
                            {"type": "message", "data": msg_out.model_dump(mode="json")},
                        )
                    except AppException as exc:
                        await websocket.send_json({"type": "error", "code": exc.code, "message": exc.message})
    except WebSocketDisconnect:
        pass
    finally:
        timer_task.cancel()
        room_manager.disconnect(consultation_id, websocket)
