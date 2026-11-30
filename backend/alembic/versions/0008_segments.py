"""Segment per product (oldtimer, youngtimer, sportauto) en markt per aanbieder.

Revision ID: 0008
Revises: 0007
"""
import sqlalchemy as sa
from alembic import op

revision = "0008"
down_revision = "0007"
branch_labels = None
depends_on = None


def upgrade() -> None:
    with op.batch_alter_table("products") as b:
        b.add_column(sa.Column("segment", sa.String(20), nullable=False, server_default="oldtimer"))
    with op.batch_alter_table("providers") as b:
        b.add_column(sa.Column("market", sa.String(10), nullable=False, server_default="NL"))


def downgrade() -> None:
    with op.batch_alter_table("products") as b:
        b.drop_column("segment")
    with op.batch_alter_table("providers") as b:
        b.drop_column("market")
