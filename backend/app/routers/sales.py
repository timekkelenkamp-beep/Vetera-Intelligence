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


def _pid(provider_id: int | None) -> int | None:
    return provider_id or None  # 0 of leeg = geen concurrent: vergelijk met de markt


@router.get("/meta")
def meta():
    from ..services import conversation
    return {**conversation.catalog(), "objections": [{"key": k, "label": o["label"]} for k, o in sales.OBJECTIONS.items()]}


@router.get("/plan")
def plan(situation: str | None = None, style: str | None = None, profile: str | None = None, provider_id: int | None = None,
         vehicle: str = "auto", persona: str | None = None, priorities: str | None = None, db: Session = Depends(get_db)):
    from ..services import conversation
    return _run(conversation.plan, db, situation, style, profile, _pid(provider_id), vehicle, persona, priorities)


@router.get("/signals")
def signals(q: str):
    from ..services import conversation
    return conversation.signals(q[:2000])


@router.get("/situation-stats")
def situation_stats(days: int = 180, db: Session = Depends(get_db)):
    from ..services import conversation
    return conversation.situation_stats(db, max(7, min(days, 730)))


@router.get("/discovery")
def discovery(provider_id: int | None = None, vehicle: str = "auto", level: str | None = None, persona: str | None = None,
              situation: str | None = None, priorities: str | None = None, db: Session = Depends(get_db)):
    return _run(sales.discovery, db, _pid(provider_id), vehicle, level, persona, situation, priorities)


# Routes met {provider_id}: 0 = geen concurrent (vergelijking met de markt).
@router.get("/objections/{provider_id}")
def objection_menu(provider_id: int, vehicle: str = "auto", level: str | None = None, persona: str | None = None,
                   db: Session = Depends(get_db)):
    return _run(sales.objection_menu, db, _pid(provider_id), vehicle, level, persona)


@router.get("/objection/{provider_id}")
def objection(provider_id: int, key: str, vehicle: str = "auto", level: str | None = None, persona: str | None = None,
              skip: str | None = None, situation: str | None = None, db: Session = Depends(get_db)):
    return _run(sales.objection, db, key, _pid(provider_id), vehicle, level, persona, skip, situation)


@router.get("/match")
def match(q: str, provider_id: int | None = None, db: Session = Depends(get_db)):
    return sales.match_objection(db, q[:2000], _pid(provider_id))


@router.get("/compare/{provider_id}")
def compare(provider_id: int, vehicle: str = "auto", level: str | None = None, persona: str | None = None,
            db: Session = Depends(get_db)):
    return _run(sales.compare, db, _pid(provider_id), vehicle, level, persona)


@router.get("/price/{provider_id}")
def price(provider_id: int, vehicle: str = "auto", level: str | None = None, persona: str | None = None,
          skip: str | None = None, db: Session = Depends(get_db)):
    return _run(sales.price_context, db, _pid(provider_id), vehicle, level, persona, skip)


@router.get("/scenarios/{provider_id}")
def scenarios(provider_id: int, vehicle: str = "auto", level: str | None = None, persona: str | None = None,
              skip: str | None = None, db: Session = Depends(get_db)):
    return _run(sales.scenarios, db, _pid(provider_id), vehicle, level, persona, skip)


@router.get("/cheat/{provider_id}")
def cheat(provider_id: int, vehicle: str = "auto", level: str | None = None, persona: str | None = None,
          situation: str | None = None, db: Session = Depends(get_db)):
    return _run(sales.cheat_sheet, db, _pid(provider_id), vehicle, level, persona, situation)


@router.get("/closing/{provider_id}")
def closing(provider_id: int, vehicle: str = "auto", level: str | None = None, persona: str | None = None,
            relevant: str | None = None, skip: str | None = None, priorities: str | None = None,
            situation: str | None = None, db: Session = Depends(get_db)):
    return _run(sales.closing, db, _pid(provider_id), vehicle, level, persona, relevant, skip, priorities, situation)


@router.post("/tone")
def tone(data: dict):
    return sales.tone_check(str(data.get("text") or "")[:8000], data.get("situation"))


@router.post("/record")
def record(data: dict, db: Session = Depends(get_db)):
    return _run(sales.record, db, data)


@router.get("/stats")
def stats(days: int = 180, db: Session = Depends(get_db)):
    return sales.objection_stats(db, max(7, min(days, 730)))


@router.post("/scripts")
def propose(data: dict, db: Session = Depends(get_db)):
    return _run(sales.propose_script, db, data.get("objection_key") or "", data.get("text") or "", data.get("author"),
                data.get("situation"))


@router.patch("/scripts/{sid}")
def script_status(sid: int, data: dict, db: Session = Depends(get_db)):
    return _run(sales.set_script_status, db, sid, data.get("status") or "")


@router.get("/practice")
def practice(vehicle: str = "auto", n: int = 8, kind: str | None = None, db: Session = Depends(get_db)):
    return sales.practice_quiz(db, vehicle, max(4, min(n, 16)), None, kind)


@router.get("/summary")
def summary(answers: str | None = None, priorities: str | None = None):
    return sales.summarize(sales.parse_answers(answers), priorities)


@router.get("/me")
def me(name: str | None = None, days: int = 90, db: Session = Depends(get_db)):
    return sales.my_progress(db, name, days)


@router.get("/client-sheet/{provider_id}")
def client_sheet(provider_id: int, vehicle: str = "auto", level: str | None = None, persona: str | None = None,
                 relevant: str | None = None, skip: str | None = None, answers: str | None = None,
                 priorities: str | None = None, db: Session = Depends(get_db)):
    return _run(sales.client_sheet, db, _pid(provider_id), vehicle, level, persona, relevant, skip, answers, priorities)
