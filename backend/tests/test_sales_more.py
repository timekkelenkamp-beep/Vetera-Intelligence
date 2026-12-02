"""Vraagtechniek, opvolglijst, voortgang, klantvergelijking, werklijst, deze week, invulhulp en teamleidercode."""
from datetime import date, timedelta

from tests.test_roles_startpack import _diff_setup


def test_discovery_spin_and_summary(client):
    vet, comp, vp, cp = _diff_setup(client)
    d = client.get("/api/sales/discovery", params={"provider_id": comp["id"]}).json()
    q = d["questions"][0]
    assert q["open"] and q["probe"] and q["implication"] and q["payoff"] and q["block"] in d["blocks"]
    assert all(o["summary"] for o in q["options"])
    assert d["core"][0] == "stalling" and len(d["core"]) <= 4
    assert len(d["technique"]["rules"]) >= 5
    # vragen bevatten geen beweringen over verzekeraars
    for x in d["questions"]:
        for k in ("open", "probe", "implication", "payoff"):
            assert "Vetera" not in x[k] and "Testverzekeraar" not in x[k]
    s = client.get("/api/sales/summary", params={"answers": "km:veel,stalling:garage,onzin:x"}).json()
    assert s["text"] == "Als ik het goed begrijp: u rijdt meer dan 7.500 km per jaar en het staat in een afgesloten garage. Klopt dat?"
    assert client.get("/api/sales/summary").json()["text"] == ""


def test_followups_without_personal_data(client):
    vet, comp, vp, cp = _diff_setup(client)
    today = date.today().isoformat()
    for bad in ("Jan Jansen", "jan@example.nl", "0612345678", "Dorpsstraat 12", ""):
        assert client.post("/api/sales/followups", json={"reference": bad, "due_date": today}).status_code == 422
    a = client.post("/api/sales/followups", json={"reference": "OFF-2026-118", "due_date": today, "adviser": "Sanne",
                                                  "provider_id": comp["id"], "objection": "nadenken"}).json()
    assert a["today"] and a["provider"] == "Testverzekeraar" and a["objection_label"] == "Ik denk erover na"
    later = (date.today() + timedelta(days=3)).isoformat()
    client.post("/api/sales/followups", json={"reference": "OFF-2026-119", "due_date": later, "adviser": "Joris"})
    mine = client.get("/api/sales/followups", params={"adviser": "sanne"}).json()
    assert [x["reference"] for x in mine["items"]] == ["OFF-2026-118"] and mine["today"] == 1
    client.patch(f"/api/sales/followups/{a['id']}", json={"status": "afgerond"})
    assert client.get("/api/sales/followups", params={"adviser": "Sanne"}).json()["items"] == []
    assert client.delete(f"/api/sales/followups/{a['id']}").json()["ok"]


def test_my_progress_is_personal(client):
    vet, comp, vp, cp = _diff_setup(client)
    client.post("/api/sales/record", json={"provider_id": comp["id"], "objection": "prijs", "outcome": "behouden", "adviser": "Sanne"})
    client.post("/api/sales/record", json={"provider_id": comp["id"], "objection": "prijs", "outcome": "verloren", "adviser": "sanne"})
    client.post("/api/sales/record", json={"provider_id": comp["id"], "objection": "prijs", "outcome": "verloren", "adviser": "Joris"})
    client.post("/api/insights/quiz/results", json={"name": "Sanne", "score": 4, "total": 8, "kind": "bezwaren"})
    client.post("/api/insights/quiz/results", json={"name": "Sanne", "score": 7, "total": 8, "kind": "bezwaren"})
    me = client.get("/api/sales/me", params={"name": "Sanne"}).json()
    assert me["conversations"] == 2 and me["rate"] == 50
    assert me["quiz"]["bezwaren"] == {"rounds": 2, "best": 88, "last": 88, "first": 50}
    assert "Joris" not in str(me) and "ranglijst" in me["note"]
    assert client.get("/api/sales/me").json()["name"] is None


def test_client_sheet(client):
    vet, comp, vp, cp = _diff_setup(client)
    sh = client.get(f"/api/sales/client-sheet/{comp['id']}",
                    params={"relevant": "dek_diefstal,dek_pechhulp", "answers": "stalling:garage"}).json()
    assert [x["key"] for x in sh["better"]] == ["dek_diefstal"]
    assert [x["key"] for x in sh["honest"]] == ["dek_pechhulp"]          # eerlijk: ruimer bij de concurrent
    assert sh["situation"] == ["het staat in een afgesloten garage"]
    assert "polisvoorwaarden zijn leidend" in sh["note"] and sh["date"]
    skipped = client.get(f"/api/sales/client-sheet/{comp['id']}", params={"skip": "dek_diefstal"}).json()
    assert skipped["better"] == []


def test_worklist_weekly_priorities(client):
    vet, comp, vp, cp = _diff_setup(client)
    pr = client.get("/api/insights/vetera-priorities").json()
    assert pr["items"][0]["key"] == "dek_storm" and pr["items"][0]["gain"] == 1   # bekend bij de concurrent
    assert all(x["key"] != "dek_diefstal" for x in pr["items"])                   # al bekend bij Vetera
    client.post("/api/sales/scripts", json={"objection_key": "prijs", "text": "Vraag naar het eigen risico in hun offerte."})
    client.post("/api/sales/record", json={"provider_id": comp["id"], "objection": "prijs", "outcome": "behouden"})
    wl = client.get("/api/insights/worklist").json()
    keys = {i["key"]: i for i in wl["items"]}
    assert keys["scripts"]["count"] == 1 and keys["vetera"]["count"] >= 1 and "aicode" in keys
    assert all(i["link"].startswith("/") for i in wl["items"])
    wk = client.get("/api/insights/weekly").json()
    assert wk["conversations"] == 1 and wk["kept"] == 1 and wk["objections"][0]["key"] == "prijs" and wk["scripts"] == 1


def test_ai_code_server_side(client):
    vet, comp, vp, cp = _diff_setup(client)
    body = {"provider_id": comp["id"], "messages": [{"role": "adviseur", "text": "Hallo"}], "dry_run": True}
    assert client.post("/api/ai/roleplay", json=body).status_code == 200            # nog geen code ingesteld
    assert client.post("/api/settings/ai-code", json={"new": "kort"}).status_code == 422
    assert client.post("/api/settings/ai-code", json={"new": "geheim123"}).json()["code_required"]
    assert client.get("/api/ai/status").json()["code_required"] is True
    s = client.get("/api/settings").json()
    assert "ai_code_hash" not in s and s["_ai_code"] is True
    assert client.post("/api/ai/roleplay", json=body).status_code == 403            # ook een preview
    assert client.post("/api/ai/roleplay", json=body, headers={"X-AI-Code": "fout"}).status_code == 403
    assert client.post("/api/ai/roleplay", json=body, headers={"X-AI-Code": "geheim123"}).status_code == 200
    assert client.post("/api/startpack/analyze", json={"dry_run": True}).status_code == 403
    # lokale gesprekskaart (zonder AI) blijft werken
    r = client.post("/api/ai/sales-card", json={"competitor_product_id": cp["id"], "use_ai": False})
    assert r.status_code != 403
    # wijzigen/verwijderen vraagt de oude code
    assert client.post("/api/settings/ai-code", json={"old": "fout", "new": ""}).status_code == 403
    assert client.post("/api/settings/ai-code", json={"old": "geheim123", "new": ""}).json()["code_required"] is False
    assert client.post("/api/ai/roleplay", json=body).status_code == 200
