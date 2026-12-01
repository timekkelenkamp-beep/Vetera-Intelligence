"""Kenmerken opschonen: overlappende en (bijna) nooit gepubliceerde kenmerken inactief; duidelijkere namen.

Revision ID: 0009
Revises: 0008
"""
from alembic import op

revision = "0009"
down_revision = "0008"
branch_labels = None
depends_on = None

RETIRED = ["acc_tweede_voertuig", "geb_hobby", "geb_woon_werk", "acc_beperkingen", "waa_waardevermindering",
           "dek_beperkt_casco", "col_pakketvoordeel", "col_verschillende_soorten", "col_extra_bestuurders",
           "col_verzamelaars", "er_afwijkend", "er_vrijwillig", "er_bijzonder"]
RELABEL = {"waa_indexatie": "Overwaarde of indexatie", "dek_volledig_casco": "Eigen schuld (aanrijding) gedekt",
           "dek_wa": "WA-bedragen"}


def upgrade() -> None:
    keys = ", ".join(f"'{k}'" for k in RETIRED)
    op.execute(f"UPDATE features SET active = 0 WHERE key IN ({keys})")
    op.execute("UPDATE features SET is_core = 1 WHERE key = 'acc_min_voertuigleeftijd'")
    op.execute("UPDATE features SET is_core = 0 WHERE key = 'acc_min_leeftijd_bestuurder'")
    for k, label in RELABEL.items():
        op.execute(f"UPDATE features SET label = '{label}' WHERE key = '{k}'")


def downgrade() -> None:
    keys = ", ".join(f"'{k}'" for k in RETIRED)
    op.execute(f"UPDATE features SET active = 1 WHERE key IN ({keys})")
