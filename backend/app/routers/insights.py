from __future__ import annotations

from datetime import datetime

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from ..db import get_db
from ..services import insights

router = APIRouter(prefix="/api/insights", tags=["inzichten"])


def _run(fn, *a, **kw):
    try:
        return fn(*a, **kw)
    except ValueError as exc:
        raise HTTPException(422, str(exc)) from exc


@router.get("/positioning")
def positioning(profile_id: int, min_coverage: float = 0.5, db: Session = Depends(get_db)):
    return _run(insights.positioning, db, profile_id, max(0.1, min(min_coverage, 1.0)))


@router.get("/advice/questions")
def advice_questions():
    return insights.ADVICE_QUESTIONS


@router.post("/advice")
def advice(data: dict, db: Session = Depends(get_db)):
    return insights.advice(db, data.get("answers") or {})


@router.post("/whatif")
def whatif(data: dict, db: Session = Depends(get_db)):
    premium = data.get("premium")
    return _run(insights.whatif, db, int(data.get("score_profile_id") or 0), int(data.get("product_id") or 0),
                {str(k): v for k, v in (data.get("changes") or {}).items()},
                float(premium) if premium not in (None, "") else None)


@router.get("/battlecard/{provider_id}")
def battlecard(provider_id: int, db: Session = Depends(get_db)):
    return _run(insights.battlecard, db, provider_id)


@router.get("/timeline/{provider_id}")
def timeline(provider_id: int, db: Session = Depends(get_db)):
    return _run(insights.timeline, db, provider_id)


@router.get("/market-brief")
def market_brief(since: str | None = None, until: str | None = None, db: Session = Depends(get_db)):
    try:
        s = datetime.fromisoformat(since) if since else None
        u = datetime.fromisoformat(until) if until else None
    except ValueError as exc:
        raise HTTPException(422, "Ongeldige datum") from exc
    return insights.market_brief(db, s, u)


@router.get("/quicksearch")
def quicksearch(q: str, db: Session = Depends(get_db)):
    return insights.quicksearch(db, q)


@router.get("/overview")
def overview(product_ids: str, reference: int | None = None, level: str | None = None, db: Session = Depends(get_db)):
    ids = [int(x) for x in product_ids.split(",") if x.strip().isdigit()]
    return insights.overview(db, ids, reference, level)


# ---------------------------------------------------------------- rollen
@router.get("/talkcard/{provider_id}")
def talkcard_(provider_id: int, level: str | None = None, vehicle: str | None = None, segment: str = "oldtimer",
              persona: str | None = None, db: Session = Depends(get_db)):
    from ..services import roles
    try:
        return roles.talkcard(db, provider_id, level, vehicle, segment, persona)
    except ValueError as e:
        raise HTTPException(404, str(e))


@router.post("/mentions")
def mention_(data: dict, db: Session = Depends(get_db)):
    from ..services import roles
    try:
        return roles.add_mention(db, int(data.get("provider_id") or 0), data.get("level"), data.get("reason"),
                                 data.get("outcome"))
    except ValueError as e:
        raise HTTPException(404, str(e))


@router.get("/teamlead")
def teamlead_(level: str | None = None, days: int = 90, segment: str = "oldtimer", foreign: bool = True,
              vehicle: str | None = None, db: Session = Depends(get_db)):
    from ..services import roles
    return roles.teamlead(db, level, max(7, min(days, 365)), segment, foreign, vehicle or None)


@router.get("/competitors")
def competitors_(segment: str = "oldtimer", foreign: bool = False, vehicle: str | None = None,
                 db: Session = Depends(get_db)):
    from ..services import roles
    return roles.competitors(db, segment, foreign, vehicle or None)


@router.get("/gaps")
def gaps_(vehicle: str | None = "auto", segment: str = "oldtimer", foreign: bool = False, db: Session = Depends(get_db)):
    from ..services import roles
    return roles.gaps(db, vehicle or None, segment, foreign)


@router.get("/gaps/suggest")
def suggest_(product_id: int, feature_id: int, db: Session = Depends(get_db)):
    from ..services import roles
    try:
        return roles.suggest(db, product_id, feature_id)
    except ValueError as e:
        raise HTTPException(404, str(e))


@router.post("/feedback")
def feedback_(data: dict, db: Session = Depends(get_db)):
    from ..services import roles
    try:
        return roles.feedback(db, int(data.get("provider_id") or 0), str(data.get("feature") or "")[:200], data.get("note"),
                              data.get("finding_id"))
    except ValueError as e:
        raise HTTPException(404, str(e))


@router.post("/offers")
def offer_(data: dict, db: Session = Depends(get_db)):
    from ..services import roles
    try:
        return roles.offer(db, data)
    except ValueError as e:
        raise HTTPException(422, str(e))


@router.get("/fit")
def fit_(vehicle: str = "auto", build_year: int | None = None, km: int | None = None, daily: bool = False,
         driver_age: int | None = None, level: str | None = None, db: Session = Depends(get_db)):
    from ..services import roles
    return roles.fit(db, vehicle, build_year, km, daily, driver_age, level)


@router.get("/answer")
def answer_(q: str, db: Session = Depends(get_db)):
    from ..services import roles
    return roles.answer(db, q)


@router.get("/arguments")
def arguments_(vehicle: str | None = "auto", level: str | None = None, db: Session = Depends(get_db)):
    from ..services import roles
    return roles.arguments(db, vehicle or None, level)


@router.get("/offers")
def offers_(vehicle: str | None = None, db: Session = Depends(get_db)):
    from ..services import roles
    return roles.offer_stats(db, vehicle or None)


@router.get("/quiz")
def quiz(vehicle: str = "auto", n: int = 8, db: Session = Depends(get_db)):
    from ..services import roles
    return roles.quiz(db, vehicle, max(3, min(n, 20)))


@router.post("/quiz/results")
def quiz_save(data: dict, db: Session = Depends(get_db)):
    from ..services import roles
    return _run(roles.quiz_save, db, data.get("name", ""), int(data.get("score", -1)), int(data.get("total", 0)),
                data.get("kind") or "quiz")


@router.get("/quiz/board")
def quiz_board(days: int = 90, kind: str = "quiz", db: Session = Depends(get_db)):
    from ..services import roles
    return roles.quiz_board(db, days, kind)


@router.get("/review")
def review_queue(provider_id: int | None = None, only_doubt: bool = False, limit: int = 40, db: Session = Depends(get_db)):
    from ..services import review
    return review.queue(db, provider_id, only_doubt, max(1, min(limit, 200)))


@router.get("/advice")
def client_advice(vehicle: str = "auto", build_year: int | None = None, km: int | None = None, daily: bool = False,
                  driver_age: int | None = None, level: str | None = None, competitor_id: int | None = None,
                  db: Session = Depends(get_db)):
    from ..services import roles
    return roles.client_advice(db, vehicle, build_year, km, daily, driver_age, level, competitor_id)


@router.patch("/mentions/{mid}")
def mention_update(mid: int, data: dict, db: Session = Depends(get_db)):
    from ..services import roles
    return _run(roles.update_mention, db, mid, data.get("outcome"), data.get("argument"))


@router.get("/arguments/stats")
def argument_stats(days: int = 180, db: Session = Depends(get_db)):
    from ..services import roles
    return roles.argument_stats(db, days)


@router.post("/gaps/propose")
def propose_gap(data: dict, db: Session = Depends(get_db)):
    from ..services import roles
    return _run(roles.propose_gap, db, data)


@router.get("/gaps/board")
def hunt_board(days: int = 90, db: Session = Depends(get_db)):
    from ..services import roles
    return roles.hunt_board(db, days)


# ---------------------------------------------------------------- marktinzichten
@router.get("/personas")
def personas(vehicle: str = "auto", level: str | None = None, db: Session = Depends(get_db)):
    from ..services import market
    return market.persona_ranking(db, vehicle, level)


@router.get("/market-standard")
def market_standard(vehicle: str = "auto", db: Session = Depends(get_db)):
    from ..services import market
    return market.market_standard(db, vehicle)


@router.get("/losses")
def losses(days: int = 365, vehicle: str = "auto", db: Session = Depends(get_db)):
    from ..services import market
    return market.loss_analysis(db, days, vehicle)


@router.get("/documents/missing")
def missing_documents(db: Session = Depends(get_db)):
    from ..services import market
    return market.missing_documents(db)


@router.get("/trends")
def trends(days: int = 365, db: Session = Depends(get_db)):
    from ..services import market
    return market.trends(db, days)


@router.get("/personas/list")
def persona_list():
    from ..services.weighing import PERSONAS
    return [{"key": k, "label": v["label"], "hint": v["hint"]} for k, v in PERSONAS.items()]


@router.get("/price-check")
def price_check(profile_id: int, db: Session = Depends(get_db)):
    from ..services import market
    return market.price_check(db, profile_id)


@router.get("/worklist")
def worklist(db: Session = Depends(get_db)):
    from ..services import teamlead
    return teamlead.worklist(db)


@router.get("/weekly")
def weekly(days: int = 7, db: Session = Depends(get_db)):
    from ..services import teamlead
    return teamlead.weekly(db, max(1, min(days, 31)))


@router.get("/vetera-priorities")
def vetera_priorities(vehicle: str = "auto", db: Session = Depends(get_db)):
    from ..services import teamlead
    return teamlead.vetera_priorities(db, vehicle)
