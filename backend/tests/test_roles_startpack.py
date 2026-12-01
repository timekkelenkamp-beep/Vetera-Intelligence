"""Rollen (adviseur/teamleider) en startpakket, met synthetische testgegevens."""
from tests.conftest import make_pdf, setup_providers


def _diff_setup(client):
    vet, comp, vp, cp = setup_providers(client)
    client.patch(f"/api/providers/{comp['id']}", json={"status": "actief"})
    feats = {f["key"]: f["id"] for f in client.get("/api/features").json()}
    post = lambda pid, key, status, **kw: client.post("/api/findings", json={"product_id": pid, "feature_id": feats[key], "status": status, **kw})  # noqa: E731
    post(vp["id"], "dek_diefstal", "gedekt")
    post(cp["id"], "dek_diefstal", "voorwaardelijk")          # Vetera beter
    post(vp["id"], "dek_pechhulp", "voorwaardelijk")
    post(cp["id"], "dek_pechhulp", "gedekt")                  # concurrent beter
    post(vp["id"], "geb_km_beperking", "voorwaardelijk", value_text="max. 5.000 km")
    post(cp["id"], "geb_km_beperking", "voorwaardelijk", value_text="max. 7.500 km")   # anders
    post(vp["id"], "acc_stalling", "voorwaardelijk", value_text="afgesloten garage")
    post(cp["id"], "acc_stalling", "voorwaardelijk", value_text="garage of carport")   # anders
    post(cp["id"], "dek_storm", "gedekt")                     # Vetera onbekend → niet meegeteld
    return vet, comp, vp, cp


def test_talkcard(client):
    vet, comp, vp, cp = _diff_setup(client)
    r = client.get(f"/api/insights/talkcard/{comp['id']}").json()
    assert r["ready"]
    assert [x["key"] for x in r["vetera_better"]] == ["dek_diefstal"]
    # kilometers: hoger maximum is ruimer
    assert sorted(x["key"] for x in r["competitor_better"]) == ["dek_pechhulp", "geb_km_beperking"]
    km = next(x for x in r["competitor_better"] if x["key"] == "geb_km_beperking")
    assert km["vetera"] == "max. 5.000 km" and km["other"] == "max. 7.500 km"
    assert [x["key"] for x in r["different"]] == ["acc_stalling"]
    # onbekend bij Vetera wordt nooit als voor- of nadeel gebracht
    assert all(x["key"] != "dek_storm" for k in ("vetera_better", "competitor_better", "different") for x in r[k])
    ans = r["answers"][0]
    assert "Testverzekeraar" in ans["claim"] and "diefstal" in ans["answer"].lower()
    assert client.get(f"/api/insights/talkcard/{vet['id']}").status_code == 404


def test_mentions_and_teamlead(client):
    vet, comp, vp, cp = _diff_setup(client)
    for reason in ("prijs", "prijs", "dekking"):
        assert client.post("/api/insights/mentions", json={"provider_id": comp["id"], "reason": reason}).status_code == 200
    t = client.get("/api/insights/teamlead").json()
    row = next(p for p in t["providers"] if p["id"] == comp["id"])
    assert row["better"] == 1 and row["worse"] == 2 and row["mentions"] == 3
    assert t["mentions_total"] == 3 and t["reasons"][0] == {"reason": "Prijs", "count": 2}
    assert t["losing"][0]["providers"] == ["Testverzekeraar"] and len(t["losing"]) == 2
    titles = " ".join(a["title"] for a in t["actions"])
    assert "Testverzekeraar" in titles          # meest genoemd → training
    assert "premies" in titles.lower()          # nog geen premies


def test_startpack_reset_keeps_settings_and_backs_up(client):
    vet, comp, vp, cp = _diff_setup(client)
    client.post("/api/documents/upload", files=[("files", ("v.pdf", make_pdf(), "application/pdf"))],
                data={"provider_id": comp["id"], "product_id": cp["id"]})
    client.patch("/api/settings", json={"ai_monthly_budget_eur": 40})
    assert client.post("/api/startpack/fetch", json={"reset": True}).status_code == 422   # bevestiging verplicht
    from app.db import SessionLocal
    from app.services import startpack
    db = SessionLocal()
    try:
        r = startpack.reset_all(db)
    finally:
        db.close()
    assert r["backup"].startswith("vetera_backup_") and r["deleted"]["findings"] >= 6
    provs = client.get("/api/providers").json()
    assert [p["name"] for p in provs] == ["Vetera"] and provs[0]["is_reference"]
    assert client.get("/api/documents").json() == [] or client.get("/api/documents").json().get("items") == []
    assert client.get("/api/settings").json()["ai_monthly_budget_eur"] == 40
    assert any(b["file"] == r["backup"] for b in client.get("/api/backups").json())
    assert len(client.get("/api/features").json()) >= 29


def test_ensure_providers(client):
    from app.db import SessionLocal
    from app.services import startpack
    db = SessionLocal()
    try:
        out = startpack.ensure_providers(db)
    finally:
        db.close()
    names = {p.name for p in out}
    assert {"Vetera", "ASR", "KNAC", "Howden", "Univé", "Veenstra & de Jong", "Kuiper Verzekeringen", "TVM", "GIO"} <= names
    provs = {p["name"]: p for p in client.get("/api/providers").json()}
    assert provs["Hagerty"]["status"] == "actief" and provs["Hagerty"]["market"] == "VK"
    assert provs["ANWB"]["market"] == "NL" and "Nationale-Nederlanden" in provs
    assert provs["Vetera"]["website"] == startpack.VETERA_WEBSITE
    st = client.get("/api/startpack/status").json()
    assert st["missing"] == []
    plan = client.post("/api/startpack/analyze", json={"dry_run": True}).json()
    assert plan["items"] == [] and plan["preview"]["estimated_cost_eur"] == 0


def test_segments_only_for_teamleader(client):
    vet, comp, vp, cp = _diff_setup(client)
    yt = client.post("/api/providers", json={"name": "Youngtimer BV", "status": "actief"}).json()
    yp = client.post("/api/products", json={"provider_id": yt["id"], "name": "Youngtimerpolis", "segment": "youngtimer"}).json()
    uk = client.post("/api/providers", json={"name": "UK Classic", "status": "actief", "market": "VK"}).json()
    client.post("/api/products", json={"provider_id": uk["id"], "name": "Classic policy"})
    feats = {f["key"]: f["id"] for f in client.get("/api/features").json()}
    client.post("/api/findings", json={"product_id": yp["id"], "feature_id": feats["dek_pechhulp"], "status": "gedekt"})
    adv = [p["name"] for p in client.get("/api/insights/competitors").json()]
    assert adv == ["Testverzekeraar"]                       # adviseur: alleen Nederlandse oldtimerpolissen
    t = client.get("/api/insights/teamlead", params={"segment": "youngtimer"}).json()
    assert [p["name"] for p in t["providers"]] == ["Youngtimer BV"] and t["providers"][0]["worse"] == 1
    t2 = client.get("/api/insights/teamlead").json()
    assert {p["name"] for p in t2["providers"]} == {"Testverzekeraar", "UK Classic"}
    assert next(p for p in t2["providers"] if p["name"] == "UK Classic")["market"] == "VK"
    assert t2["segment_counts"]["youngtimer"] == 1
    card = client.get(f"/api/insights/talkcard/{yt['id']}", params={"segment": "youngtimer"}).json()
    assert card["ready"] and card["segment"] == "youngtimer"
    assert client.get(f"/api/insights/talkcard/{yt['id']}").json()["ready"] is False


def test_gaps_suggest_feedback_offer(client):
    vet, comp, vp, cp = _diff_setup(client)
    client.post("/api/documents/upload", files=[("files", ("v.pdf", make_pdf(), "application/pdf"))],
                data={"provider_id": comp["id"], "product_id": cp["id"]})
    g = client.get("/api/insights/gaps").json()
    names = [p["name"] for p in g["providers"]]
    assert names[0] == "Vetera" and "Testverzekeraar" in names
    feats = {f["feature"]["key"]: f for f in g["features"]}
    assert feats["dek_diefstal"]["known"] == 2 and feats["dek_brand"]["known"] == 0
    # passagezoeker vindt 'brand' in het testdocument
    fid = feats["dek_brand"]["feature"]["id"]
    sug = client.get("/api/insights/gaps/suggest", params={"product_id": cp["id"], "feature_id": fid}).json()
    assert sug and "brand" in sug[0]["snippet"].lower() and sug[0]["version_id"]
    # adviseur: klopt niet → melding voor teamleider
    card = client.get(f"/api/insights/talkcard/{comp['id']}").json()
    fin = card["competitor_better"][0]["other_finding_id"]
    assert client.post("/api/insights/feedback", json={"provider_id": comp["id"], "feature": "Pechhulp", "note": "Klant zegt anders",
                                                        "finding_id": fin}).status_code == 200
    assert client.get("/api/insights/gaps").json()["feedback"][0]["title"].startswith("Klopt niet: Testverzekeraar")
    # offerte van een klant
    assert client.post("/api/insights/offers", json={"provider_id": comp["id"], "amount": "-5"}).status_code == 422
    r = client.post("/api/insights/offers", json={"provider_id": comp["id"], "amount": "12,50", "period": "maand",
                                                   "level": "wa_volledig_casco", "build_year": 1972, "vehicle": "auto"}).json()
    assert r["annual_premium"] == 150
    p = client.get("/api/premiums", params={"provider_id": comp["id"]}).json()[0]
    assert p["observation_type"] == "handmatige_offerte" and p["build_year"] == 1972 and p["visibility"] == "niet_publiek"
