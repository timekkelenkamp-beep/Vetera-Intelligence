"""Past deze klant, direct antwoord, verkoopargumenten, prijsbeeld, quiz en wijzigingsmelding (synthetisch)."""
from tests.conftest import make_pdf
from tests.test_roles_startpack import _diff_setup


def test_fit_check(client):
    vet, comp, vp, cp = _diff_setup(client)   # Vetera max 5.000 km, concurrent max 7.500 km
    r = client.get("/api/insights/fit", params={"vehicle": "auto", "km": 6000, "build_year": 1980}).json()["results"]
    by = {x["name"]: x for x in r}
    assert r[0]["is_reference"]                                    # Vetera altijd bovenaan
    assert by["Vetera"]["verdict"] == "past_niet" and "5.000" in by["Vetera"]["reasons"][0]
    t = by["Testverzekeraar"]
    assert t["verdict"] == "onbekend" and "minimale leeftijd voertuig" in t["unknown"]   # onbekend ≠ past niet
    assert not t["reasons"]


def test_answer_and_arguments(client):
    vet, comp, vp, cp = _diff_setup(client)
    a = client.get("/api/insights/answer", params={"q": "dekt testverzekeraar diefstal?"}).json()
    assert a and a[0]["provider"] == "Testverzekeraar" and a[0]["status"] == "voorwaardelijk"
    assert client.get("/api/insights/answer", params={"q": "xy"}).json() == []
    args = client.get("/api/insights/arguments", params={"vehicle": "auto"}).json()
    assert [x["key"] for x in args] == ["dek_diefstal"]
    assert args[0]["count"] == 1 and args[0]["total"] == 1 and "bij Vetera" in args[0]["sentence"]


def test_offer_stats(client):
    vet, comp, vp, cp = _diff_setup(client)
    for amt in ("100", "200", "400"):
        client.post("/api/insights/offers", json={"provider_id": comp["id"], "amount": amt, "period": "jaar",
                                                  "level": "wa_volledig_casco", "vehicle": "auto"})
    s = client.get("/api/insights/offers", params={"vehicle": "auto"}).json()
    assert len(s) == 1 and s[0]["count"] == 3 and s[0]["median"] == 200 and s[0]["min"] == 100 and s[0]["max"] == 400


def test_quiz(client):
    from app.services.roles import _distinct
    vet, comp, vp, cp = _diff_setup(client)
    third = client.post("/api/providers", json={"name": "Derde Test", "provider_type": "verzekeraar"}).json()
    client.patch(f"/api/providers/{third['id']}", json={"status": "actief"})
    tp = client.post("/api/products", json={"provider_id": third["id"], "name": "Derde Oldtimer", "vehicle_category": "auto"}).json()
    feats = {f["key"]: f["id"] for f in client.get("/api/features").json()}
    client.post("/api/findings", json={"product_id": tp["id"], "feature_id": feats["dek_diefstal"], "status": "uitgesloten"})
    qs = client.get("/api/insights/quiz", params={"vehicle": "auto"}).json()
    assert qs and all(q["feature"] == "Diefstal" for q in qs) and len(qs) <= 2   # max. 2 vragen per kenmerk
    # afleiders moeten echt anders zijn
    assert not _distinct(("niet verzekerd", "uitgesloten"), ("niet verzekerd (buiten NL)", "uitgesloten"))
    assert not _distinct(("max. 7.500 km", "voorwaardelijk"), ("5.000 of 7.500 km", "voorwaardelijk"))
    assert not _distinct(("nee, alleen hobby", "uitgesloten"), ("nee; andere auto verplicht", "uitgesloten"))
    assert _distinct(("max. 7.500 km", "voorwaardelijk"), ("tot 15.000 km", "voorwaardelijk"))
    assert _distinct(("ja", "gedekt"), ("niet mogelijk", "uitgesloten"))
    for q in qs:
        assert 2 <= len(q["options"]) <= 4 and 0 <= q["answer"] < len(q["options"])
        assert len(set(q["options"])) == len(q["options"])
    assert client.post("/api/insights/quiz/results", json={"name": "", "score": 1, "total": 2}).status_code == 422
    assert client.post("/api/insights/quiz/results", json={"name": "Sanne", "score": 5, "total": 4}).status_code == 422
    client.post("/api/insights/quiz/results", json={"name": "Sanne", "score": 3, "total": 4})
    client.post("/api/insights/quiz/results", json={"name": "sanne", "score": 4, "total": 4})
    client.post("/api/insights/quiz/results", json={"name": "Joris", "score": 1, "total": 4})
    b = client.get("/api/insights/quiz/board").json()
    assert [x["name"] for x in b] == ["Sanne", "Joris"]
    assert b[0]["rounds"] == 2 and b[0]["pct"] == 88 and b[0]["best"] == 100


def test_change_notification_after_new_version(client):
    from app.db import SessionLocal
    from app.models import DocumentVersion, Finding, Notification
    from app.services import documents, prefill
    vet, comp, vp, cp = _diff_setup(client)
    client.post("/api/documents/upload", files=[("files", ("k.pdf", make_pdf(), "application/pdf"))],
                data={"provider_id": comp["id"], "product_id": cp["id"]})
    feats = {f["key"]: f["id"] for f in client.get("/api/features").json()}
    db = SessionLocal()
    try:
        v1 = db.query(DocumentVersion).order_by(DocumentVersion.id.desc()).first()
        quote = "Het eigen risico bedraagt EUR 150 per gebeurtenis."
        f = Finding(product_id=cp["id"], feature_id=feats["er_standaard"], status="voorwaardelijk", value_text="€ 150",
                    quote="Het eigen risico bedraagt EUR 150 per gebeurtenis.", document_version_id=v1.id, locked=True)
        keep = Finding(product_id=cp["id"], feature_id=feats["dek_brand"], status="gedekt",
                       quote="Schade door brand, ontploffing en kortsluiting is verzekerd.", document_version_id=v1.id)
        db.add_all([f, keep])
        db.commit()
        from tests.conftest import SAMPLE_POLICY
        _, v2, _ = documents.create_document_with_version(
            db, make_pdf(SAMPLE_POLICY.replace("EUR 150", "EUR 250")), "k2.pdf", provider_id=comp["id"],
            product_id=cp["id"], document_type=None, title=None, document_id=v1.document_id)
        changed = prefill.recheck_after_new_version(db, v1.document_id, v2.id)
        db.commit()
        assert [c["finding_id"] for c in changed] == [f.id]             # brand-citaat staat er nog: geen melding
        n = db.query(Notification).filter(Notification.title.like("Mogelijk gewijzigd: Testverzekeraar%")).all()
        assert len(n) == 1 and n[0].severity == "belangrijk"
        ff = db.get(Finding, f.id)
        assert ff.locked and ff.value_text == "€ 150" and ff.is_current        # bevinding zelf blijft ongewijzigd
    finally:
        db.close()
