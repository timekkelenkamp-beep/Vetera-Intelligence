"""Rolgerichte overzichten: gesprekskaart voor de adviseur en marktbeeld voor de teamleider.

Alles komt uit vastgelegde bevindingen (met bron); onbekend wordt nooit als voor- of nadeel gebracht.
"""
from __future__ import annotations

from collections import Counter
from datetime import datetime, timedelta

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from ..models import (Document, DocumentDiff, Feature, Finding, Mention, PremiumObservation, Product, Provider)
from .analysis import coverage_map, current_findings, explain_difference, level_info, product_label
from .common import COVERAGE_LEVELS, FINDING_STATUSES, KNOWN_STATUSES, audit
from .insights import _short_value, _vetera_product, price_vs_vetera

REASONS = {"prijs": "Prijs", "dekking": "Dekking", "voorwaarden": "Voorwaarden (km, leeftijd, gebruik)",
           "service": "Service / bekendheid", "overig": "Overig"}


SHORT = {"gedekt": "gedekt", "voorwaardelijk": "onder voorwaarden", "uitgesloten": "niet gedekt",
         "aanvullende_clausule": "met aanvullende dekking"}


def _val(f: Finding | None, feat: Feature) -> str:
    if not f:
        return "onbekend"
    if f.status not in KNOWN_STATUSES:
        return FINDING_STATUSES.get(f.status, "onbekend").lower()
    if feat.value_type == "bedrag" and f.value_number is not None and not f.value_text:
        return _short_value(f, feat)
    return (f.value_text or "").strip() or SHORT.get(f.status) or FINDING_STATUSES.get(f.status, f.status).lower()


# Getallen die een duidelijke richting hebben: (welke waarde uit de tekst, hoger of lager is ruimer)
NUMERIC = {"geb_km_beperking": ("max", "hoger"), "acc_min_voertuigleeftijd": ("first", "lager"),
           "acc_min_leeftijd_bestuurder": ("min", "lager"), "waa_taxatie_geldigheid": ("max", "hoger"),
           "er_standaard": ("min", "lager")}


def _numbers(f: Finding) -> list[float]:
    import re
    if f.value_number is not None:
        return [float(f.value_number)]
    txt = (f.value_text or "").lower()
    nums = [float(x.replace(".", "")) for x in re.findall(r"\d{1,3}(?:\.\d{3})+|\d+", txt)]
    if "geen" in txt and not nums:
        return [0.0]
    return nums


def _numeric_compare(feat: Feature, r: Finding, o: Finding, oname: str) -> tuple[str, str] | None:
    rule = NUMERIC.get(feat.key)
    if not rule:
        return None
    rn, on = _numbers(r), _numbers(o)
    if not rn or not on:
        return None
    pick = {"max": max, "min": min, "first": lambda xs: xs[0]}[rule[0]]
    a, b = pick(rn), pick(on)
    if a == b:
        return ("same", "")
    vetera_better = (a > b) if rule[1] == "hoger" else (a < b)
    win, lose = (a, b) if vetera_better else (b, a)
    who = "Vetera" if vetera_better else oname
    return ("referentie_ruimer" if vetera_better else "concurrent_ruimer",
            f"{who} is ruimer: {feat.label.lower()} {_fmt(win)} tegenover {_fmt(lose)}.")


def _fmt(x: float) -> str:
    return f"{x:,.0f}".replace(",", ".")


def _src(f: Finding | None) -> dict | None:
    if not f or not f.document_version_id:
        return None
    return {"version_id": f.document_version_id, "page": f.page_number, "quote": f.quote,
            "verified": f.quote_verified, "reviewed": f.review_status in ("goedgekeurd", "gecorrigeerd")}


SEGMENT_LABELS = {"oldtimer": "Oldtimer", "youngtimer": "Youngtimer", "sportauto": "Sportauto"}


def _main_product(db: Session, prov: Provider, vehicle: str | None, segment: str = "oldtimer") -> Product | None:
    prods = [p for p in prov.products if p.canonical_product_id is None and (p.segment or "oldtimer") == segment]
    if vehicle:
        return next((p for p in prods if p.vehicle_category == vehicle), None) or next(
            (p for p in prods if p.vehicle_category == "meerdere"), None)
    return next((p for p in prods if p.vehicle_category in ("auto", "meerdere")), prods[0] if prods else None)


def compare_pair(db: Session, ref: Product, other: Product, level: str | None, persona: str | None = None) -> dict:
    """Alle aantoonbare verschillen tussen Vetera en één concurrent op één dekkingsniveau, met gewogen score."""
    from .weighing import IMPACT, WEIGHT_LABELS, weights_for
    feats = db.scalars(select(Feature).where(Feature.active.is_(True)).order_by(Feature.sort_order)).all()
    weights = weights_for({f.key: f.weight or 2 for f in feats}, persona)
    reviewed = 0
    fmap = current_findings(db, [ref.id, other.id], level)
    oname = db.get(Provider, other.provider_id).name
    better, worse, different, same = [], [], [], 0
    unknown = 0
    for f in feats:
        r, o = fmap.get((ref.id, f.id)), fmap.get((other.id, f.id))
        if not (r and r.status in KNOWN_STATUSES and o and o.status in KNOWN_STATUSES):
            unknown += 1
            continue
        if level is None and r.coverage_level and o.coverage_level and r.coverage_level != o.coverage_level:
            unknown += 1  # bijv. WA van Vetera naast casco van de concurrent: geen eerlijke vergelijking
            continue
        num = _numeric_compare(f, r, o, oname)
        if num and num[0] == "same":
            same += 1
            continue
        d = {"kind": num[0], "text": num[1]} if num else explain_difference(f, r, o, "Vetera", oname)
        if d and d["kind"] == "afwijkend" and f.value_type == "status" and r.status == o.status:
            d = None  # zelfde regeling, alleen anders verwoord
        reviewed += sum(1 for x in (r, o) if x.review_status in ("goedgekeurd", "gecorrigeerd"))
        hint = None
        if d and d["kind"] not in ("referentie_ruimer", "concurrent_ruimer") and f.key in NUMERIC \
                and not _numbers(r) and _numbers(o):
            hint = "Vetera-waarde nog niet als getal bekend: vul aan bij Vetera-gegevens om dit eerlijk te vergelijken."
        item = {"feature": f.label, "key": f.key, "core": f.is_core, "category": f.category,
                "weight": weights.get(f.key, 2), "weight_label": WEIGHT_LABELS[weights.get(f.key, 2)],
                "impact": IMPACT.get(f.key), "hint": hint,
                "vetera": _val(r, f), "other": _val(o, f), "text": d["text"] if d else None,
                "vetera_source": _src(r), "other_source": _src(o), "other_finding_id": o.id, "vetera_finding_id": r.id}
        if not d:
            same += 1
        elif d["kind"] == "referentie_ruimer":
            better.append(item)
        elif d["kind"] == "concurrent_ruimer":
            worse.append(item)
        else:
            different.append(item)
    key = lambda x: (-x["weight"], not x["core"])  # noqa: E731
    known = len(feats) - unknown
    score = {"vetera": sum(x["weight"] for x in better), "other": sum(x["weight"] for x in worse)}
    if persona:  # wat voor dit klanttype niet meetelt, onderaan
        better.sort(key=lambda x: x["weight"] == 0)
        worse.sort(key=lambda x: x["weight"] == 0)
    return {"vetera_better": sorted(better, key=key), "competitor_better": sorted(worse, key=key),
            "different": sorted(different, key=key), "same": same, "unknown": unknown, "total": len(feats),
            "score": score, "persona": persona,
            "reliability": {"known": known, "total": len(feats), "pct_known": round(100 * known / len(feats)) if feats else 0,
                            "reviewed_pct": round(100 * reviewed / (2 * known)) if known else 0,
                            "level": "goed" if known >= 0.6 * len(feats) else "matig" if known >= 0.35 * len(feats) else "laag"}}


def competitors(db: Session, segment: str = "oldtimer", foreign: bool = False, vehicle: str | None = None) -> list[dict]:
    """Concurrenten met een product in dit segment (adviseur: alleen Nederlandse oldtimerpolissen)."""
    out = []
    for p in db.scalars(select(Provider).where(Provider.status == "actief", Provider.is_reference.is_(False))
                        .order_by(Provider.name)):
        if not foreign and (p.market or "NL") != "NL":
            continue
        if any((x.segment or "oldtimer") == segment and (not vehicle or x.vehicle_category in (vehicle, "meerdere"))
               for x in p.products):
            out.append({"id": p.id, "name": p.name, "market": p.market or "NL",
                        "logo": f"/api/providers/{p.id}/logo" if p.logo_status == "goedgekeurd" else None})
    return out


def segment_counts(db: Session) -> dict:
    rows = db.execute(select(Product.segment, func.count(func.distinct(Product.provider_id))).join(Provider)
                      .where(Provider.status == "actief", Provider.is_reference.is_(False)).group_by(Product.segment)).all()
    return {k or "oldtimer": v for k, v in rows}


def talkcard(db: Session, provider_id: int, level: str | None = None, vehicle: str | None = None,
             segment: str = "oldtimer", persona: str | None = None) -> dict:
    """Gesprekskaart: in één oogopslag voor- en nadelen van Vetera tegenover deze concurrent."""
    prov = db.get(Provider, provider_id)
    if not prov or prov.is_reference:
        raise ValueError("Kies een concurrent.")
    level = level if level in COVERAGE_LEVELS else None
    segment = segment if segment in SEGMENT_LABELS else "oldtimer"
    other = _main_product(db, prov, vehicle, segment)
    ref = _vetera_product(db, vehicle or (other.vehicle_category if other and other.vehicle_category != "meerdere" else None))
    base = {"segment": segment, "market": prov.market or "NL",
            "provider": {"id": prov.id, "name": prov.name, "website": prov.website, "description": prov.description,
                         "logo": f"/api/providers/{prov.id}/logo" if prov.logo_status == "goedgekeurd" else None},
            "level": level, "coverage_levels": COVERAGE_LEVELS}
    if not other or not ref:
        return {**base, "ready": False,
                "message": f"Geen {SEGMENT_LABELS[segment].lower()}product van deze aanbieder (of nog geen Vetera-product) "
                           "vastgelegd. Laad eerst het startpakket."}
    cmap = coverage_map(db, [ref.id, other.id])
    pair = compare_pair(db, ref, other, level, persona)
    oname = prov.name
    answers = []
    pro = pair["vetera_better"]
    for w in pair["competitor_better"][:4]:
        counter = next((b for b in pro if b["key"] != w["key"]), None)
        answers.append({
            "claim": f"“Bij {oname} is {w['feature'].lower()} beter geregeld.”",
            "answer": f"Dat klopt: bij {oname} {w['other']}, bij Vetera {w['vetera']}."
                      + (f" Daar staat tegenover dat Vetera ruimer is bij {counter['feature'].lower()} "
                         f"({counter['vetera']} tegenover {counter['other']})." if counter else ""),
            "feature": w["feature"]})
    price = price_vs_vetera(db, other.id)
    if price["avg_diff_pct"] is not None and price["avg_diff_pct"] < -1:
        answers.insert(0, {"claim": f"“{oname} is goedkoper.”",
                           "answer": f"Gemiddeld {abs(price['avg_diff_pct']):.0f}% goedkoper over {price['profiles']} "
                                     f"vergeleken profiel(en)." + (f" Vergelijk wel de dekking: Vetera is ruimer bij "
                                     f"{', '.join(b['feature'].lower() for b in pro[:2])}." if pro else ""),
                           "feature": "Prijs"})
    vehicles = sorted({p.vehicle_category for p in prov.products
                       if p.vehicle_category in ("auto", "motor", "bromfiets") and (p.segment or "oldtimer") == segment})
    return {**base, "ready": True, "vetera_product": product_label(db, ref), "product": product_label(db, other),
            "vehicles": vehicles if len(vehicles) > 1 else [], "vehicle": other.vehicle_category,
            "vetera_level": level_info(db, ref.id, level, cmap), "level_info": level_info(db, other.id, level, cmap),
            **pair, "price": price, "answers": answers[:5],
            "last_change": _last_change(db, prov.id),
            "note": "Alleen aantoonbare verschillen uit de voorwaarden. ‘Onbekend’ betekent nog niet vastgesteld."}


def _last_change(db: Session, provider_id: int) -> dict | None:
    df = db.scalars(select(DocumentDiff).join(Document, DocumentDiff.document_id == Document.id)
                    .where(Document.provider_id == provider_id).order_by(DocumentDiff.created_at.desc())).first()
    if not df:
        return None
    return {"date": df.created_at.isoformat(), "changes": (df.summary or {}).get("aantal_wijzigingen"),
            "document_id": df.document_id}


def add_mention(db: Session, provider_id: int, level: str | None, reason: str | None, outcome: str | None) -> dict:
    if not db.get(Provider, provider_id):
        raise ValueError("Aanbieder niet gevonden.")
    m = Mention(provider_id=provider_id, level=level if level in COVERAGE_LEVELS else None,
                reason=reason if reason in REASONS else None,
                outcome=outcome if outcome in ("behouden", "verloren", "onbekend") else None)
    db.add(m)
    db.commit()
    return {"id": m.id, "count_30d": db.scalar(select(func.count(Mention.id)).where(
        Mention.provider_id == provider_id, Mention.created_at >= datetime.now() - timedelta(days=30)))}


def teamlead(db: Session, level: str | None = None, days: int = 90, segment: str = "oldtimer",
             foreign: bool = True, vehicle: str | None = None) -> dict:
    """Marktbeeld voor de teamleider: waar verliezen/winnen we, wat verandert er, wat noemen klanten.
    Ook youngtimer- en sportautoproducten en buitenlandse polissen (alleen in deze weergave)."""
    level = level if level in COVERAGE_LEVELS else None
    segment = segment if segment in SEGMENT_LABELS else "oldtimer"
    since = datetime.now() - timedelta(days=days)
    provs = db.scalars(select(Provider).where(Provider.status == "actief", Provider.is_reference.is_(False))
                       .order_by(Provider.name)).all()
    lose, win = Counter(), Counter()
    lose_who, win_who = {}, {}
    per_provider = []
    for prov in provs:
        if not foreign and (prov.market or "NL") != "NL":
            continue
        other = _main_product(db, prov, vehicle, segment)
        if not other:
            continue
        ref = _vetera_product(db, vehicle or (other.vehicle_category if other.vehicle_category != "meerdere" else None))
        row = {"id": prov.id, "name": prov.name, "market": prov.market or "NL", "product": other.name,
               "logo": f"/api/providers/{prov.id}/logo" if prov.logo_status == "goedgekeurd" else None,
               "better": 0, "worse": 0, "known": 0, "price_pct": None}
        if other and ref:
            pair = compare_pair(db, ref, other, level)
            row.update(better=len(pair["vetera_better"]), worse=len(pair["competitor_better"]),
                       known=pair["total"] - pair["unknown"], total=pair["total"])
            for x in pair["competitor_better"]:
                lose[x["feature"]] += 1
                lose_who.setdefault(x["feature"], []).append(prov.name)
            for x in pair["vetera_better"]:
                win[x["feature"]] += 1
                win_who.setdefault(x["feature"], []).append(prov.name)
            row["price_pct"] = price_vs_vetera(db, other.id)["avg_diff_pct"]
        per_provider.append(row)
    mentions = Counter(dict(db.execute(select(Mention.provider_id, func.count(Mention.id))
                                       .where(Mention.created_at >= since).group_by(Mention.provider_id)).all()))
    reasons = Counter(dict(db.execute(select(Mention.reason, func.count(Mention.id))
                                      .where(Mention.created_at >= since).group_by(Mention.reason)).all()))
    names = {p.id: p.name for p in db.scalars(select(Provider))}
    changes = []
    for df in db.scalars(select(DocumentDiff).where(DocumentDiff.created_at >= since)
                         .order_by(DocumentDiff.created_at.desc()).limit(10)):
        d = db.get(Document, df.document_id)
        changes.append({"date": df.created_at.isoformat(), "provider": names.get(d.provider_id) if d else None,
                        "document": d.title if d else None, "document_id": df.document_id,
                        "changes": (df.summary or {}).get("aantal_wijzigingen")})
    total_f = db.scalar(select(func.count(Finding.id)).where(Finding.is_current.is_(True))) or 0
    reviewed = db.scalar(select(func.count(Finding.id)).where(Finding.is_current.is_(True),
                                                              Finding.review_status.in_(["goedgekeurd", "gecorrigeerd"]))) or 0
    premiums = db.scalar(select(func.count(PremiumObservation.id))) or 0
    for r in per_provider:
        r["mentions"] = mentions.get(r["id"], 0)
    losing = [{"feature": f, "count": n, "providers": lose_who[f]} for f, n in lose.most_common(6)]
    winning = [{"feature": f, "count": n, "providers": win_who[f]} for f, n in win.most_common(6)]
    actions = []
    if losing and losing[0]["count"] >= 2:
        actions.append({"type": "product", "title": f"Bekijk ‘{losing[0]['feature']}’",
                        "text": f"Bij {losing[0]['count']} concurrenten ruimer dan bij Vetera: {', '.join(losing[0]['providers'][:4])}."})
    top_m = max(per_provider, key=lambda r: r["mentions"], default=None)
    if top_m and top_m["mentions"]:
        actions.append({"type": "training", "title": f"Bereid adviseurs voor op {top_m['name']}",
                        "text": f"{top_m['mentions']}× genoemd door klanten in de laatste {days} dagen. Deel de gesprekskaart."})
    if winning:
        actions.append({"type": "verkoop", "title": f"Benadruk ‘{winning[0]['feature']}’", "link": "#verkoopargumenten",
                        "text": f"Vetera is hier ruimer dan {winning[0]['count']} concurrent(en). Goed verkoopargument."})
    if total_f and reviewed / total_f < 0.5:
        actions.append({"type": "kwaliteit", "title": "Laat bevindingen controleren", "link": "/beoordelen",
                        "text": f"{total_f - reviewed} van {total_f} bevindingen zijn nog niet door een mens gecontroleerd. "
                                f"Met ‘Snel beoordelen’ gaat dat met één toets per punt."})
    if not premiums:
        actions.append({"type": "premie", "title": "Voeg premies toe", "link": "/premielab",
                        "text": "Er zijn nog geen premies; via de Excel-import kun je ook op prijs vergelijken."})
    return {"level": level, "days": days, "segment": segment, "segments": SEGMENT_LABELS, "vehicle": vehicle,
            "segment_counts": segment_counts(db), "providers": per_provider, "losing": losing, "winning": winning,
            "mentions_total": sum(mentions.values()),
            "reasons": [{"reason": REASONS.get(k or "overig", "Overig"), "count": v} for k, v in reasons.most_common()],
            "changes": changes, "quality": {"findings": total_f, "reviewed": reviewed, "premiums": premiums},
            "actions": actions[:4]}


# ---------------------------------------------------------------- wat ontbreekt, suggesties, feedback, offertes
def gaps(db: Session, vehicle: str | None = "auto", segment: str = "oldtimer", foreign: bool = False) -> dict:
    """Per aanbieder en kenmerk: bekend of nog onbekend (voor de teamleider)."""
    feats = db.scalars(select(Feature).where(Feature.active.is_(True)).order_by(Feature.sort_order)).all()
    provs = db.scalars(select(Provider).where(Provider.status == "actief")
                       .order_by(Provider.is_reference.desc(), Provider.name)).all()
    cols = []
    for prov in provs:
        if not foreign and (prov.market or "NL") != "NL":
            continue
        prod = _main_product(db, prov, vehicle, segment) if not prov.is_reference else _vetera_product(db, vehicle)
        if not prod:
            continue
        known = {f.feature_id for f in db.scalars(select(Finding).where(Finding.product_id == prod.id, Finding.is_current.is_(True)))
                 if f.status in KNOWN_STATUSES}
        cols.append({"provider_id": prov.id, "name": prov.name, "is_reference": prov.is_reference, "product_id": prod.id,
                     "logo": f"/api/providers/{prov.id}/logo" if prov.logo_status == "goedgekeurd" else None,
                     "product": prod.name, "known": sorted(known), "known_count": len(known)})
    rows = [{"feature": {"id": f.id, "key": f.key, "label": f.label, "category": f.category, "core": f.is_core,
                         "value_type": f.value_type},
             "known": sum(1 for c in cols if f.id in c["known"])} for f in feats]
    from ..models import Notification
    fb = db.scalars(select(Notification).where(Notification.type == "feedback_adviseur", Notification.status == "nieuw")
                    .order_by(Notification.created_at.desc()).limit(50)).all()
    return {"features": rows, "providers": cols, "total": len(feats),
            "feedback": [{"id": n.id, "title": n.title, "body": n.body, "link": n.link, "created_at": n.created_at.isoformat()}
                         for n in fb]}


def suggest(db: Session, product_id: int, feature_id: int) -> list[dict]:
    """Gratis passagezoeker: kandidaatpassages uit alle opgeslagen documenten van deze aanbieder."""
    from .documents import find_passages
    from ..models import DocumentVersion
    prod, feat = db.get(Product, product_id), db.get(Feature, feature_id)
    if not prod or not feat:
        raise ValueError("Product of kenmerk niet gevonden.")
    out = []
    for doc in db.scalars(select(Document).where(Document.provider_id == prod.provider_id)):
        v = db.get(DocumentVersion, doc.current_version_id) if doc.current_version_id else None
        if not v or v.status != "gereed":
            continue
        for p in find_passages(db, v, feat, limit=2):
            out.append({**p, "version_id": v.id, "document": doc.title, "document_type": doc.document_type})
    order = {"verzekeringskaart": 0, "productinformatie": 1, "polisvoorwaarden": 2}
    out.sort(key=lambda x: (order.get(x["document_type"], 3), -x["score"]))
    return out[:6]


def feedback(db: Session, provider_id: int, feature: str, note: str | None, finding_id: int | None) -> dict:
    from ..models import Notification
    prov = db.get(Provider, provider_id)
    if not prov:
        raise ValueError("Aanbieder niet gevonden.")
    if finding_id and (f := db.get(Finding, finding_id)) and not f.locked:
        f.review_status = "te_beoordelen"
    n = Notification(type="feedback_adviseur", title=f"Klopt niet: {prov.name} – {feature}"[:300],
                     body=(note or "Een adviseur meldt dat dit punt niet klopt.")[:2000], link=f"/?c={prov.id}",
                     severity="belangrijk")
    db.add(n)
    audit(db, "provider", prov.id, "feedback_adviseur", {"kenmerk": feature, "bevinding": finding_id})
    db.commit()
    return {"id": n.id}


def offer(db: Session, data: dict) -> dict:
    """Premie die een klant noemt van een concurrent (offerte), zonder persoonsgegevens."""
    from datetime import date
    from ..models import PremiumObservation
    from .premiums import annualize
    prov = db.get(Provider, int(data.get("provider_id") or 0))
    if not prov:
        raise ValueError("Aanbieder niet gevonden.")
    try:
        amount = float(str(data.get("amount")).replace(",", "."))
    except (TypeError, ValueError):
        raise ValueError("Vul een geldig bedrag in.")
    if amount <= 0 or amount > 100000:
        raise ValueError("Vul een geldig bedrag in.")
    period = data.get("period") if data.get("period") in ("jaar", "half_jaar", "kwartaal", "maand") else "jaar"
    level = data.get("level") if data.get("level") in COVERAGE_LEVELS else None
    vehicle = data.get("vehicle") if data.get("vehicle") in ("auto", "motor", "bromfiets") else None
    prod = _main_product(db, prov, vehicle, "oldtimer")
    def num(k):
        try:
            return float(data[k]) if data.get(k) not in (None, "") else None
        except (TypeError, ValueError):
            return None
    o = PremiumObservation(provider_id=prov.id, product_id=prod.id if prod else None, amount=amount, period=period,
                           annual_premium=annualize(amount, period), coverage_variant=COVERAGE_LEVELS.get(level) if level else None,
                           vehicle_category=vehicle, build_year=int(num("build_year")) if num("build_year") else None,
                           insured_value=num("insured_value"), observation_type="handmatige_offerte", reliability="laag",
                           is_actual_quote=True, visibility="niet_publiek", reference_date=date.today(), calculated_at=date.today(),
                           source_description="Offerte die een klant in een gesprek noemde (vastgelegd door adviseur, zonder klantgegevens).",
                           notes=(data.get("note") or "")[:500] or None)
    db.add(o)
    db.flush()
    audit(db, "premium", o.id, "klantofferte_vastgelegd", {"aanbieder": prov.name, "bedrag": amount})
    db.commit()
    return {"id": o.id, "annual_premium": o.annual_premium}


# ---------------------------------------------------------------- past deze klant?
def _first_num(f: Finding | None, pick=min) -> float | None:
    if not f or f.status not in KNOWN_STATUSES:
        return None
    nums = _numbers(f)
    return pick(nums) if nums else None


def fit(db: Session, vehicle: str = "auto", build_year: int | None = None, km: int | None = None,
        daily: bool = False, driver_age: int | None = None, level: str | None = None) -> dict:
    """Welke aanbieders accepteren deze klant volgens hun voorwaarden? Onbekend blijft onbekend."""
    year = datetime.now().year
    level = level if level in COVERAGE_LEVELS else None
    keys = {k: db.scalars(select(Feature).where(Feature.key == k)).first() for k in
            ("acc_min_voertuigleeftijd", "geb_km_beperking", "acc_dagelijks_gebruik", "acc_min_leeftijd_bestuurder")}
    provs = db.scalars(select(Provider).where(Provider.status == "actief").order_by(Provider.name)).all()
    out = []
    for prov in provs:
        if (prov.market or "NL") != "NL":
            continue
        prod = _vetera_product(db, vehicle) if prov.is_reference else _main_product(db, prov, vehicle, "oldtimer")
        if not prod or (vehicle and prod.vehicle_category not in (vehicle, "meerdere")):
            continue
        fm = current_findings(db, [prod.id], level)
        get = lambda k: fm.get((prod.id, keys[k].id)) if keys[k] else None  # noqa: E731
        reasons, warnings, unknown = [], [], []
        if build_year:
            age = year - build_year
            f = get("acc_min_voertuigleeftijd")
            mn = (_numbers(f) or [None])[0] if f and f.status in KNOWN_STATUSES else None
            if mn is None:
                unknown.append("minimale leeftijd voertuig")
            elif age < mn:
                reasons.append(f"voertuig moet {mn:.0f} jaar zijn (is {age})")
        if km:
            mx = _first_num(get("geb_km_beperking"), max)
            if mx is None:
                unknown.append("kilometergrens")
            elif km > mx:
                reasons.append(f"maximaal {mx:,.0f} km per jaar".replace(",", "."))
        if daily:
            f = get("acc_dagelijks_gebruik")
            if not f or f.status not in KNOWN_STATUSES:
                unknown.append("dagelijks gebruik")
            elif f.status == "uitgesloten":
                reasons.append("geen dagelijks gebruik")
            elif f.status == "voorwaardelijk":
                warnings.append(f"dagelijks gebruik: {f.value_text or 'onder voorwaarden'}")
        if driver_age:
            mn = _first_num(get("acc_min_leeftijd_bestuurder"))
            if mn is not None and driver_age < mn:
                warnings.append(f"bestuurder jonger dan {mn:.0f}: {get('acc_min_leeftijd_bestuurder').value_text}")
        verdict = "past_niet" if reasons else ("onbekend" if unknown and not warnings else ("let_op" if warnings else "past"))
        if not reasons and unknown and warnings:
            verdict = "let_op"
        out.append({"provider_id": prov.id, "name": prov.name, "is_reference": prov.is_reference, "product": prod.name,
                    "logo": f"/api/providers/{prov.id}/logo" if prov.logo_status == "goedgekeurd" else None,
                    "verdict": verdict, "reasons": reasons, "warnings": warnings, "unknown": unknown})
    order = {"past": 0, "let_op": 1, "onbekend": 2, "past_niet": 3}
    out.sort(key=lambda r: (not r["is_reference"], order[r["verdict"]], r["name"]))
    return {"results": out, "input": {"vehicle": vehicle, "build_year": build_year, "km": km, "daily": daily,
                                      "driver_age": driver_age, "level": level}}


# ---------------------------------------------------------------- direct antwoord (snelzoeken)
def answer(db: Session, q: str, limit: int = 8) -> list[dict]:
    """'dekt ASR circuit?' → de vastgelegde regeling met citaat, zonder AI."""
    import re
    from .common import normalize_text
    nq = f" {normalize_text(q)} "
    if len(nq.strip()) < 3:
        return []
    vehicle = "motor" if " motor" in nq else "bromfiets" if re.search(r" brom| scooter", nq) else "auto"
    provs = [p for p in db.scalars(select(Provider).where(Provider.status == "actief"))
             if f" {normalize_text(p.name)} " in nq or (len(normalize_text(p.name).split()[0]) > 2 and
                                                       f" {normalize_text(p.name).split()[0]} " in nq)]
    feats = []
    for f in db.scalars(select(Feature).where(Feature.active.is_(True))):
        words = [normalize_text(f.label)] + [normalize_text(k) for k in (f.keywords or [])]
        if any(w and len(w) > 3 and w in nq for w in words):
            feats.append(f)
    if not feats:
        return []
    if not provs:
        provs = [p for p in db.scalars(select(Provider).where(Provider.status == "actief", Provider.market == "NL"))]
    out = []
    for prov in provs:
        prod = _vetera_product(db, vehicle) if prov.is_reference else _main_product(db, prov, vehicle, "oldtimer")
        if not prod:
            continue
        fm = current_findings(db, [prod.id])
        for f in feats[:2]:
            fd = fm.get((prod.id, f.id))
            if fd and fd.status in KNOWN_STATUSES:
                out.append({"provider": prov.name, "provider_id": prov.id, "feature": f.label, "value": _val(fd, f),
                            "status": fd.status, "quote": fd.quote, "version_id": fd.document_version_id,
                            "page": fd.page_number, "level": fd.coverage_level})
            elif len(provs) <= 3:
                out.append({"provider": prov.name, "provider_id": prov.id, "feature": f.label, "value": "nog niet bekend",
                            "status": None, "quote": None, "version_id": None, "page": None, "level": None})
    return out[:limit]


# ---------------------------------------------------------------- verkoopargumenten en prijsbeeld
def arguments(db: Session, vehicle: str | None = "auto", level: str | None = None) -> list[dict]:
    """Punten waar Vetera bij meerdere Nederlandse concurrenten aantoonbaar ruimer is, als kant-en-klare zin."""
    level = level if level in COVERAGE_LEVELS else None
    ref = _vetera_product(db, vehicle)
    if not ref:
        return []
    wins: dict[str, dict] = {}
    total = 0
    for prov in db.scalars(select(Provider).where(Provider.status == "actief", Provider.is_reference.is_(False))):
        if (prov.market or "NL") != "NL":
            continue
        other = _main_product(db, prov, vehicle, "oldtimer")
        if not other:
            continue
        total += 1
        for x in compare_pair(db, ref, other, level)["vetera_better"]:
            w = wins.setdefault(x["key"], {"feature": x["feature"], "vetera": x["vetera"], "providers": [], "examples": []})
            w["providers"].append(prov.name)
            w["examples"].append(f"{prov.name}: {x['other']}")
    out = []
    min_n = 2 if total >= 4 else 1  # één concurrent is geen verkoopargument
    for k, w in sorted(wins.items(), key=lambda kv: -len(kv[1]["providers"])):
        n = len(w["providers"])
        if n < min_n:
            continue
        eg = "; ".join(w["examples"][:3])
        out.append({"key": k, "feature": w["feature"], "count": n, "total": total, "providers": w["providers"],
                    "sentence": f"{w['feature']}: bij Vetera {w['vetera']}. Bij {n} van de {total} vergeleken verzekeraars is dat "
                                f"beperkter ({eg}{'…' if n > 3 else ''})."})
    return out


def offer_stats(db: Session, vehicle: str | None = None) -> list[dict]:
    """Premies uit offertes van klanten, per aanbieder en dekking (mediaan per jaar)."""
    from statistics import median
    from ..models import PremiumObservation
    q = select(PremiumObservation).where(PremiumObservation.is_actual_quote.is_(True), PremiumObservation.annual_premium.is_not(None))
    if vehicle:
        q = q.where(PremiumObservation.vehicle_category.in_([vehicle, None]))
    groups: dict[tuple, list] = {}
    names = {p.id: p.name for p in db.scalars(select(Provider))}
    for o in db.scalars(q):
        groups.setdefault((o.provider_id, o.coverage_variant or "onbekende dekking"), []).append(o)
    out = [{"provider_id": pid, "provider": names.get(pid, "?"), "coverage": cov, "count": len(os_),
            "median": round(median(x.annual_premium for x in os_), 2),
            "min": min(x.annual_premium for x in os_), "max": max(x.annual_premium for x in os_)}
           for (pid, cov), os_ in groups.items()]
    out.sort(key=lambda r: (r["coverage"], r["median"]))
    return out


# ---------------------------------------------------------------- quiz 'Ken je concurrent'
def _distinct(a: tuple[str, str], b: tuple[str, str]) -> bool:
    """(waarde, status): pas echt een ander antwoord bij andere getallen, of bij een andere status zonder getallen.
    Zo komen er geen afleiders als 'nee; andere auto verplicht' naast 'nee, alleen hobbymatig'."""
    import re
    from .common import normalize_text
    na, nb = normalize_text(a[0]), normalize_text(b[0])
    if not na or not nb or na == nb:
        return False
    num = lambda t: {x.replace(".", "") for x in re.findall(r"\d[\d.]*", t)}  # noqa: E731
    xa, xb = num(a[0]), num(b[0])
    if xa and xb:
        return not (xa & xb)
    return a[1] != b[1]


def quiz(db: Session, vehicle: str = "auto", n: int = 8, seed: int | None = None) -> list[dict]:
    """Vragen uit vastgelegde bevindingen: het juiste antwoord plus afleiders van andere aanbieders."""
    import random
    rnd = random.Random(seed)
    feats = {f.id: f for f in db.scalars(select(Feature).where(Feature.active.is_(True)))}
    by_feat: dict[int, list[tuple[Provider, Finding]]] = {}
    for prov in db.scalars(select(Provider).where(Provider.status == "actief")):
        if (prov.market or "NL") != "NL":
            continue
        prod = _main_product(db, prov, vehicle, "oldtimer")
        if not prod:
            continue
        for (_, fid), f in current_findings(db, [prod.id]).items():
            if fid in feats and f.status in KNOWN_STATUSES and f.status != "menselijke_beoordeling":
                by_feat.setdefault(fid, []).append((prov, f))
    pool = []
    for fid, items in by_feat.items():
        feat = feats[fid]
        vals = {}
        for prov, f in items:
            vals.setdefault(_val(f, feat), []).append((prov, f))
        if len(vals) < 2:
            continue
        for prov, f in items:
            right = (_val(f, feat), f.status)
            wrong = [(v, xs[0][1].status) for v, xs in vals.items() if v != right[0]]
            rnd.shuffle(wrong)
            opts = [right]
            for w in wrong:  # alleen afleiders die duidelijk anders zijn dan het goede antwoord en elkaar
                if len(opts) < 4 and all(_distinct(w, o) for o in opts):
                    opts.append(w)
            if len(opts) < 3:
                continue
            options = [o[0] for o in opts]
            right = right[0]
            rnd.shuffle(options)
            pool.append({"provider_id": prov.id, "provider": prov.name, "is_reference": prov.is_reference,
                         "logo": f"/api/providers/{prov.id}/logo" if prov.logo_status == "goedgekeurd" else None,
                         "feature": feat.label, "question": f"{feat.label}: wat geldt bij {prov.name}?",
                         "options": options, "answer": options.index(right), "quote": f.quote, "source": _src(f)})
    rnd.shuffle(pool)
    out, seen = [], set()
    for q in pool:  # spreiding: niet twee keer dezelfde combinatie
        k = (q["provider"], q["feature"])
        if k in seen or sum(1 for x in out if x["provider"] == q["provider"]) >= 2 or \
                sum(1 for x in out if x["feature"] == q["feature"]) >= 2:
            continue
        seen.add(k)
        out.append(q)
        if len(out) >= n:
            break
    return out


def quiz_save(db: Session, name: str, score: int, total: int, kind: str = "quiz") -> dict:
    from ..models import QuizResult
    name = (name or "").strip()[:60]
    if not name or total <= 0 or not 0 <= score <= total:
        raise ValueError("Naam, score en aantal vragen zijn verplicht")
    r = QuizResult(name=name, score=score, total=total, kind=kind if kind in ("quiz", "bezwaren") else "quiz")
    db.add(r)
    db.commit()
    return {"id": r.id, "name": r.name, "score": r.score, "total": r.total}


def quiz_board(db: Session, days: int = 90, kind: str = "quiz") -> list[dict]:
    from ..models import QuizResult
    since = datetime.now() - timedelta(days=days)
    rows: dict[str, dict] = {}
    for r in db.scalars(select(QuizResult).where(QuizResult.created_at >= since, QuizResult.kind == kind).order_by(QuizResult.created_at)):
        x = rows.setdefault(r.name.lower(), {"name": r.name, "rounds": 0, "best": 0, "score": 0, "total": 0, "last": None})
        x["rounds"] += 1
        x["score"] += r.score
        x["total"] += r.total
        x["best"] = max(x["best"], round(100 * r.score / r.total))
        x["last"] = r.created_at.isoformat()
    out = [{**x, "pct": round(100 * x["score"] / x["total"]) if x["total"] else 0} for x in rows.values()]
    return sorted(out, key=lambda x: (-x["pct"], -x["rounds"]))


# ---------------------------------------------------------------- klantadvies (profiel + genoemde concurrent)
def client_advice(db: Session, vehicle: str = "auto", build_year: int | None = None, km: int | None = None,
                  daily: bool = False, driver_age: int | None = None, level: str | None = None,
                  competitor_id: int | None = None) -> dict:
    """Eén overzicht voor het gesprek: past Vetera, wat is voor déze klant beter, welke alternatieven zijn reëel."""
    f = fit(db, vehicle, build_year, km, daily, driver_age, level)
    res = f["results"]
    vet = next((r for r in res if r["is_reference"]), None)
    comp = next((r for r in res if r["provider_id"] == competitor_id), None) if competitor_id else None
    card = None
    if competitor_id:
        try:
            card = talkcard(db, competitor_id, level, vehicle)
        except ValueError:
            card = None
    # wat is voor deze klant relevant: dagelijks gebruik en kilometers alleen tonen als de klant ze noemt
    skip = set()
    if not daily:
        skip.add("acc_dagelijks_gebruik")
    if not driver_age:
        skip.add("acc_min_leeftijd_bestuurder")
    pick = lambda xs: [x for x in xs if x["key"] not in skip][:6]  # noqa: E731
    alternatives = [r for r in res if not r["is_reference"] and r["verdict"] in ("past", "let_op")
                    and r["provider_id"] != competitor_id][:6]
    return {
        "input": f["input"], "date": datetime.now().date().isoformat(), "vetera": vet, "competitor": comp,
        "ready": bool(card and card.get("ready")),
        "vetera_better": pick(card["vetera_better"]) if card and card.get("ready") else [],
        "competitor_better": pick(card["competitor_better"]) if card and card.get("ready") else [],
        "competitor_name": card["provider"]["name"] if card else None,
        "competitor_logo": card["provider"]["logo"] if card else None,
        "answers": card.get("answers", [])[:3] if card and card.get("ready") else [],
        "alternatives": alternatives,
        "counts": {k: sum(1 for r in res if not r["is_reference"] and r["verdict"] == k)
                   for k in ("past", "let_op", "onbekend", "past_niet")},
        "note": "Indicatie op basis van de openbare voorwaarden zoals vastgelegd op de genoemde datum. De verzekeraar "
                "beslist over acceptatie; ‘onbekend’ betekent niet vastgesteld, niet ‘niet verzekerd’.",
    }


# ---------------------------------------------------------------- wat werkt in gesprekken (win/verlies per argument)
def update_mention(db: Session, mention_id: int, outcome: str | None, argument: str | None) -> dict:
    m = db.get(Mention, mention_id)
    if not m:
        raise ValueError("Vermelding niet gevonden.")
    if outcome is not None:
        m.outcome = outcome if outcome in ("behouden", "verloren", "onbekend") else None
    if argument is not None:
        ok = argument in ("prijs", "geen") or db.scalars(select(Feature).where(Feature.key == argument)).first()
        m.argument = argument if ok else None
    db.commit()
    return {"id": m.id, "outcome": m.outcome, "argument": m.argument}


def argument_stats(db: Session, days: int = 180) -> list[dict]:
    """Per gebruikt argument: hoe vaak bleef de klant bij Vetera? Alleen vermeldingen met een bekende afloop."""
    labels = {f.key: f.label for f in db.scalars(select(Feature))} | {"prijs": "Prijs", "geen": "Geen argument"}
    since = datetime.now() - timedelta(days=days)
    rows: dict[str, dict] = {}
    for m in db.scalars(select(Mention).where(Mention.created_at >= since, Mention.argument.is_not(None),
                                              Mention.outcome.in_(["behouden", "verloren"]))):
        r = rows.setdefault(m.argument, {"key": m.argument, "label": labels.get(m.argument, m.argument), "kept": 0, "lost": 0})
        r["kept" if m.outcome == "behouden" else "lost"] += 1
    out = [{**r, "total": r["kept"] + r["lost"], "rate": round(100 * r["kept"] / (r["kept"] + r["lost"]))} for r in rows.values()]
    return sorted(out, key=lambda r: (-r["total"], -r["rate"]))


# ---------------------------------------------------------------- gatenjacht
def propose_gap(db: Session, data: dict) -> dict:
    """Een adviseur draagt een passage aan voor een leeg vakje. Alleen met een citaat dat letterlijk in het document
    staat; komt als 'te beoordelen' in Snel beoordelen en telt pas mee na goedkeuring."""
    from ..models import DocumentVersion
    from .documents import verify_quote
    name = (data.get("contributor") or "").strip()[:60]
    if not name:
        raise ValueError("Vul je voornaam in.")
    prod = db.get(Product, int(data.get("product_id") or 0))
    feat = db.get(Feature, int(data.get("feature_id") or 0))
    if not prod or not feat:
        raise ValueError("Product of kenmerk niet gevonden.")
    if data.get("status") not in KNOWN_STATUSES:
        raise ValueError("Kies wat er staat.")
    vid = int(data.get("document_version_id") or 0)
    quote = (data.get("quote") or "").strip()
    if not db.get(DocumentVersion, vid) or len(quote) < 8:
        raise ValueError("Een citaat uit het document is verplicht.")
    if not verify_quote(db, vid, data.get("page_number"), quote).get("verified"):
        raise ValueError("Dit citaat staat niet letterlijk in het document. Kopieer de tekst precies.")
    if db.scalars(select(Finding).where(Finding.product_id == prod.id, Finding.feature_id == feat.id,
                                        Finding.is_current.is_(True), Finding.coverage_level.is_(None))).first():
        raise ValueError("Dit kenmerk is al bekend.")
    f = Finding(product_id=prod.id, feature_id=feat.id, status=data["status"], value_text=(data.get("value_text") or None),
                quote=quote, quote_verified=True, document_version_id=vid, page_number=data.get("page_number"),
                article=data.get("article"), origin="adviseur", review_status="te_beoordelen", locked=False,
                contributor=name, explanation=f"Aangedragen door {name} via de gatenjacht; nog te beoordelen.")
    db.add(f)
    db.flush()
    audit(db, "finding", f.id, "voorstel_adviseur", {"door": name, "kenmerk": feat.key}, actor="adviseur")
    db.commit()
    return {"id": f.id}


def hunt_board(db: Session, days: int = 90) -> list[dict]:
    """Punten: 3 per goedgekeurd voorstel, 1 per voorstel dat nog beoordeeld wordt; afgewezen telt niet."""
    since = datetime.now() - timedelta(days=days)
    rows: dict[str, dict] = {}
    for f in db.scalars(select(Finding).where(Finding.contributor.is_not(None), Finding.created_at >= since)):
        r = rows.setdefault(f.contributor.lower(), {"name": f.contributor, "approved": 0, "pending": 0, "rejected": 0})
        if f.review_status in ("goedgekeurd", "gecorrigeerd"):
            r["approved"] += 1
        elif f.review_status == "afgewezen":
            r["rejected"] += 1
        elif f.is_current:
            r["pending"] += 1
    out = [{**r, "points": 3 * r["approved"] + r["pending"]} for r in rows.values()]
    return sorted(out, key=lambda r: -r["points"])
