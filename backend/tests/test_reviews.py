import uuid

import pytest
from pydantic import ValidationError

from app.modules.reviews.schemas import CreateReviewRequest, UpdateReviewRequest
from app.modules.reviews.service import extract_first_name


def test_extract_first_name():
    assert extract_first_name("Aarav Sharma") == "Aarav"
    assert extract_first_name("  Priya  ") == "Priya"
    assert extract_first_name(None) == "Seeker"
    assert extract_first_name("   ") == "Seeker"


def test_create_review_request_validates_rating_tags_and_comment():
    req = CreateReviewRequest(
        consultation_id=uuid.uuid4(),
        rating=5,
        tags=["Knowledgeable", "Accurate"],
        comment="  Great session!  ",
    )
    assert req.comment == "Great session!"

    with pytest.raises(ValidationError):
        CreateReviewRequest(consultation_id=uuid.uuid4(), rating=6)
    with pytest.raises(ValidationError):
        CreateReviewRequest(consultation_id=uuid.uuid4(), rating=5, tags=["InvalidTag"])
    with pytest.raises(ValidationError):
        CreateReviewRequest(consultation_id=uuid.uuid4(), rating=5, comment="a" * 501)


def test_update_review_request_partial():
    req = UpdateReviewRequest(rating=4)
    assert req.rating == 4
    assert req.comment is None
