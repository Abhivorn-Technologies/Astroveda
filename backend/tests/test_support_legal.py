import uuid
from datetime import UTC, datetime

from app.modules.admin.schemas import (
    AdminFaqCreateRequest,
    AdminLegalPageUpsertRequest,
    AdminSupportContactUpdateRequest,
    AdminSupportTicketReplyRequest,
)
from app.modules.support.schemas import (
    FaqOut,
    LegalPageOut,
    SupportContactOut,
    SupportInfoOut,
    SupportMessageOut,
    SupportTicketCreateRequest,
    SupportTicketDetailOut,
)
from app.modules.support.service import DEFAULT_LEGAL_PAGES, DEFAULT_SUPPORT_CONTACT


def test_support_and_legal_schemas():
    contact = SupportContactOut(**DEFAULT_SUPPORT_CONTACT)
    faq = FaqOut(
        id=uuid.uuid4(),
        question="How do I recharge my wallet?",
        answer="Go to Wallet -> Add Money and pay via UPI, card, or net banking.",
        category="payment",
        display_order=1,
        is_active=True,
        created_at=datetime.now(UTC),
    )
    info = SupportInfoOut(contact=contact, faqs=[faq])
    assert len(info.faqs) == 1
    assert info.contact.support_email == "support@astroveda.com"

    ticket_req = SupportTicketCreateRequest(
        subject="Payment debited but wallet not credited",
        category="payment",
        message="My UPI payment of ₹500 failed to reflect.",
    )
    assert ticket_req.category == "payment"

    uid = uuid.uuid4()
    tid = uuid.uuid4()
    msg = SupportMessageOut(
        id=uuid.uuid4(),
        ticket_id=tid,
        sender_type="user",
        sender_id=uid,
        message=ticket_req.message,
        created_at=datetime.now(UTC),
    )
    detail = SupportTicketDetailOut(
        id=tid,
        user_id=uid,
        subject=ticket_req.subject,
        category=ticket_req.category,
        status="open",
        reference_type=None,
        reference_id=None,
        created_at=datetime.now(UTC),
        updated_at=datetime.now(UTC),
        messages=[msg],
    )
    assert len(detail.messages) == 1

    admin_contact = AdminSupportContactUpdateRequest(
        support_phone="+91 90000 12345",
        support_email="help@astroveda.com",
        support_hours="24x7",
        whatsapp_number="+91 90000 12345",
    )
    admin_faq = AdminFaqCreateRequest(
        question="Can I cancel a pooja booking?",
        answer="Yes, up to 24 hours before the slot for a full refund.",
        category="pooja",
        display_order=2,
    )
    admin_reply = AdminSupportTicketReplyRequest(
        message="We have credited ₹500 to your wallet.",
        status="resolved",
    )
    admin_legal = AdminLegalPageUpsertRequest(
        title="Privacy Policy",
        content="Updated privacy policy content for ASTROVEDAS users.",
        version="1.1",
        is_published=True,
    )
    assert admin_contact.support_email == "help@astroveda.com"
    assert admin_faq.category == "pooja"
    assert admin_reply.status == "resolved"
    assert admin_legal.version == "1.1"


def test_default_legal_pages_present():
    assert set(DEFAULT_LEGAL_PAGES.keys()) == {
        "privacy-policy",
        "terms-of-service",
        "refund-cancellation-policy",
    }
    for slug, data in DEFAULT_LEGAL_PAGES.items():
        page = LegalPageOut(
            slug=slug,
            title=data["title"],
            content=data["content"],
            version=data["version"],
            is_published=True,
            updated_at=None,
        )
        assert page.slug == slug
        assert len(page.content) > 10
