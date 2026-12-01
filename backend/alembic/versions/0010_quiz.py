"""Quiz 'Ken je concurrent': uitslagen per adviseur.

Revision ID: 0010
Revises: 0009
"""
import sqlalchemy as sa
from alembic import op

revision = "0010"
down_revision = "0009"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        "quiz_results",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("name", sa.String(60), nullable=False),
        sa.Column("score", sa.Integer(), nullable=False),
        sa.Column("total", sa.Integer(), nullable=False),
        sa.Column("created_at", sa.DateTime(), nullable=True),
    )
    op.create_index("ix_quiz_results_name", "quiz_results", ["name"])
    op.create_index("ix_quiz_results_created_at", "quiz_results", ["created_at"])


def downgrade() -> None:
    op.drop_table("quiz_results")
