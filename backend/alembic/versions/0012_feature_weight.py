"""Gewicht per kenmerk (1 = detail, 2 = normaal, 3 = belangrijk) voor de gewogen vergelijking.

Revision ID: 0012
Revises: 0011
"""
import sqlalchemy as sa
from alembic import op

revision = "0012"
down_revision = "0011"
branch_labels = None
depends_on = None

HEAVY = ["acc_min_voertuigleeftijd", "acc_dagelijks_gebruik", "geb_km_beperking", "waa_taxatie", "waa_totaal_verlies",
         "dek_diefstal", "dek_volledig_casco", "dek_eigen_gebrek", "dek_pechhulp", "er_standaard"]
LIGHT = ["geb_zakelijk", "waa_dagwaarde", "dek_rechtsbijstand", "dek_ongevallen_inzittenden", "dek_schade_inzittenden",
         "acc_min_leeftijd_bestuurder", "dek_wa"]


def upgrade() -> None:
    with op.batch_alter_table("features") as b:
        b.add_column(sa.Column("weight", sa.Integer(), nullable=False, server_default="2"))
    op.execute(f"UPDATE features SET weight = 3 WHERE key IN ({', '.join(repr(k) for k in HEAVY)})")
    op.execute(f"UPDATE features SET weight = 1 WHERE key IN ({', '.join(repr(k) for k in LIGHT)})")


def downgrade() -> None:
    with op.batch_alter_table("features") as b:
        b.drop_column("weight")
