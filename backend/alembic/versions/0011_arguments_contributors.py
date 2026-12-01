"""Gebruikt argument bij een vermelding (win/verlies per argument) en aandrager van een bevinding (gatenjacht).

Revision ID: 0011
Revises: 0010
"""
import sqlalchemy as sa
from alembic import op

revision = "0011"
down_revision = "0010"
branch_labels = None
depends_on = None


def upgrade() -> None:
    with op.batch_alter_table("mentions") as b:
        b.add_column(sa.Column("argument", sa.String(80), nullable=True))
    with op.batch_alter_table("findings") as b:
        b.add_column(sa.Column("contributor", sa.String(60), nullable=True))


def downgrade() -> None:
    with op.batch_alter_table("findings") as b:
        b.drop_column("contributor")
    with op.batch_alter_table("mentions") as b:
        b.drop_column("argument")
