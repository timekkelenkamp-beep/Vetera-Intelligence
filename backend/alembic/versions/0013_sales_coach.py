"""Gesprekscoach: bezwaar per vermelding, soort quiz en vastgezette bezwaarantwoorden.

Revision ID: 0013
Revises: 0012
"""
import sqlalchemy as sa
from alembic import op

revision = "0013"
down_revision = "0012"
branch_labels = None
depends_on = None


def upgrade() -> None:
    with op.batch_alter_table("mentions") as b:
        b.add_column(sa.Column("objection", sa.String(80), nullable=True))
    with op.batch_alter_table("quiz_results") as b:
        b.add_column(sa.Column("kind", sa.String(20), nullable=False, server_default="quiz"))
    op.create_table(
        "objection_scripts",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("objection_key", sa.String(80), nullable=False, index=True),
        sa.Column("text", sa.Text(), nullable=False),
        sa.Column("author", sa.String(60), nullable=True),
        sa.Column("status", sa.String(20), nullable=False, server_default="voorstel"),
        sa.Column("created_at", sa.DateTime(), nullable=True, index=True),
    )


def downgrade() -> None:
    op.drop_table("objection_scripts")
    with op.batch_alter_table("quiz_results") as b:
        b.drop_column("kind")
    with op.batch_alter_table("mentions") as b:
        b.drop_column("objection")
