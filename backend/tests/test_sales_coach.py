"""Gesprekscoach (synthetisch): ontdekvragen, bezwaren, prijs, schadeverhalen, spiekbrief, afsluiten, leren, oefenen, vangrails."""
from tests.test_roles_startpack import _diff_setup


def test_discovery_orders_opportunities_first(client):
    vet, comp, vp, cp = _diff_setup(client)   # Vetera ruimer: diefstal; concurrent ruimer: pechhulp, km
    d = client.get("/api/sales/discovery", params={"provider_id": comp["id"]}).json()
    qs = d["questions"]
    assert qs[0]["tag"] == "kans" and qs[0]["key"] == "stalling"           # diefstal zit in de stallingsvraag
    tags = {q["key"]: q["tag"] for q in qs}
    assert tags["km"] == "risico" and tags["pech"] == "risico" and tags["circuit"] == "neutraal"
    assert all(q["options"] for q in qs)
    generic = client.get("/api/sales/discovery").json()
    assert all(q["tag"] == "neutraal" for q in generic["questions"])


def test_objections_feature_cases_and_guardrails(client):
    vet, comp, vp, cp = _diff_setup(client)
    get = lambda key: client.get(f"/api/sales/objection/{comp['id']}", params={"key": key}).json()  # noqa: E731
    better = get("kenmerk:dek_diefstal")
    assert better["verdict"] == "vetera" and "Vetera ruimer" in better["steps"][1]["text"]
    worse = get("kenmerk:dek_pechhulp")
    assert worse["verdict"] == "concurrent" and worse["steps"][0]["text"].startswith("Dat klopt")
    assert "Diefstal" in worse["steps"][2]["text"]                          # eerlijk + tegenwicht
    assert worse["careful"]                                                 # bron niet gecontroleerd → voorzichtig
    unknown = get("kenmerk:dek_storm")
    assert unknown["verdict"] == "onbekend" and unknown["action"] == "uitzoeken"
    assert "niet verzekerd" not in unknown["steps"][1]["text"].lower().replace("‘dat is daar niet verzekerd’", "")
    price = get("prijs")
    assert "prijs" in price["tools"] and "Diefstal" in price["steps"][2]["text"] and price["note"]
    # wat de klant niet belangrijk vindt, valt weg als argument
    skipped = client.get(f"/api/sales/objection/{comp['id']}", params={"key": "prijs", "skip": "dek_diefstal"}).json()
    assert "Diefstal" not in skipped["steps"][2]["text"]
    assert client.get(f"/api/sales/objection/{comp['id']}", params={"key": "onzin"}).status_code == 422
    menu = client.get(f"/api/sales/objections/{comp['id']}").json()
    assert len(menu["fixed"]) == 7 and menu["features"][0]["verdict"] == "concurrent"


def test_match_objection_text(client):
    vet, comp, vp, cp = _diff_setup(client)
    m = client.get("/api/sales/match", params={"q": "Bij Testverzekeraar is het veel goedkoper"}).json()
    assert m["keys"][0] == "prijs" and m["provider_id"] == comp["id"]
    m2 = client.get("/api/sales/match", params={"q": "daar is de diefstal beter verzekerd"}).json()
    assert m2["keys"][0] == "kenmerk:dek_diefstal"
    m3 = client.get("/api/sales/match", params={"q": "ik wil het eerst met mijn partner overleggen"}).json()
    assert "nadenken" in m3["keys"]


def test_price_scenarios_cheat_closing(client):
    vet, comp, vp, cp = _diff_setup(client)
    feats = {f["key"]: f["id"] for f in client.get("/api/features").json()}
    client.post("/api/findings", json={"product_id": vp["id"], "feature_id": feats["er_standaard"], "status": "voorwaardelijk", "value_text": "€ 150"})
    client.post("/api/findings", json={"product_id": cp["id"], "feature_id": feats["er_standaard"], "status": "voorwaardelijk", "value_text": "€ 250 per schade"})
    p = client.get(f"/api/sales/price/{comp['id']}").json()
    assert p["deductible"]["vetera"] == 150 and p["deductible"]["other"] == 250
    assert p["offers"]["other"] is None                       # niets geschat
    assert any(s["feature"] == "Diefstal" for s in p["strengths"])
    sc = client.get(f"/api/sales/scenarios/{comp['id']}").json()
    keys = [s["key"] for s in sc["scenarios"]]
    assert keys[0] == "diefstal" and sc["scenarios"][0]["outcome"] == "vetera" and "illustratie" in sc["note"]
    assert "circuit" not in keys                              # niets bekend → geen verhaal
    ch = client.get(f"/api/sales/cheat/{comp['id']}").json()
    assert ch["strengths"][0]["feature"] in ("Diefstal", "Eigen risico") and ch["honest"]
    assert [o["key"] for o in ch["objections"]] == ["prijs", "loyaliteit", "nadenken"]
    cl = client.get(f"/api/sales/closing/{comp['id']}", params={"relevant": "dek_diefstal"}).json()
    assert "{naam}" in cl["mail"] and "polisvoorwaarden zijn leidend" in cl["mail"] and "diefstal" in cl["suggestions"][0]
    assert "Testverzekeraar" not in cl["mail"]                # niet over de concurrent in de mail


def test_tone_check(client):
    w = client.post("/api/sales/tone", json={"text": "Bij ons is alles gedekt, gegarandeerd. Die andere is slecht."}).json()
    whys = " ".join(x["why"] for x in w)
    assert "Altijd/alles" in whys and "garanties" in whys and "Negatief" in whys and "polisvoorwaarden" in whys.lower()
    ok = client.post("/api/sales/tone", json={"text": "Diefstal is bij Vetera gedekt. De polisvoorwaarden zijn leidend."}).json()
    assert ok == []


def test_record_stats_and_scripts(client):
    vet, comp, vp, cp = _diff_setup(client)
    r = client.post("/api/sales/record", json={"provider_id": comp["id"], "objection": "prijs", "argument": "dek_diefstal",
                                               "outcome": "behouden"}).json()
    assert r["objection"] == "prijs"
    client.post("/api/sales/record", json={"provider_id": comp["id"], "objection": "prijs", "outcome": "verloren"})
    client.post("/api/sales/record", json={"provider_id": comp["id"], "objection": "kenmerk:dek_pechhulp", "outcome": "verloren"})
    assert client.post("/api/sales/record", json={"provider_id": comp["id"], "objection": "verzonnen"}).json()["objection"] is None
    st = {s["key"]: s for s in client.get("/api/sales/stats").json()}
    assert st["prijs"]["used"] == 2 and st["prijs"]["rate"] == 50
    assert st["kenmerk:dek_pechhulp"]["label"] == "Kenmerk: Pechhulp" and st["gedoe"]["used"] == 0
    # teamleider ziet ook de reden in de verliesanalyse
    assert client.get("/api/insights/losses").json()["lost"] == 2
    # tekst met verboden claim wordt geweigerd
    assert client.post("/api/sales/scripts", json={"objection_key": "prijs", "text": "Wij zijn altijd de goedkoopste, gegarandeerd."}).status_code == 422
    s = client.post("/api/sales/scripts", json={"objection_key": "prijs", "author": "Sanne",
                                                "text": "Vraag eerst naar het eigen risico in hun offerte en reken dan per maand."}).json()
    o = client.get(f"/api/sales/objection/{comp['id']}", params={"key": "prijs"}).json()
    assert o["scripts"] == []                                 # pas na goedkeuring zichtbaar
    client.patch(f"/api/sales/scripts/{s['id']}", json={"status": "goedgekeurd"})
    o = client.get(f"/api/sales/objection/{comp['id']}", params={"key": "prijs"}).json()
    assert o["scripts"][0]["author"] == "Sanne"
    ch = client.get(f"/api/sales/cheat/{comp['id']}").json()
    assert ch["objections"][0]["key"] == "prijs" and ch["objections"][0]["heard"] == 2 and ch["objections"][0]["script"]


def test_practice_quiz_and_board(client):
    vet, comp, vp, cp = _diff_setup(client)
    qs = client.get("/api/sales/practice", params={"n": 8}).json()
    assert 4 <= len(qs) <= 8
    kinds = {q["kind"] for q in qs}
    assert kinds == {"kenmerk", "gesprek"}
    for q in qs:
        assert len(q["options"]) == 4 and 0 <= q["answer"] < 4 and q["explain"]
        bad = q["options"][q["answer"]].lower()
        assert "alleen vandaag" not in bad and "gegarandeerd" not in bad and "alles gedekt" not in bad
    assert not any("storm" in q["says"].lower() for q in qs)        # Vetera onbekend → geen oefenvraag
    client.post("/api/insights/quiz/results", json={"name": "Sanne", "score": 6, "total": 8, "kind": "bezwaren"})
    client.post("/api/insights/quiz/results", json={"name": "Joris", "score": 3, "total": 4})
    assert [x["name"] for x in client.get("/api/insights/quiz/board", params={"kind": "bezwaren"}).json()] == ["Sanne"]
    assert [x["name"] for x in client.get("/api/insights/quiz/board").json()] == ["Joris"]


def test_ai_coach_dry_run(client):
    vet, comp, vp, cp = _diff_setup(client)
    r = client.post("/api/ai/roleplay", json={"provider_id": comp["id"], "messages": [{"role": "adviseur", "text": "Goedemiddag"}],
                                              "dry_run": True}).json()
    assert r["preview"]["kind"] == "oefenen" and "Testverzekeraar" in r["preview"]["text_excerpt"]
    m = client.post("/api/ai/followup-mail", json={"provider_id": comp["id"], "keys": ["dek_diefstal"],
                                                   "draft": "Beste {naam}, ...", "dry_run": True}).json()
    assert m["preview"]["kind"] == "vervolgmail"
    assert m["preview"]["sent"]["items"].get("finding", 0) == 2      # alleen het gekozen kenmerk, beide kanten
    # zonder sleutel geen echte aanroep
    assert client.post("/api/ai/roleplay", json={"provider_id": comp["id"], "messages": []}).status_code in (503, 403)
