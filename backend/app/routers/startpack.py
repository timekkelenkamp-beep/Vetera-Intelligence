from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from ..db import get_db
from ..models import Document, Finding, Product, Provider
from ..services import startpack as svc
from ..services.ai_guard import require_ai_code
from ..services.jobs import start_job

router = APIRouter(prefix="/api/startpack", tags=["startpakket"])


@router.get("/status")
def status(db: Session = Depends(get_db)):
    rows = []
    for p in db.scalars(select(Provider).order_by(Provider.is_reference.desc(), Provider.name)):
        pids = [x.id for x in p.products]
        docs = db.scalar(select(func.count(Document.id)).where(Document.provider_id == p.id)) or 0
        finds = db.scalar(select(func.count(Finding.id)).where(Finding.product_id.in_(pids),
                                                               Finding.is_current.is_(True))) if pids else 0
        rows.append({"id": p.id, "name": p.name, "website": p.website, "status": p.status, "market": p.market or "NL",
                     "segments": sorted({x.segment or "oldtimer" for x in p.products}),
                     "is_reference": p.is_reference, "products": len(pids),
                     "logo": f"/api/providers/{p.id}/logo" if p.logo_status == "goedgekeurd" else None, "documents": docs, "findings": finds or 0,
                     "note": p.verification_note if p.status == "afgewezen" else None})
    known = {c["name"].lower() for c in svc.COMPETITORS}
    missing = [c["name"] for c in svc.COMPETITORS if c["name"].lower() not in {r["name"].lower() for r in rows}]
    return {"providers": rows, "missing": missing, "known": sorted(known),
            "not_included": [{"name": n, "reason": r} for n, r in svc.NOT_INCLUDED]}


@router.post("/fetch")
def fetch(data: dict):
    reset = bool(data.get("reset"))
    if reset and data.get("confirm") != "WISSEN":
        raise HTTPException(422, "Typ WISSEN om te bevestigen dat alle gegevens worden verwijderd.")
    return {"job_id": start_job("startpakket", svc.fetch_all, reset)}


@router.post("/analyze", dependencies=[Depends(require_ai_code)])
def analyze(data: dict, db: Session = Depends(get_db)):
    plan = svc.analysis_plan(db)
    if data.get("dry_run", True):
        return {"preview": plan["preview"], "items": plan["items"]}
    from .ai import _check_ai
    _check_ai(db)
    if not plan["items"]:
        raise HTTPException(422, "Alle korte documenten zijn al geanalyseerd.")
    return {"job_id": start_job("vergelijking", svc.analyze_all, [i["version_id"] for i in plan["items"]])}


@router.post("/prefill")
def prefill(db: Session = Depends(get_db)):
    """Voorvergelijking (opnieuw) toepassen op de opgehaalde documenten; bestaande bevindingen blijven staan."""
    from ..services.prefill import apply_prefill
    return apply_prefill(db)
