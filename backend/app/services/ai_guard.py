"""Teamleidercode voor AI: zonder de juiste code weigert de server elke AI-aanroep (ook een preview).

De code wordt alleen als gezouten PBKDF2-hash opgeslagen (instelling ``ai_code_hash``) en nooit teruggegeven."""
from __future__ import annotations

import hashlib
import hmac
import secrets

from fastapi import Depends, HTTPException, Request
from sqlalchemy.orm import Session

from ..db import get_db
from .common import audit
from .settings_store import get_setting, set_setting

KEY = "ai_code_hash"
HEADER = "X-AI-Code"
ITER = 120_000


def _hash(code: str, salt: str) -> str:
    return hashlib.pbkdf2_hmac("sha256", code.encode(), bytes.fromhex(salt), ITER).hex()


def required(db: Session) -> bool:
    v = get_setting(db, KEY, None)
    return bool(isinstance(v, dict) and v.get("hash"))


def check(db: Session, code: str | None) -> bool:
    v = get_setting(db, KEY, None)
    if not (isinstance(v, dict) and v.get("hash")):
        return True
    if not code:
        return False
    return hmac.compare_digest(_hash(code, v["salt"]), v["hash"])


def set_code(db: Session, old: str | None, new: str | None) -> dict:
    if required(db) and not check(db, old):
        raise ValueError("De huidige teamleidercode klopt niet.")
    new = (new or "").strip()
    if new and len(new) < 6:
        raise ValueError("Kies een code van minstens 6 tekens.")
    if new:
        salt = secrets.token_hex(16)
        set_setting(db, KEY, {"salt": salt, "hash": _hash(new, salt)})
    else:
        set_setting(db, KEY, None)
    audit(db, "setting", None, "ai_code", {"actie": "ingesteld" if new else "verwijderd"})
    db.commit()
    return {"code_required": bool(new)}


async def require_ai_code(request: Request, db: Session = Depends(get_db)) -> None:
    """Dependency voor AI-routes: elke POST vraagt de teamleidercode (als die is ingesteld)."""
    if request.method != "POST" or not required(db):
        return
    if request.url.path.endswith("/sales-card"):
        try:
            body = await request.json()
        except Exception:
            body = {}
        if isinstance(body, dict) and not body.get("use_ai"):
            return  # lokale gesprekskaart, geen AI
    if not check(db, request.headers.get(HEADER)):
        raise HTTPException(403, "Teamleidercode vereist voor AI.")
