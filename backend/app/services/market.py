"""Marktinzichten: klanttypes, marktstandaard, waarom verliezen we, ontbrekende documenten en marktontwikkeling.

Alles werkt op vastgelegde bevindingen; onbekend blijft onbekend en telt nergens als 'niet verzekerd'.
"""
from __future__ import annotations

from collections import Counter
from datetime import datetime, timedelta
from statistics import median

from sqlalchemy import select
from sqlalchemy.orm import Session

from ..models import Document, DocumentDiff, DocumentVersion, Feature, Finding, Mention, Product, Provider
from .analysis import current_findings
from .common import FINDING_STATUSES, KNOWN_STATUSES
from .insights import _vetera_product
from .roles import NUMERIC, REASONS, _main_product, _numbers, _val, compare_pair
from .weighing import IMPACT, PERSONAS

RANK = {"gedekt": 3, "aanvullende_clausule": 2, "voorwaardelijk": 2, "uitgesloten": 0}


def _nl_competitors(db: Session) -> list[Provider]:
    return [p for p in db.scalars(select(Provider).where(Provider.status == "actief", Provider.is_reference.is_(False))
                                  .order_by(Provider.name)) if (p.market or "NL") == "NL"]


def _logo(p: Provider) -> str | None:
    return f"/api/providers/{p.id}/logo" if p.logo_status == "goedgekeurd" else None


# ---------------------------------------------------------------- klanttypes
def persona_ranking(db: Session, vehicle: str = "auto", level: str | None = None) -> dict:
    """Per klanttype: hoe staat Vetera tegenover elke concurrent (gewogen), en waar zit het verschil."""
    ref = _vetera_product(db, vehicle)
    if not ref:
        return {"personas": []}
    provs = [(p, _main_product(db, p, vehicle, "oldtimer")) for p in _nl_competitors(db)]
    provs = [(p, o) for p, o in provs if o]
    out = []
    for key, pdef in [("standaard", {"label": "Standaardweging", "hint": "De gewichten zoals ingesteld"}), *PERSONAS.items()]:
        rows, wins, losses = [], Counter(), Counter()
        for p, o in provs:
            pair = compare_pair(db, ref, o, level, None if key == "standaard" else key)
            net = pair["score"]["vetera"] - pair["score"]["other"]
            rows.append({"provider_id": p.id, "name": p.name, "logo": _logo(p), "vetera": pair["score"]["vetera"],
                         "other": pair["score"]["other"], "net": net, "known": pair["reliability"]["pct_known"]})
            for x in pair["vetera_better"]:
                if x["weight"]:
                    wins[x["feature"]] += x["weight"]
            for x in pair["competitor_better"]:
                if x["weight"]:
                    losses[x["feature"]] += x["weight"]
        rows.sort(key=lambda r: (r["net"], r["name"]))
        out.append({"key": key, "label": pdef["label"], "hint": pdef["hint"],
                    "focus": [db.scalars(select(Feature).where(Feature.key == k)).first().label
                              for k, w in pdef.get("weights", {}).items()
                              if w == 3 and db.scalars(select(Feature).where(Feature.key == k)).first()],
                    "better": sum(1 for r in rows if r["net"] > 0), "worse": sum(1 for r in rows if r["net"] < 0),
                    "equal": sum(1 for r in rows if r["net"] == 0), "total": len(rows), "rows": rows,
                    "strengths": [k for k, _ in wins.most_common(3)], "weaknesses": [k for k, _ in losses.most_common(3)]})
    return {"vehicle": vehicle, "level": level, "personas": out}


# ---------------------------------------------------------------- marktstandaard
def market_standard(db: Session, vehicle: str = "auto") -> list[dict]:
    """Wat doet de meerderheid van de Nederlandse aanbieders per kenmerk, en waar staat Vetera daartegenover?"""
    ref = _vetera_product(db, vehicle)
    feats = db.scalars(select(Feature).where(Feature.active.is_(True)).order_by(Feature.sort_order)).all()
    prods = [o for o in (_main_product(db, p, vehicle, "oldtimer") for p in _nl_competitors(db)) if o]
    fm = current_findings(db, [o.id for o in prods] + ([ref.id] if ref else []))
    out = []
    for f in feats:
        rows = [fm.get((o.id, f.id)) for o in prods]
        rows = [r for r in rows if r and r.status in KNOWN_STATUSES]
        vet = fm.get((ref.id, f.id)) if ref else None
        vet = vet if vet and vet.status in KNOWN_STATUSES else None
        item = {"key": f.key, "feature": f.label, "category": f.category, "weight": f.weight or 2, "known": len(rows),
                "total": len(prods), "impact": IMPACT.get(f.key), "vetera": _val(vet, f) if vet else None,
                "standard": None, "share": None, "position": "onbekend"}
        if len(rows) < 3:
            item["position"] = "te_weinig"
            out.append(item)
            continue
        rule = NUMERIC.get(f.key)
        nums = []
        if rule:
            pick = {"max": max, "min": min, "first": lambda xs: xs[0]}[rule[0]]
            pairs = [(pick(_numbers(r)), r) for r in rows if _numbers(r)]
            nums = [n for n, _ in pairs]
        if rule and len(nums) >= 3:
            md = median(nums)
            at = Counter(_val(r, f) for n, r in pairs if n == md)   # originele tekst met eenheid, bijv. 'max. 7.500 km'
            item["standard"] = at.most_common(1)[0][0] if at else f"{md:,.0f}".replace(",", ".")
            item["standard_number"] = md
            item["share"] = round(100 * sum(1 for n in nums if n == md) / len(nums))
            item["numbers"] = sorted(nums)
            vn = pick(_numbers(vet)) if vet and _numbers(vet) else None
            if vn is not None:
                better = vn > md if rule[1] == "hoger" else vn < md
                item["position"] = "op" if vn == md else "boven" if better else "onder"
                item["vetera_number"] = vn
        else:
            st = Counter(r.status for r in rows)
            modal, n = st.most_common(1)[0]
            vals = Counter(_val(r, f) for r in rows if r.status == modal)
            item["standard"] = vals.most_common(1)[0][0] if vals else FINDING_STATUSES.get(modal, modal).lower()
            item["standard_status"] = modal
            item["share"] = round(100 * n / len(rows))
            if vet and vet.status in RANK and modal in RANK:
                d = RANK[vet.status] - RANK[modal]
                item["position"] = "op" if d == 0 else "boven" if d > 0 else "onder"
        out.append(item)
    return out


# ---------------------------------------------------------------- waarom verliezen we klanten
def loss_analysis(db: Session, days: int = 365, vehicle: str = "auto") -> dict:
    since = datetime.now() - timedelta(days=days)
    ms = db.scalars(select(Mention).where(Mention.created_at >= since)).all()
    lost = [m for m in ms if m.outcome == "verloren"]
    kept = [m for m in ms if m.outcome == "behouden"]
    ref = _vetera_product(db, vehicle)
    per: dict[int, dict] = {}
    for m in lost:
        if m.provider_id is None:
            continue
        r = per.setdefault(m.provider_id, {"count": 0, "reasons": Counter()})
        r["count"] += 1
        r["reasons"][m.reason or "onbekend"] += 1
    rows = []
    for pid, r in sorted(per.items(), key=lambda kv: -kv[1]["count"]):
        p = db.get(Provider, pid)
        o = _main_product(db, p, vehicle, "oldtimer") if p else None
        pair = compare_pair(db, ref, o, None) if (ref and o) else None
        worse = [x["feature"] for x in (pair["competitor_better"] if pair else [])][:3]
        top, n = r["reasons"].most_common(1)[0]
        if top == "prijs" and not worse:
            concl = "Vooral om de prijs; inhoudelijk is deze concurrent niet aantoonbaar beter."
        elif top in ("dekking", "voorwaarden") and worse:
            concl = f"Om de inhoud, en die is aantoonbaar beter bij: {', '.join(worse)}."
        elif top in ("dekking", "voorwaarden"):
            concl = "Klanten noemen de inhoud, maar uit de voorwaarden blijkt geen aantoonbaar voordeel. Mogelijk een perceptie of nog onbekend kenmerk."
        else:
            concl = f"Meest genoemd: {REASONS.get(top, top).lower()}."
        rows.append({"provider_id": pid, "name": p.name if p else "?", "logo": _logo(p) if p else None, "lost": r["count"],
                     "reasons": [{"key": k, "label": REASONS.get(k, k), "count": c} for k, c in r["reasons"].most_common()],
                     "competitor_better": worse, "conclusion": concl})
    reasons = Counter(m.reason or "onbekend" for m in lost)
    return {"days": days, "lost": len(lost), "kept": len(kept), "unknown_outcome": len(ms) - len(lost) - len(kept),
            "reasons": [{"key": k, "label": REASONS.get(k, k), "count": c} for k, c in reasons.most_common()], "providers": rows}


# ---------------------------------------------------------------- ontbrekende documenten
def missing_documents(db: Session) -> list[dict]:
    """Per aanbieder: welke soorten documenten van het oldtimerproduct hebben we, en wat ontbreekt."""
    out = []
    provs = [p for p in db.scalars(select(Provider).where(Provider.status == "actief").order_by(Provider.name))
             if (p.market or "NL") == "NL"]
    for p in provs:
        prod_ids = [x.id for x in p.products if (x.segment or "oldtimer") == "oldtimer"]
        if not prod_ids:
            continue
        docs = db.scalars(select(Document).where(Document.provider_id == p.id)).all()
        types = Counter(d.document_type or "overig" for d in docs if d.product_id in prod_ids or d.product_id is None)
        missing = [t for t in ("polisvoorwaarden", "verzekeringskaart") if not types.get(t)]
        out.append({"provider_id": p.id, "name": p.name, "logo": _logo(p), "is_reference": p.is_reference,
                    "types": dict(types), "missing": missing, "website": p.website})
    out.sort(key=lambda r: (not r["is_reference"], -len(r["missing"]), r["name"]))
    return out


# ---------------------------------------------------------------- marktontwikkeling
def trends(db: Session, days: int = 365) -> dict:
    """Wijzigingen in voorwaarden over tijd: nieuwe documentversies en bevindingen die door een nieuwere versie
    van hetzelfde document zijn vervangen (geen menselijke correcties)."""
    since = datetime.now() - timedelta(days=days)
    diffs = db.scalars(select(DocumentDiff).where(DocumentDiff.created_at >= since)).all()
    by_prov = Counter()
    for d in diffs:
        doc = db.get(Document, d.document_id)
        if doc and doc.provider_id:
            by_prov[doc.provider_id] += 1
    changes: dict[str, list] = {}
    for old in db.scalars(select(Finding).where(Finding.is_current.is_(False), Finding.superseded_by_id.is_not(None))):
        new = db.get(Finding, old.superseded_by_id)
        if not new or new.created_at < since or not old.document_version_id or not new.document_version_id:
            continue
        vo, vn = db.get(DocumentVersion, old.document_version_id), db.get(DocumentVersion, new.document_version_id)
        if not vo or not vn or vo.document_id != vn.document_id or vo.id == vn.id:
            continue  # alleen echte nieuwe versies van hetzelfde document
        if (old.status, old.value_text) == (new.status, new.value_text):
            continue
        feat = db.get(Feature, new.feature_id)
        prod = db.get(Product, new.product_id)
        prov = db.get(Provider, prod.provider_id) if prod else None
        changes.setdefault(feat.label if feat else "?", []).append({
            "provider": prov.name if prov else "?", "from": _val(old, feat), "to": _val(new, feat), "at": new.created_at.isoformat()})
    names = {p.id: p.name for p in db.scalars(select(Provider))}
    return {"days": days, "documents_changed": [{"name": names.get(k, "?"), "count": v} for k, v in by_prov.most_common()],
            "features": [{"feature": k, "count": len(v), "changes": v} for k, v in sorted(changes.items(), key=lambda kv: -len(kv[1]))]}


# ---------------------------------------------------------------- halfjaarlijkse prijscheck
def price_check(db: Session, profile_id: int) -> dict:
    """Per aanbieder het hoofdproduct voor het voertuig van het profiel, met de laatst vastgelegde premie.
    Alleen weergave; premies worden handmatig ingevoerd (geen geautomatiseerde offerteaanvragen)."""
    from ..models import PremiumObservation, ReferenceProfile
    prof = db.get(ReferenceProfile, profile_id)
    if not prof:
        return {"profile": None, "rows": []}
    vehicle = prof.vehicle_category or "auto"
    provs = [p for p in db.scalars(select(Provider).where(Provider.status == "actief")
                                   .order_by(Provider.is_reference.desc(), Provider.name)) if (p.market or "NL") == "NL"]
    rows = []
    for p in provs:
        prod = (_vetera_product(db, vehicle) if p.is_reference else None) or _main_product(db, p, vehicle, "oldtimer")
        last = db.scalars(select(PremiumObservation).where(PremiumObservation.profile_id == prof.id,
                                                           PremiumObservation.provider_id == p.id,
                                                           PremiumObservation.is_historical.is_(False))
                          .order_by(PremiumObservation.reference_date.desc(), PremiumObservation.id.desc())).first()
        age_days = (datetime.now().date() - last.reference_date).days if last and last.reference_date else None
        rows.append({"provider_id": p.id, "name": p.name, "logo": _logo(p), "is_reference": p.is_reference,
                     "website": p.website, "product_id": prod.id if prod else None, "product": prod.name if prod else None,
                     "last": {"id": last.id, "annual": last.annual_premium, "date": last.reference_date.isoformat() if last.reference_date else None,
                              "type": last.observation_type} if last else None,
                     "due": age_days is None or age_days > 183})
    return {"profile": {"id": prof.id, "name": prof.name, "vehicle": vehicle, "is_example": getattr(prof, "is_example", False)},
            "rows": rows, "due": sum(1 for r in rows if r["due"] and r["product_id"])}
