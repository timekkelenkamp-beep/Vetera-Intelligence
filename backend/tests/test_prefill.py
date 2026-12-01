"""Voorvergelijking: alleen overnemen met een citaat dat letterlijk in het eigen opgehaalde document staat."""
from tests.conftest import make_pdf, setup_providers

URL = "https://voorbeeld.invalid/kaart.pdf"


def _doc(client, comp, cp):
    from app.db import SessionLocal
    from app.models import DocumentVersion
    client.post("/api/documents/upload", files=[("files", ("k.pdf", make_pdf(), "application/pdf"))],
                data={"provider_id": comp["id"], "product_id": cp["id"]})
    db = SessionLocal()
    try:
        v = db.query(DocumentVersion).order_by(DocumentVersion.id.desc()).first()
        v.source_url = URL
        db.commit()
    finally:
        db.close()


def test_prefill_verifies_and_never_overwrites(client, monkeypatch):
    from app.services import prefill, prefill_data
    vet, comp, vp, cp = setup_providers(client)
    _doc(client, comp, cp)
    feats = {f["key"]: f["id"] for f in client.get("/api/features").json()}
    # handmatige bevinding die nooit vervangen mag worden
    client.post("/api/findings", json={"product_id": cp["id"], "feature_id": feats["dek_brand"], "status": "uitgesloten"})
    F = prefill_data.F
    monkeypatch.setattr(prefill_data, "TESTROWS", [
        F("Testverzekeraar", URL, "dek_diefstal", "voorwaardelijk", "Diefstal van het voertuig is verzekerd mits", v="garage"),
        F("Testverzekeraar", URL, "er_standaard", "gedekt", "Dit citaat staat nergens in het document", v="€ 0", n=0),
        F("Testverzekeraar", URL, "dek_brand", "gedekt", "Schade door brand, ontploffing en kortsluiting is verzekerd"),
        F("Testverzekeraar", "https://elders.invalid/x.pdf", "dek_storm", "gedekt", "storm is verzekerd"),
    ], raising=False)
    monkeypatch.setattr(prefill, "rows", lambda: prefill_data.TESTROWS)
    r = client.post("/api/startpack/prefill").json()
    assert r.pop("vehicle_products") == 2                               # Vetera: motor en bromfiets erbij
    assert r == {"created": 1, "existing": 1, "not_verified": 1, "missing_document": 1, "missing_product": 0}
    fs = {f["feature_id"]: f for f in client.get("/api/findings", params={"product_id": cp["id"]}).json()}
    d = fs[feats["dek_diefstal"]]
    assert d["origin"] == "voorvergelijking" and d["quote_verified"] and d["review_status"] == "te_beoordelen" and d["page_number"] == 1
    assert fs[feats["dek_brand"]]["status"] == "uitgesloten"          # handmatige invoer blijft staan
    assert feats["er_standaard"] not in fs                               # niet-geverifieerd citaat → niets
    again = client.post("/api/startpack/prefill").json()
    assert again["created"] == 0 and again["existing"] == 2


def test_prefill_data_is_well_formed():
    from app.services.common import COVERAGE_LEVELS, KNOWN_STATUSES
    from app.services.prefill import rows
    from app.services.seed import FEATURES
    keys = {f[0] for f in FEATURES}
    rs = rows()
    assert len(rs) > 150
    seen = set()
    for r in rs:
        assert r["f"] in keys and r["st"] in KNOWN_STATUSES and len(r["q"]) >= 8 and r["url"].startswith("https://")
        assert r["lv"] is None or r["lv"] in COVERAGE_LEVELS
        k = (r["p"], r["seg"], r["veh"], r["f"], r["lv"])
        assert k not in seen, k                                      # geen dubbele regels
        seen.add(k)
