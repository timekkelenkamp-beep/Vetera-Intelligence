"""Opvolglijst (zonder persoonsgegevens) en adviseursnaam per vermelding.

Revision ID: 0014
Revises: 0013
"""
import sqlalchemy as sa
from alembic import op

revision = "0014"
down_revision = "0013"
branch_labels = None
depends_on = None


def upgrade() -> None:
    with op.batch_alter_table("mentions") as b:
        b.add_column(sa.Column("adviser", sa.String(60), nullable=True))
        b.create_index("ix_mentions_adviser", ["adviser"])
    op.create_table(
        "followups",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("provider_id", sa.Integer(), sa.ForeignKey("providers.id", ondelete="SET NULL"), nullable=True, index=True),
        sa.Column("reference", sa.String(60), nullable=False),
        sa.Column("due_date", sa.Date(), nullable=False, index=True),
        sa.Column("adviser", sa.String(60), nullable=True, index=True),
        sa.Column("objection", sa.String(80), nullable=True),
        sa.Column("status", sa.String(20), nullable=False, server_default="open", index=True),
        sa.Column("created_at", sa.DateTime(), nullable=True, index=True),
    )


def downgrade() -> None:
    op.drop_table("followups")
    with op.batch_alter_table("mentions") as b:
        b.drop_index("ix_mentions_adviser")
        b.drop_column("adviser")
