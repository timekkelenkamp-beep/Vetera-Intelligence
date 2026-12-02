"""Gesprekscoach: ontdekvragen, bezwaren, prijs, schadeverhalen, spiekbrief, afsluiten, leren en oefenen."""
from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from ..db import get_db
from ..services import sales

router = APIRouter(prefix="/api/sales", tags=["sales"])


def _run(fn, *a, **kw):
    try:
        return fn(*a, **kw)
    except ValueError as exc:
        raise HTTPException(422, str(exc)) from exc


@router.get("/discovery")
def discovery(provider_id: int | None = None, vehicle: str = "auto", level: str | None = None, persona: str | None = None,
              db: Session = Depends(get_db)):
    return _run(sales.discovery, db, provider_id, vehicle, level, persona)


@router.get("/objections/{provider_id}")
def objection_menu(provider_id: int, vehicle: str = "auto", level: str | None = None, persona: str | None = None,
                   db: Session = Depends(get_db)):
    return _run(sales.objection_menu, db, provider_id, vehicle, level, persona)


@router.get("/objection/{provider_id}")
def objection(provider_id: int, key: str, vehicle: str = "auto", level: str | None = None, persona: str | None = None,
              skip: str | None = None, db: Session = Depends(get_db)):
    return _run(sales.objection, db, key, provider_id, vehicle, level, persona, skip)


@router.get("/match")
def match(q: str, provider_id: int | None = None, db: Session = Depends(get_db)):
    return sales.match_objection(db, q, provider_id)


@router.get("/price/{provider_id}")
def price(provider_id: int, vehicle: str = "auto", level: str | None = None, persona: str | None = None,
          skip: str | None = None, db: Session = Depends(get_db)):
    return _run(sales.price_context, db, provider_id, vehicle, level, persona, skip)


@router.get("/scenarios/{provider_id}")
def scenarios(provider_id: int, vehicle: str = "auto", level: str | None = None, persona: str | None = None,
              skip: str | None = None, db: Session = Depends(get_db)):
    return _run(sales.scenarios, db, provider_id, vehicle, level, persona, skip)


@router.get("/cheat/{provider_id}")
def cheat(provider_id: int, vehicle: str = "auto", level: str | None = None, persona: str | None = None,
          db: Session = Depends(get_db)):
    return _run(sales.cheat_sheet, db, provider_id, vehicle, level, persona)


@router.get("/closing/{provider_id}")
def closing(provider_id: int, vehicle: str = "auto", level: str | None = None, persona: str | None = None,
            relevant: str | None = None, skip: str | None = None, db: Session = Depends(get_db)):
    return _run(sales.closing, db, provider_id, vehicle, level, persona, relevant, skip)


@router.post("/tone")
def tone(data: dict):
    return sales.tone_check(str(data.get("text") or "")[:8000])


@router.post("/record")
def record(data: dict, db: Session = Depends(get_db)):
    return _run(sales.record, db, data)


@router.get("/stats")
def stats(days: int = 180, db: Session = Depends(get_db)):
    return sales.objection_stats(db, max(7, min(days, 730)))


@router.post("/scripts")
def propose(data: dict, db: Session = Depends(get_db)):
    return _run(sales.propose_script, db, data.get("objection_key") or "", data.get("text") or "", data.get("author"))


@router.patch("/scripts/{sid}")
def script_status(sid: int, data: dict, db: Session = Depends(get_db)):
    return _run(sales.set_script_status, db, sid, data.get("status") or "")


@router.get("/practice")
def practice(vehicle: str = "auto", n: int = 8, db: Session = Depends(get_db)):
    return sales.practice_quiz(db, vehicle, max(4, min(n, 16)))


@router.get("/summary")
def summary(answers: str | None = None):
    return sales.summarize(sales.parse_answers(answers))


@router.get("/followups")
def followups(adviser: str | None = None, status: str | None = "open", db: Session = Depends(get_db)):
    return sales.followups(db, adviser, status or None)


@router.post("/followups")
def add_followup(data: dict, db: Session = Depends(get_db)):
    return _run(sales.add_followup, db, data)


@router.patch("/followups/{fid}")
def update_followup(fid: int, data: dict, db: Session = Depends(get_db)):
    return _run(sales.update_followup, db, fid, data)


@router.delete("/followups/{fid}")
def delete_followup(fid: int, db: Session = Depends(get_db)):
    return sales.delete_followup(db, fid)


@router.get("/me")
def me(name: str | None = None, days: int = 90, db: Session = Depends(get_db)):
    return sales.my_progress(db, name, days)


@router.get("/client-sheet/{provider_id}")
def client_sheet(provider_id: int, vehicle: str = "auto", level: str | None = None, persona: str | None = None,
                 relevant: str | None = None, skip: str | None = None, answers: str | None = None,
                 db: Session = Depends(get_db)):
    return _run(sales.client_sheet, db, provider_id, vehicle, level, persona, relevant, skip, answers)
