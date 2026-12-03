"""Het gesprek leiden: situatie, koopstijl, prioriteiten, bezwaren voorkomen, marktvergelijking zonder concurrent."""
from tests.test_roles_startpack import _diff_setup


def test_meta_lists_everything(client):
    m = client.get("/api/sales/meta").json()
    keys = {s["key"] for s in m["situations"]}
    assert {"nieuw", "overstap", "behoud", "gevoelig", "klacht", "terugbellen"} <= keys
    assert next(s for s in m["situations"] if s["key"] == "klacht")["sales"] is False
    assert {s["key"] for s in m["styles"]} >= {"analyticus", "prijsjager", "twijfelaar"}
    assert {p["key"] for p in m["priorities"]} >= {"premie", "waarde", "pech", "service"}
    assert set(m["layers"]) == {"voertuig", "gebruik", "stalling", "ervaring", "wensen", "besluit"}


def test_discovery_by_situation_and_layers(client):
    _diff_setup(client)
    d = client.get("/api/sales/discovery", params={"situation": "nieuw", "priorities": "diefstal"}).json()
    assert d["market"] is True and d["competitor"] == "andere verzekeraars"
    keys = [q["key"] for q in d["questions"]]
    assert "aankoop" in keys and "beslisser" in keys
    assert "looptijd" not in keys and "ervaring_verzekeraar" not in keys     # niet bij een nieuw voertuig
    assert all(q["layer"] in d["layers"] for q in d["questions"])
    assert d["core"][0] in ("aankoop", "staat", "waarde", "stalling", "km", "wanneer")
    assert {p["key"] for p in d["prevent"]} >= {"prijs", "nadenken"}
    o = client.get("/api/sales/discovery", params={"situation": "overstap"}).json()
    assert "looptijd" in [q["key"] for q in o["questions"]]


def test_market_mode_without_competitor(client):
    """Geen concurrent (provider 0): alles vergelijkt met de marktstandaard en zegt 'de meeste verzekeraars'."""
    _diff_setup(client)
    o = client.get("/api/sales/objection/0", params={"key": "prijs", "situation": "nieuw"})
    assert o.status_code == 200
    assert "een andere verzekeraar" in o.json()["says"] or "verzekeraar" in o.json()["says"]
    for path in ("compare/0", "objections/0", "price/0", "scenarios/0", "cheat/0", "closing/0", "client-sheet/0"):
        r = client.get(f"/api/sales/{path}")
        assert r.status_code == 200, path
        assert r.json()["market"] is True, path
    cmp = client.get("/api/sales/compare/0").json()
    assert isinstance(cmp["same"], int) and isinstance(cmp["unknown"], int)            # voor de scorebalk


def test_plan_signals_and_summary(client):
    vet, comp, vp, cp = _diff_setup(client)
    p = client.get("/api/sales/plan", params={"situation": "gevoelig", "style": "twijfelaar", "provider_id": 0}).json()
    assert p["situation"]["sensitive"] is True and p["trial_close"] is None
    assert any("druk" in d.lower() for d in p["donts"])
    assert p["style"]["label"] == "Twijfelaar" and p["agenda"]
    p2 = client.get("/api/sales/plan", params={"situation": "overstap", "provider_id": comp["id"], "priorities": "pech"}).json()
    assert p2["competitor"] == comp["name"]
    assert [x["feature"] for x in p2["early_honest"]] == ["Pechhulp"]        # eerlijk punt zelf vroeg noemen
    assert p2["priorities"][0]["ladder"]
    s = client.get("/api/sales/signals", params={"q": "Net gekocht! Wat kost het? Ik moet het nog met mijn vrouw overleggen"}).json()
    assert s["situation"] == "nieuw" and s["style"] == "prijsjager"
    assert {f["key"] for f in s["flags"]} == {"samen", "prijs_vroeg"}
    assert client.get("/api/sales/signals", params={"q": "het is een erfenis van mijn vader"}).json()["situation"] == "gevoelig"
    m = client.get("/api/sales/match", params={"q": "het is me te duur, ik heb hem geërfd"}).json()
    assert "prijs" in m["keys"] and m["signals"]["situation"] == "gevoelig"
    sm = client.get("/api/sales/summary", params={"answers": "aankoop:net,beslisser:samen", "priorities": "waarde"}).json()
    assert sm["text"] == ("Als ik het goed begrijp: u heeft het voertuig net gekocht, u beslist samen met iemand en voor u "
                          "telt vooral de waarde vergoed bij total loss. Klopt dat?")


def test_closing_refers_back_to_priorities(client):
    vet, comp, vp, cp = _diff_setup(client)
    c = client.get(f"/api/sales/closing/{comp['id']}", params={"priorities": "diefstal", "situation": "overstap"}).json()
    assert c["suggestions"][0].startswith("U zei dat diefstal en stalling goed geregeld voor u het belangrijkst is")
    assert c["trial_close"]
    h = client.get(f"/api/sales/closing/{comp['id']}", params={"priorities": "pech"}).json()
    assert "Eerlijk is eerlijk" in h["suggestions"][0]
    g = client.get(f"/api/sales/closing/{comp['id']}", params={"situation": "gevoelig"}).json()
    assert g["sensitive"] is True and not any("vandaag" in x for x in g["suggestions"])
    sh = client.get(f"/api/sales/client-sheet/{comp['id']}", params={"priorities": "diefstal,pech"}).json()
    assert sh["priorities"] == ["Diefstal en stalling goed geregeld", "Hulp bij pech"]


def test_record_situation_style_and_stats(client):
    vet, comp, vp, cp = _diff_setup(client)
    r = client.post("/api/sales/record", json={"situation": "nieuw", "style": "prijsjager", "objection": "prijs",
                                               "outcome": "behouden"}).json()
    assert r["situation"] == "nieuw" and r["style"] == "prijsjager"
    client.post("/api/sales/record", json={"provider_id": comp["id"], "situation": "nieuw", "outcome": "verloren"})
    assert client.post("/api/sales/record", json={"outcome": "behouden"}).status_code == 422
    st = client.get("/api/sales/situation-stats").json()
    row = next(x for x in st["situations"] if x["key"] == "nieuw")
    assert row["used"] == 2 and row["rate"] == 50 and row["top_objection"] == "Het is goedkoper"
    assert st["styles"][0]["key"] == "prijsjager"
    # verliesanalyse slaat gesprekken zonder concurrent over
    assert client.get("/api/insights/losses").status_code == 200


def test_scripts_per_situation_and_sensitive_tone(client):
    _diff_setup(client)
    bad = client.post("/api/sales/scripts", json={"objection_key": "nadenken", "situation": "gevoelig",
                                                  "text": "Als u vandaag beslist krijgt u korting."})
    assert bad.status_code == 422
    ok = client.post("/api/sales/scripts", json={"objection_key": "nadenken", "situation": "gevoelig",
                                                 "text": "Neem gerust de tijd. Zal ik het op papier zetten?"}).json()
    client.patch(f"/api/sales/scripts/{ok['id']}", json={"status": "goedgekeurd"})
    o_sens = client.get("/api/sales/objection/0", params={"key": "nadenken", "situation": "gevoelig"}).json()
    o_other = client.get("/api/sales/objection/0", params={"key": "nadenken", "situation": "overstap"}).json()
    assert [s["situation"] for s in o_sens["scripts"]] == ["gevoelig"]
    assert o_other["scripts"] == []                                          # alleen voor die situatie
    t = client.post("/api/sales/tone", json={"text": "Alleen nu korting", "situation": "gevoelig"}).json()
    assert any("Gevoelig" in w["why"] for w in t)
    assert not any("Gevoelig" in w["why"] for w in client.post("/api/sales/tone", json={"text": "korting"}).json())


def test_style_quiz(client):
    q = client.get("/api/sales/practice", params={"kind": "stijl", "n": 6}).json()
    assert q and {x["kind"] for x in q} <= {"stijl", "situatie"}
    assert all(0 <= x["answer"] < len(x["options"]) for x in q)
