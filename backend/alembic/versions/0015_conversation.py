"""Opvolglijst verwijderd (geen klantgegevens in deze tool); situatie en koopstijl per gesprek en per bezwaarantwoord.

Revision ID: 0015
Revises: 0014
"""
import sqlalchemy as sa
from alembic import op

revision = "0015"
down_revision = "0014"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.drop_table("followups")
    with op.batch_alter_table("mentions") as b:
        b.add_column(sa.Column("situation", sa.String(30), nullable=True))
        b.add_column(sa.Column("style", sa.String(30), nullable=True))
        b.alter_column("provider_id", existing_type=sa.Integer(), nullable=True)
    with op.batch_alter_table("objection_scripts") as b:
        b.add_column(sa.Column("situation", sa.String(30), nullable=True))


def downgrade() -> None:
    with op.batch_alter_table("objection_scripts") as b:
        b.drop_column("situation")
    op.execute("DELETE FROM mentions WHERE provider_id IS NULL")
    with op.batch_alter_table("mentions") as b:
        b.alter_column("provider_id", existing_type=sa.Integer(), nullable=False)
        b.drop_column("style")
        b.drop_column("situation")
    op.create_table(
        "followups",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("provider_id", sa.Integer(), nullable=True),
        sa.Column("reference", sa.String(60), nullable=False),
        sa.Column("due_date", sa.Date(), nullable=False),
        sa.Column("adviser", sa.String(60), nullable=True),
        sa.Column("objection", sa.String(80), nullable=True),
        sa.Column("status", sa.String(20), nullable=False, server_default="open"),
        sa.Column("created_at", sa.DateTime(), nullable=True),
    )
