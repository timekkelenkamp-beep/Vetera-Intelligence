"""Vaste teamleidercode: eenmalig gezet, alleen als hash, controle met pauze na foute pogingen."""
import pytest
from fastapi.testclient import TestClient


@pytest.fixture()
def coded(tmp_path, monkeypatch):
    monkeypatch.setenv("VETERA_DATA_DIR", str(tmp_path / "data"))
    monkeypatch.setenv("VETERA_ANTHROPIC_API_KEY", "")
    monkeypatch.setenv("VETERA_AUTO_STARTPACK", "false")
    monkeypatch.setenv("VETERA_TEAM_CODE_DEFAULT", "true")
    from app import config, db
    from app.services import ai_guard
    ai_guard._fails.clear()
    config.get_settings.cache_clear()
    db.reset_engine()
    from app.main import app
    with TestClient(app) as c:
        yield c
    db.reset_engine()
    config.get_settings.cache_clear()


def test_default_team_code(coded):
    s = coded.get("/api/settings").json()
    assert s["_ai_code"] is True and "ai_code_hash" not in s
    assert coded.post("/api/settings/team-code-check", json={"code": "123456"}).json() == {"ok": False, "required": True}
    r = coded.post("/api/settings/team-code-check", json={"code": "691996"}).json()
    assert r["ok"] is True and "691996" not in str(r)
    body = {"provider_id": 1, "messages": [{"role": "adviseur", "text": "Hallo"}], "dry_run": True}
    assert coded.post("/api/ai/roleplay", json=body).status_code == 403             # AI vraagt dezelfde code
    # te vaak fout → pauze, ook voor de goede code
    for _ in range(5):
        coded.post("/api/settings/team-code-check", json={"code": "000000"})
    r = coded.post("/api/settings/team-code-check", json={"code": "691996"}).json()
    assert r["ok"] is False and r["wait"] > 0


def test_default_code_only_once(coded):
    from app.db import SessionLocal
    from app.services import ai_guard
    assert coded.post("/api/settings/ai-code", json={"old": "691996", "new": "anders99"}).json()["code_required"]
    with SessionLocal() as db:
        assert ai_guard.ensure_default_code(db) is False                           # gewijzigde code blijft staan
        assert ai_guard.check(db, "anders99") and not ai_guard.check(db, "691996")


def test_no_code_role_is_open(client):
    assert client.post("/api/settings/team-code-check", json={"code": ""}).json() == {"ok": True, "required": False}
