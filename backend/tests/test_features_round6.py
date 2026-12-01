"""Weging, klanttypes, betrouwbaarheid, marktstandaard, verliesanalyse, ontbrekende documenten, trends, prijscheck (synthetisch)."""
from tests.test_roles_startpack import _diff_setup


def _feats(client):
    return {f["key"]: f for f in client.get("/api/features").json()}


def test_weighted_score_persona_reliability(client):
    vet, comp, vp, cp = _diff_setup(client)
    f = _feats(client)
    assert f["dek_diefstal"]["weight"] == 3 and f["dek_wa"]["weight"] == 1 and f["dek_storm"]["weight"] == 2
    r = client.get(f"/api/insights/talkcard/{comp['id']}").json()
    # diefstal (3) voor Vetera; pechhulp (3) + km (3) voor de concurrent
    assert r["score"] == {"vetera": 3, "other": 6}
    item = r["vetera_better"][0]
    assert item["weight"] == 3 and item["weight_label"] == "belangrijk" and item["impact"]
    rel = r["reliability"]
    assert rel["total"] > 0 and 0 <= rel["pct_known"] <= 100 and rel["level"] in ("goed", "matig", "laag")
    # klanttype rally: pechhulp 2, km 1 → gelijkspel; ander klanttype geeft andere score
    rr = client.get(f"/api/insights/talkcard/{comp['id']}", params={"persona": "rally"}).json()
    assert rr["persona"] == "rally" and rr["score"] == {"vetera": 3, "other": 3}
    # gewicht aanpassen door teamleider
    assert client.patch(f"/api/features/{f['dek_diefstal']['id']}", json={"weight": 5}).status_code == 422
    assert client.patch(f"/api/features/{f['dek_diefstal']['id']}", json={"weight": 1}).status_code == 200
    r2 = client.get(f"/api/insights/talkcard/{comp['id']}").json()
    assert r2["score"]["vetera"] == 1


def test_persona_list_and_ranking(client):
    vet, comp, vp, cp = _diff_setup(client)
    lst = client.get("/api/insights/personas/list").json()
    assert {x["key"] for x in lst} >= {"toer", "rally", "verzamelaar"}
    data = client.get("/api/insights/personas", params={"vehicle": "auto"}).json()["personas"]
    by = {p["key"]: p for p in data}
    assert by["standaard"]["worse"] == 1 and by["standaard"]["rows"][0]["net"] == -3
    assert by["rally"]["equal"] == 1
    assert "Pechhulp" in by["standaard"]["weaknesses"] or any("pech" in w.lower() for w in by["standaard"]["weaknesses"])


def _extra(client, name, status, value=None):
    p = client.post("/api/providers", json={"name": name, "provider_type": "verzekeraar"}).json()
    client.patch(f"/api/providers/{p['id']}", json={"status": "actief"})
    pr = client.post("/api/products", json={"provider_id": p["id"], "name": f"{name} Oldtimer", "vehicle_category": "auto"}).json()
    f = _feats(client)
    client.post("/api/findings", json={"product_id": pr["id"], "feature_id": f["dek_diefstal"]["id"], "status": status})
    client.post("/api/findings", json={"product_id": pr["id"], "feature_id": f["geb_km_beperking"]["id"], "status": "voorwaardelijk",
                                       "value_text": value})
    return p


def test_market_standard(client):
    vet, comp, vp, cp = _diff_setup(client)
    _extra(client, "Alfa Test", "voorwaardelijk", "max. 7.500 km")
    _extra(client, "Beta Test", "voorwaardelijk", "tot 10.000 km per jaar")
    ms = {x["key"]: x for x in client.get("/api/insights/market-standard", params={"vehicle": "auto"}).json()}
    d = ms["dek_diefstal"]
    assert d["known"] == 3 and d["standard_status"] == "voorwaardelijk" and d["position"] == "boven"
    km = ms["geb_km_beperking"]
    assert km["standard_number"] == 7500 and "7.500" in km["standard"] and km["position"] == "onder" and km["vetera_number"] == 5000
    assert ms["dek_pechhulp"]["position"] == "te_weinig"          # minder dan 3 bekend
    assert ms["dek_storm"]["position"] == "te_weinig"


def test_losses_missing_docs_trends_pricecheck(client):
    vet, comp, vp, cp = _diff_setup(client)
    m = client.post("/api/insights/mentions", json={"provider_id": comp["id"], "reason": "dekking", "outcome": "verloren"}).json()
    client.post("/api/insights/mentions", json={"provider_id": comp["id"], "reason": "prijs", "outcome": "behouden"})
    assert m
    lo = client.get("/api/insights/losses").json()
    assert lo["lost"] == 1 and lo["kept"] == 1
    p = lo["providers"][0]
    assert p["name"] == "Testverzekeraar" and p["competitor_better"] and "aantoonbaar beter" in p["conclusion"]

    md = client.get("/api/insights/documents/missing").json()
    t = next(x for x in md if x["name"] == "Testverzekeraar")
    assert set(t["missing"]) == {"polisvoorwaarden", "verzekeringskaart"}

    tr = client.get("/api/insights/trends").json()
    assert tr["features"] == [] and tr["documents_changed"] == []

    prof = client.get("/api/profiles").json()
    pid = prof[0]["id"] if prof else client.post("/api/profiles", json={"name": "Test", "vehicle_category": "auto"}).json()["id"]
    pc = client.get("/api/insights/price-check", params={"profile_id": pid}).json()
    row = next(x for x in pc["rows"] if x["name"] == "Testverzekeraar")
    assert row["due"] and row["last"] is None and row["product_id"] == cp["id"]
    assert pc["rows"][0]["is_reference"]
    client.post("/api/premiums", json={"provider_id": comp["id"], "product_id": cp["id"], "profile_id": pid, "amount": 321,
                                       "period": "jaar", "observation_type": "proefberekening"})
    row = next(x for x in client.get("/api/insights/price-check", params={"profile_id": pid}).json()["rows"] if x["name"] == "Testverzekeraar")
    assert not row["due"] and row["last"]["annual"] == 321
