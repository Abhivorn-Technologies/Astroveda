"""add_astrologer_profile_bank_kyc_columns

Revision ID: a1b2c3d4e5f6
Revises: fd9a16be861f
Create Date: 2026-12-10 10:50:00.000000
"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = 'a1b2c3d4e5f6'
down_revision: Union[str, None] = 'fd9a16be861f'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column('astrologers', sa.Column('email', sa.String(length=255), nullable=True))
    op.add_column('astrologers', sa.Column('gender', sa.String(length=20), nullable=True))
    op.add_column('astrologers', sa.Column('city', sa.String(length=120), nullable=True))
    op.add_column('astrologers', sa.Column('remedy_commission', sa.Float(), nullable=True))
    op.add_column('astrologers', sa.Column('pan', sa.String(length=16), nullable=True))
    op.add_column('astrologers', sa.Column('aadhaar_last4', sa.String(length=4), nullable=True))
    op.add_column('astrologers', sa.Column('account_holder', sa.String(length=120), nullable=True))
    op.add_column('astrologers', sa.Column('account_number', sa.String(length=32), nullable=True))
    op.add_column('astrologers', sa.Column('ifsc', sa.String(length=16), nullable=True))
    op.add_column('astrologers', sa.Column('account_type', sa.String(length=20), nullable=True))
    op.add_column('astrologers', sa.Column('bank', sa.String(length=120), nullable=True))


def downgrade() -> None:
    op.drop_column('astrologers', 'bank')
    op.drop_column('astrologers', 'account_type')
    op.drop_column('astrologers', 'ifsc')
    op.drop_column('astrologers', 'account_number')
    op.drop_column('astrologers', 'account_holder')
    op.drop_column('astrologers', 'aadhaar_last4')
    op.drop_column('astrologers', 'pan')
    op.drop_column('astrologers', 'remedy_commission')
    op.drop_column('astrologers', 'city')
    op.drop_column('astrologers', 'gender')
    op.drop_column('astrologers', 'email')
