"""Vermeldingen van concurrenten in klantgesprekken.

Revision ID: 0007
Revises: 0006
"""
import sqlalchemy as sa
from alembic import op

revision = "0007"
down_revision = "0006"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        "mentions",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("provider_id", sa.Integer(), sa.ForeignKey("providers.id", ondelete="CASCADE"), nullable=False),
        sa.Column("level", sa.String(30)),
        sa.Column("reason", sa.String(40)),
        sa.Column("outcome", sa.String(20)),
        sa.Column("created_at", sa.DateTime(), nullable=False),
    )
    op.create_index("ix_mentions_provider_id", "mentions", ["provider_id"])
    op.create_index("ix_mentions_created_at", "mentions", ["created_at"])


def downgrade() -> None:
    op.drop_table("mentions")
