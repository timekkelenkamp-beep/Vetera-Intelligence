"""Teamleider: werklijst ('Wat moet er nog gebeuren?'), 'Deze week' en de invulhulp voor Vetera-gegevens.

Alles is tellen en verwijzen; er wordt niets gewijzigd."""
from __future__ import annotations

from collections import Counter
from datetime import datetime, timedelta

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from ..models import Feature, Finding, Mention, Notification, ObjectionScript
from .analysis import current_findings
from .common import KNOWN_STATUSES
from .insights import _vetera_product
from .market import _nl_competitors, missing_documents, trends
from .roles import _main_product
from .settings_store import get_setting


# ---------------------------------------------------------------- 7. invulhulp Vetera-gegevens
def vetera_priorities(db: Session, vehicle: str = "auto") -> dict:
    """Onbekende Vetera-kenmerken, gerangschikt op wat invullen oplevert: aantal concurrenten waarvan het kenmerk
    wél bekend is (zoveel vergelijkingen veranderen van 'onbekend' in een uitkomst) × gewicht."""
    ref = _vetera_product(db, vehicle)
    feats = db.scalars(select(Feature).where(Feature.active.is_(True)).order_by(Feature.sort_order)).all()
    if not ref:
        return {"items": [], "top_gain": 0, "unknown": 0}
    others = [p for p in (_main_product(db, c, vehicle) for c in _nl_competitors(db)) if p]
    fm = current_findings(db, [ref.id] + [p.id for p in others])
    items = []
    for f in feats:
        r = fm.get((ref.id, f.id))
        if r and r.status in KNOWN_STATUSES:
            continue
        gain = sum(1 for p in others if (o := fm.get((p.id, f.id))) and o.status in KNOWN_STATUSES)
        weight = f.weight if f.weight is not None else 2
        if weight <= 0:
            continue
        items.append({"key": f.key, "feature": f.label, "category": f.category, "weight": weight, "gain": gain,
                      "score": gain * weight})
    items.sort(key=lambda x: (-x["score"], -x["gain"], x["feature"]))
    top = items[:5]
    return {"items": items, "unknown": len(items), "top": [x["key"] for x in top], "top_gain": sum(x["gain"] for x in top),
            "competitors": len(others)}


# ---------------------------------------------------------------- 6. werklijst
def worklist(db: Session) -> dict:
    review = db.scalar(select(func.count()).select_from(Finding).where(
        Finding.is_current.is_(True), Finding.review_status == "te_beoordelen", Finding.locked.is_(False))) or 0
    proposals = db.scalar(select(func.count()).select_from(Finding).where(
        Finding.is_current.is_(True), Finding.review_status == "te_beoordelen", Finding.origin == "adviseur")) or 0
    feedback = db.scalar(select(func.count()).select_from(Notification).where(
        Notification.type == "feedback_adviseur", Notification.status == "nieuw")) or 0
    scripts = db.scalar(select(func.count()).select_from(ObjectionScript).where(ObjectionScript.status == "voorstel")) or 0
    pr = vetera_priorities(db)
    docs = [d for d in missing_documents(db) if d["missing"]]
    items = [
        {"key": "voorstellen", "label": "Voorstellen van adviseurs (gatenjacht) beoordelen", "count": proposals,
         "link": "/beoordelen", "why": "Met citaat aangeleverd; pas na goedkeuring zichtbaar in de gesprekshulp."},
        {"key": "uitzoeken", "label": "‘Klopt niet’ en ‘Uitzoeken’ van adviseurs", "count": feedback, "link": "/ontbreekt",
         "why": "Vragen uit gesprekken die nog geen antwoord hebben."},
        {"key": "scripts", "label": "Bezwaarantwoorden goedkeuren", "count": scripts, "link": "/marktinzicht?tab=bezwaren",
         "why": "Antwoorden die volgens adviseurs werkten."},
        {"key": "vetera", "label": "Vetera-gegevens aanvullen", "count": pr["unknown"], "link": "/vetera",
         "why": (f"De belangrijkste 5 halen {pr['top_gain']}× ‘onbekend’ weg." if pr["top_gain"] else "Onbekend bij Vetera.")},
        {"key": "beoordelen", "label": "Gevonden gegevens controleren", "count": max(0, review - proposals), "link": "/beoordelen",
         "why": "Niet gecontroleerde bronnen geven de adviseur alleen ‘volgens onze gegevens’."},
        {"key": "documenten", "label": "Ontbrekende documenten zoeken", "count": len(docs), "link": "/marktinzicht?tab=documenten",
         "why": "Aanbieders zonder polisvoorwaarden of verzekeringskaart."},
    ]
    if not get_setting(db, "ai_code_hash", None):
        items.append({"key": "aicode", "label": "Teamleidercode voor AI instellen", "count": 1, "link": "/instellingen",
                      "why": "Zonder code kan iedereen met toegang AI-tegoed gebruiken."})
    open_items = [i for i in items if i["count"]]
    return {"items": open_items, "total": sum(i["count"] for i in open_items), "done": [i["key"] for i in items if not i["count"]]}


# ---------------------------------------------------------------- 11. deze week
def weekly(db: Session, days: int = 7) -> dict:
    since = datetime.now() - timedelta(days=days)
    ms = db.scalars(select(Mention).where(Mention.created_at >= since)).all()
    from .sales import _label
    obj = Counter(m.objection for m in ms if m.objection)
    tr = trends(db, days)
    proposals = db.scalar(select(func.count()).select_from(Finding).where(
        Finding.origin == "adviseur", Finding.created_at >= since)) or 0
    scripts = db.scalar(select(func.count()).select_from(ObjectionScript).where(ObjectionScript.created_at >= since)) or 0
    questions = db.scalars(select(Notification).where(Notification.type == "feedback_adviseur", Notification.created_at >= since)
                           .order_by(Notification.created_at.desc()).limit(5)).all()
    return {
        "days": days,
        "conversations": len(ms),
        "kept": sum(1 for m in ms if m.outcome == "behouden"),
        "lost": sum(1 for m in ms if m.outcome == "verloren"),
        "objections": [{"key": k, "label": _label(db, k), "count": n} for k, n in obj.most_common(3)],
        "changes": tr["documents_changed"][:5],
        "changed_features": [{"feature": f["feature"], "count": f["count"]} for f in tr["features"][:5]],
        "proposals": proposals, "scripts": scripts,
        "questions": [{"title": n.title, "link": n.link} for n in questions],
    }
