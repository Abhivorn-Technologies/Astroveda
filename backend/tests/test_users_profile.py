from datetime import date, timedelta

import pytest
from pydantic import ValidationError

from app.modules.users.schemas import (
    DeleteAccountRequest,
    LanguageUpdateRequest,
    UserProfileUpdateRequest,
)


def test_language_update_valid():
    req = LanguageUpdateRequest(language="te")
    assert req.language == "te"


def test_language_update_invalid_rejected():
    with pytest.raises(ValidationError):
        LanguageUpdateRequest(language="hi")


def test_profile_partial_update_valid():
    req = UserProfileUpdateRequest(full_name="  Aarav S.  ", birth_place="Bengaluru, India")
    assert req.full_name == "Aarav S."
    assert req.birth_place == "Bengaluru, India"
    assert req.gender is None


def test_profile_partial_update_future_birth_date_rejected():
    with pytest.raises(ValidationError, match="birth_date cannot be in the future"):
        UserProfileUpdateRequest(birth_date=date.today() + timedelta(days=1))


def test_delete_account_request():
    req = DeleteAccountRequest(confirm=True)
    assert req.confirm is True
