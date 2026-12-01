"""Snel beoordelen, klantadvies, wat werkt in gesprekken, gatenjacht, tijdlijn en back-ups (synthetisch)."""
from tests.conftest import make_pdf
from tests.test_roles_startpack import _diff_setup


def _feats(client):
    return {f["key"]: f["id"] for f in client.get("/api/features").json()}


def _version(client, comp, cp):
    from app.db import SessionLocal
    from app.models import DocumentVersion
    client.post("/api/documents/upload", files=[("files", ("k.pdf", make_pdf(), "application/pdf"))],
                data={"provider_id": comp["id"], "product_id": cp["id"]})
    db = SessionLocal()
    try:
        return db.query(DocumentVersion).order_by(DocumentVersion.id.desc()).first().id
    finally:
        db.close()


def _unreviewed(product_id, feature_id, status, level=None, quote=None, version_id=None, value=None):
    from app.db import SessionLocal
    from app.models import Finding
    db = SessionLocal()
    try:
        f = Finding(product_id=product_id, feature_id=feature_id, status=status, coverage_level=level, quote=quote,
                    document_version_id=version_id, value_text=value, origin="voorvergelijking", review_status="te_beoordelen")
        db.add(f)
        db.commit()
        return f.id
    finally:
        db.close()


def test_review_queue_flags_contradictions_and_groups(client):
    vet, comp, vp, cp = _diff_setup(client)
    feats = _feats(client)
    # bij beperkt casco gedekt, bij volledig casco uitgesloten: tegenstrijdig
    a = _unreviewed(cp["id"], feats["dek_storm"], "gedekt", "wa_beperkt_casco")
    b = _unreviewed(cp["id"], feats["dek_storm"], "uitgesloten", "wa_volledig_casco")
    # ruimer bij een hoger niveau is normaal
    _unreviewed(cp["id"], feats["dek_brand"], "uitgesloten", "wa")
    _unreviewed(cp["id"], feats["dek_brand"], "gedekt", "wa_volledig_casco")
    # eigen risico mag per niveau verschillen
    _unreviewed(cp["id"], feats["er_standaard"], "gedekt", "wa")
    _unreviewed(cp["id"], feats["er_standaard"], "uitgesloten", "wa_volledig_casco")
    r = client.get("/api/insights/review").json()
    flagged = {i["id"] for i in r["items"] if any(f["key"] == "tegenstrijdig" for f in i["flags"])}
    assert flagged == {a, b} and r["doubt"] == 2
    assert {r["items"][0]["id"], r["items"][1]["id"]} == {a, b}            # twijfel bovenaan
    only = client.get("/api/insights/review", params={"only_doubt": True}).json()["items"]
    assert {i["id"] for i in only} == {a, b}
    # zelfde regel bij twee producten van één aanbieder → één kaart
    mp = client.post("/api/products", json={"provider_id": comp["id"], "name": "Test Motor", "vehicle_category": "motor"}).json()
    q = "Diefstal van het voertuig is verzekerd"
    x = _unreviewed(cp["id"], feats["dek_ruitbreuk"], "gedekt", quote=q)
    y = _unreviewed(mp["id"], feats["dek_ruitbreuk"], "gedekt", quote=q)
    card = next(i for i in client.get("/api/insights/review", params={"limit": 100}).json()["items"] if x in i["ids"])
    assert sorted(card["ids"]) == sorted([x, y]) and card["vehicles"] == ["auto", "motor"]


def test_client_advice(client):
    vet, comp, vp, cp = _diff_setup(client)
    r = client.get("/api/insights/advice", params={"vehicle": "auto", "km": 6000, "build_year": 1980,
                                                    "competitor_id": comp["id"]}).json()
    assert r["vetera"]["verdict"] == "past_niet" and r["competitor_name"] == "Testverzekeraar"
    assert r["ready"] and [x["key"] for x in r["vetera_better"]] == ["dek_diefstal"]
    assert "acc_dagelijks_gebruik" not in [x["key"] for x in r["competitor_better"]]
    assert "onbekend" in r["note"]
    none = client.get("/api/insights/advice", params={"vehicle": "auto"}).json()
    assert none["competitor"] is None and not none["ready"]


def test_argument_stats(client):
    vet, comp, vp, cp = _diff_setup(client)
    ids = [client.post("/api/insights/mentions", json={"provider_id": comp["id"], "reason": "dekking"}).json()["id"] for _ in range(3)]
    client.patch(f"/api/insights/mentions/{ids[0]}", json={"argument": "dek_diefstal", "outcome": "behouden"})
    client.patch(f"/api/insights/mentions/{ids[1]}", json={"argument": "dek_diefstal", "outcome": "verloren"})
    client.patch(f"/api/insights/mentions/{ids[2]}", json={"argument": "onzin_kenmerk", "outcome": "behouden"})  # genegeerd
    s = client.get("/api/insights/arguments/stats").json()
    assert s == [{"key": "dek_diefstal", "label": "Diefstal", "kept": 1, "lost": 1, "total": 2, "rate": 50}]
    assert client.patch("/api/insights/mentions/99999", json={"outcome": "behouden"}).status_code == 422


def test_gap_hunt_proposal_review_and_points(client):
    vet, comp, vp, cp = _diff_setup(client)
    feats = _feats(client)
    vid = _version(client, comp, cp)
    base = {"product_id": cp["id"], "feature_id": feats["dek_brand"], "status": "gedekt", "document_version_id": vid}
    assert client.post("/api/insights/gaps/propose", json={**base, "contributor": "Sanne", "quote": "Dit staat er helemaal niet in"}).status_code == 422
    assert client.post("/api/insights/gaps/propose", json={**base, "contributor": "", "quote": "Schade door brand, ontploffing en kortsluiting is verzekerd"}).status_code == 422
    r = client.post("/api/insights/gaps/propose", json={**base, "contributor": "Sanne", "quote": "Schade door brand, ontploffing en kortsluiting is verzekerd"})
    assert r.status_code == 200
    fid = r.json()["id"]
    assert client.post("/api/insights/gaps/propose", json={**base, "contributor": "Joris", "quote": "Schade door brand, ontploffing en kortsluiting is verzekerd"}).status_code == 422  # al bekend
    assert client.get("/api/insights/gaps/board").json() == [{"name": "Sanne", "approved": 0, "pending": 1, "rejected": 0, "points": 1}]
    card = client.get("/api/insights/review").json()["items"][0]
    assert card["id"] == fid and card["contributor"] == "Sanne"                # voorstellen eerst
    client.post(f"/api/findings/{fid}/review", json={"action": "corrigeren", "value_text": "ja"})
    assert client.get("/api/insights/gaps/board").json()[0]["points"] == 3    # correctie houdt de aandrager
    tl = client.get(f"/api/insights/timeline/{comp['id']}").json()["events"]
    assert any(e["type"] == "correctie" and "Brand" in e["title"] for e in tl)


def test_named_restore_and_auto_backup(client):
    from app.config import get_settings
    from app.routers import system
    vet, comp, vp, cp = _diff_setup(client)
    name = client.post("/api/backup").json()["file"]
    client.post("/api/providers", json={"name": "Na de back-up", "provider_type": "verzekeraar"})
    assert client.post(f"/api/backups/{name}/restore", json={"confirm": "ja"}).status_code == 422
    assert client.post("/api/backups/bestaatniet.zip/restore", json={"confirm": "HERSTELLEN"}).status_code == 404
    r = client.post(f"/api/backups/{name}/restore", json={"confirm": "HERSTELLEN"}).json()
    assert r["ok"] and r["safety_backup"]
    assert "Na de back-up" not in [p["name"] for p in client.get("/api/providers").json()]
    # wekelijks: niet opnieuw binnen een week; oudste automatische worden opgeruimd
    assert system.auto_backup_if_due() is not None and system.auto_backup_if_due() is None
    for _ in range(system.AUTO_KEEP + 2):
        system.make_backup("auto")
    autos = list(get_settings().backups_dir.glob("vetera_auto_*.zip"))
    assert len(autos) <= system.AUTO_KEEP
    lst = client.get("/api/backups").json()
    assert any(b["auto"] for b in lst) and any(not b["auto"] for b in lst)
