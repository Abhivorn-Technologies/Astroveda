from uuid import UUID

from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.exceptions import AppException
from app.core.pagination import PaginationParams
from app.modules.admin.models import SystemSetting
from app.modules.support.models import LegalPage, SupportFaq, SupportMessage, SupportTicket
from app.modules.support.schemas import (
    FaqOut,
    LegalPageOut,
    SupportContactOut,
    SupportInfoOut,
    SupportMessageCreateRequest,
    SupportMessageOut,
    SupportTicketCreateRequest,
    SupportTicketDetailOut,
    SupportTicketListOut,
    SupportTicketOut,
)

SUPPORT_CONTACT_SETTING_KEY = "support_contact"

DEFAULT_SUPPORT_CONTACT: dict[str, str | None] = {
    "support_phone": "+91 80000 00000",
    "support_email": "support@astroveda.com",
    "support_hours": "Mon-Sun, 9:00 AM - 9:00 PM IST",
    "whatsapp_number": "+91 80000 00000",
}

DEFAULT_LEGAL_PAGES: dict[str, dict[str, str]] = {
    "privacy-policy": {
        "title": "Privacy Policy",
        "version": "1.0",
        "content": (
            "ASTROVEDAS respects your privacy. Your mobile number, profile details, "
            "and birth details are used strictly to provide astrology consultations, "
            "orders, and pooja services. Birth details are shared only with the astrologer "
            "during your active consultation."
        ),
    },
    "terms-of-service": {
        "title": "Terms of Service",
        "version": "1.0",
        "content": (
            "By using ASTROVEDAS, you agree to these Terms of Service. Consultations, "
            "store orders, pooja bookings, and video subscriptions are subject to wallet "
            "and payment gateway terms. Astrology guidance is not a substitute for "
            "medical, legal, or financial advice."
        ),
    },
    "refund-cancellation-policy": {
        "title": "Refund & Cancellation Policy",
        "version": "1.0",
        "content": (
            "Wallet balances are non-withdrawable to bank accounts. Refunds for failed "
            "or missed consultations are credited back to your ASTROVEDAS wallet automatically. "
            "Pooja cancellations at least 24 hours before the scheduled slot receive a full refund."
        ),
    },
}


async def get_support_contact(db: AsyncSession) -> SupportContactOut:
    setting = (
        await db.execute(
            select(SystemSetting).where(SystemSetting.key == SUPPORT_CONTACT_SETTING_KEY)
        )
    ).scalar_one_or_none()
    data = dict(DEFAULT_SUPPORT_CONTACT)
    if setting and isinstance(setting.value, dict):
        for key in DEFAULT_SUPPORT_CONTACT:
            if key in setting.value and setting.value[key] is not None:
                data[key] = str(setting.value[key])
    return SupportContactOut(
        support_phone=str(data["support_phone"]),
        support_email=str(data["support_email"]),
        support_hours=str(data["support_hours"]),
        whatsapp_number=data["whatsapp_number"],
    )


async def get_support_info(
    db: AsyncSession,
    category: str | None = None,
) -> SupportInfoOut:
    contact = await get_support_contact(db)
    stmt = select(SupportFaq).where(SupportFaq.is_active.is_(True))
    if category:
        stmt = stmt.where(SupportFaq.category == category.strip().lower())
    stmt = stmt.order_by(SupportFaq.display_order.asc(), SupportFaq.created_at.asc())
    faqs = list((await db.execute(stmt)).scalars().all())
    return SupportInfoOut(
        contact=contact,
        faqs=[FaqOut.model_validate(item) for item in faqs],
    )


async def create_support_ticket(
    db: AsyncSession,
    user_id: UUID,
    payload: SupportTicketCreateRequest,
) -> SupportTicketDetailOut:
    ticket = SupportTicket(
        user_id=user_id,
        subject=payload.subject.strip(),
        category=payload.category,
        status="open",
        reference_type=payload.reference_type,
        reference_id=payload.reference_id,
    )
    db.add(ticket)
    await db.flush()

    msg = SupportMessage(
        ticket_id=ticket.id,
        sender_type="user",
        sender_id=user_id,
        message=payload.message.strip(),
    )
    db.add(msg)
    await db.commit()
    await db.refresh(ticket)
    await db.refresh(msg)
    return SupportTicketDetailOut(
        id=ticket.id,
        user_id=ticket.user_id,
        subject=ticket.subject,
        category=ticket.category,
        status=ticket.status,
        reference_type=ticket.reference_type,
        reference_id=ticket.reference_id,
        created_at=ticket.created_at,
        updated_at=ticket.updated_at,
        messages=[SupportMessageOut.model_validate(msg)],
    )


async def list_user_tickets(
    db: AsyncSession,
    user_id: UUID,
    pagination: PaginationParams,
) -> SupportTicketListOut:
    total = int(
        (
            await db.execute(
                select(func.count())
                .select_from(SupportTicket)
                .where(SupportTicket.user_id == user_id)
            )
        ).scalar_one()
    )
    items = list(
        (
            await db.execute(
                select(SupportTicket)
                .where(SupportTicket.user_id == user_id)
                .order_by(SupportTicket.updated_at.desc(), SupportTicket.created_at.desc())
                .offset(pagination.offset)
                .limit(pagination.page_size)
            )
        )
        .scalars()
        .all()
    )
    return SupportTicketListOut(
        items=[SupportTicketOut.model_validate(t) for t in items],
        total=total,
        page=pagination.page,
        page_size=pagination.page_size,
    )


async def get_user_ticket_detail(
    db: AsyncSession,
    user_id: UUID,
    ticket_id: UUID,
) -> SupportTicketDetailOut:
    ticket = (
        await db.execute(
            select(SupportTicket).where(
                SupportTicket.id == ticket_id,
                SupportTicket.user_id == user_id,
            )
        )
    ).scalar_one_or_none()
    if ticket is None:
        raise AppException(
            code="SUPPORT_TICKET_NOT_FOUND",
            message="Support ticket not found.",
            status_code=404,
        )
    messages = list(
        (
            await db.execute(
                select(SupportMessage)
                .where(SupportMessage.ticket_id == ticket.id)
                .order_by(SupportMessage.created_at.asc())
            )
        )
        .scalars()
        .all()
    )
    return SupportTicketDetailOut(
        id=ticket.id,
        user_id=ticket.user_id,
        subject=ticket.subject,
        category=ticket.category,
        status=ticket.status,
        reference_type=ticket.reference_type,
        reference_id=ticket.reference_id,
        created_at=ticket.created_at,
        updated_at=ticket.updated_at,
        messages=[SupportMessageOut.model_validate(m) for m in messages],
    )


async def add_user_ticket_message(
    db: AsyncSession,
    user_id: UUID,
    ticket_id: UUID,
    payload: SupportMessageCreateRequest,
) -> SupportTicketDetailOut:
    ticket = (
        await db.execute(
            select(SupportTicket).where(
                SupportTicket.id == ticket_id,
                SupportTicket.user_id == user_id,
            )
        )
    ).scalar_one_or_none()
    if ticket is None:
        raise AppException(
            code="SUPPORT_TICKET_NOT_FOUND",
            message="Support ticket not found.",
            status_code=404,
        )
    if ticket.status == "closed":
        raise AppException(
            code="SUPPORT_TICKET_CLOSED",
            message="This support ticket is closed. Please create a new ticket.",
            status_code=400,
        )
    if ticket.status == "resolved":
        ticket.status = "open"

    msg = SupportMessage(
        ticket_id=ticket.id,
        sender_type="user",
        sender_id=user_id,
        message=payload.message.strip(),
    )
    db.add(msg)
    await db.commit()
    return await get_user_ticket_detail(db, user_id, ticket_id)


async def list_legal_pages(db: AsyncSession) -> list[LegalPageOut]:
    rows = list((await db.execute(select(LegalPage).order_by(LegalPage.slug.asc()))).scalars().all())
    by_slug = {row.slug: row for row in rows}
    result: list[LegalPageOut] = []

    for slug, defaults in DEFAULT_LEGAL_PAGES.items():
        row = by_slug.pop(slug, None)
        if row is not None:
            if row.is_published:
                result.append(LegalPageOut.model_validate(row))
        else:
            result.append(
                LegalPageOut(
                    slug=slug,
                    title=defaults["title"],
                    content=defaults["content"],
                    version=defaults["version"],
                    is_published=True,
                    updated_at=None,
                )
            )

    for row in by_slug.values():
        if row.is_published:
            result.append(LegalPageOut.model_validate(row))
    return result


async def get_legal_page(db: AsyncSession, slug: str) -> LegalPageOut:
    normalized_slug = slug.strip().lower()
    row = (
        await db.execute(select(LegalPage).where(LegalPage.slug == normalized_slug))
    ).scalar_one_or_none()
    if row is not None:
        if not row.is_published:
            raise AppException(code="LEGAL_PAGE_NOT_FOUND", message="Legal page not found.", status_code=404)
        return LegalPageOut.model_validate(row)

    defaults = DEFAULT_LEGAL_PAGES.get(normalized_slug)
    if defaults is None:
        raise AppException(code="LEGAL_PAGE_NOT_FOUND", message="Legal page not found.", status_code=404)
    return LegalPageOut(
        slug=normalized_slug,
        title=defaults["title"],
        content=defaults["content"],
        version=defaults["version"],
        is_published=True,
        updated_at=None,
    )
