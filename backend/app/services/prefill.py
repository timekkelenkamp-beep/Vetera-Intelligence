"""Voorvergelijking toepassen: bevindingen uit prefill_data overnemen, maar alleen als het citaat letterlijk
terug te vinden is in het document dat de server zelf van de opgegeven URL heeft opgehaald.

- Bestaande actuele bevindingen (AI, handmatig, vergrendeld) worden nooit overschreven of vervangen.
- Een citaat dat niet (meer) klopt, bijvoorbeeld omdat de aanbieder het document heeft gewijzigd, wordt
  overgeslagen; het kenmerk blijft dan 'onbekend'.
- Alles krijgt review_status 'te_beoordelen' en origin 'voorvergelijking'.
"""
from __future__ import annotations

from sqlalchemy import select
from sqlalchemy.orm import Session

from ..models import Document, DocumentVersion, Feature, Finding, Product, Provider
from . import prefill_data
from .common import COVERAGE_LEVELS, KNOWN_STATUSES, audit

ORIGIN = "voorvergelijking"


def rows() -> list[dict]:
    return [x for k in dir(prefill_data) if k.isupper() and isinstance(getattr(prefill_data, k), list)
            for x in getattr(prefill_data, k) if isinstance(x, dict)]


VEHICLE_NAMES = {"auto": "auto", "motor": "motor", "bromfiets": "bromfiets"}


def ensure_vehicle_products(db: Session) -> int:
    """Splits een oldtimerproduct per voertuigsoort (auto, motor, bromfiets) zoals de aanbieder ze verzekert.
    Het bestaande product wordt het autoproduct; documenten en bevindingen blijven daar staan."""
    made = 0
    for name, vehicles in prefill_data.VEHICLES.items():
        prov = db.scalars(select(Provider).where(Provider.name == name)).first()
        if not prov:
            continue
        prods = [p for p in prov.products if (p.segment or "oldtimer") == "oldtimer" and p.canonical_product_id is None]
        if not prods:
            continue
        have = {p.vehicle_category for p in prods}
        base = next((p for p in prods if p.vehicle_category in ("meerdere", "auto")), prods[0])
        if base.vehicle_category == "meerdere":
            base.vehicle_category = "auto"
            if base.name == "Oldtimerverzekering":
                base.name = "Oldtimerverzekering auto"
            audit(db, "product", base.id, "voertuig_vastgelegd", {"vehicle_category": "auto"}, "systeem")
            have = {p.vehicle_category for p in prods}
        for v in vehicles:
            if v in have:
                continue
            np = Product(provider_id=prov.id, name=f"Oldtimerverzekering {VEHICLE_NAMES[v]}", vehicle_category=v,
                         segment="oldtimer", url=base.url, status=base.status,
                         notes=f"Aangemaakt omdat {prov.name} volgens de eigen documenten ook {v}s verzekert.")
            db.add(np)
            db.flush()
            audit(db, "product", np.id, "aangemaakt", {"name": np.name, "bron": "voorvergelijking"}, "systeem")
            made += 1
    db.commit()
    return made


def _products(db: Session, prov: Provider, seg: str, veh: str | None) -> list[Product]:
    """veh None = regel geldt voor alle voertuigen van dit segment; anders alleen dat voertuig."""
    prods = [p for p in prov.products if (p.segment or "oldtimer") == seg and p.canonical_product_id is None]
    if veh:
        hit = [p for p in prods if p.vehicle_category == veh] or [p for p in prods if p.vehicle_category == "meerdere"]
        if not hit and veh == "auto" and len(prods) == 1:
            hit = prods
        return hit[:1]
    return prods


def _current_version(db: Session, url: str) -> DocumentVersion | None:
    for v in db.scalars(select(DocumentVersion).where(DocumentVersion.source_url == url)
                        .order_by(DocumentVersion.imported_at.desc())):
        doc = db.get(Document, v.document_id)
        if doc and doc.current_version_id == v.id and v.status == "gereed":
            return v
    return None


def apply_prefill(db: Session) -> dict:
    from .documents import verify_quote
    feats = {f.key: f for f in db.scalars(select(Feature))}
    out = {"created": 0, "existing": 0, "not_verified": 0, "missing_document": 0, "missing_product": 0,
           "vehicle_products": ensure_vehicle_products(db)}
    provs = {p.name.lower(): p for p in db.scalars(select(Provider))}
    for r in rows():
        prov, feat = provs.get(r["p"].lower()), feats.get(r["f"])
        if not prov or not feat or r["st"] not in KNOWN_STATUSES:
            out["missing_product"] += 1
            continue
        prods = _products(db, prov, r.get("seg") or "oldtimer", r.get("veh"))
        if not prods:
            out["missing_product"] += 1
            continue
        v = _current_version(db, r["url"])
        if not v:
            out["missing_document"] += 1
            continue
        for prod in prods:
            _apply_one(db, r, prod, feat, v, out, verify_quote)
    audit(db, "data", None, "voorvergelijking_toegepast", out, "systeem")
    db.commit()
    return out


def _apply_one(db, r, prod, feat, v, out, verify_quote):
    lv = r.get("lv") if r.get("lv") in COVERAGE_LEVELS else None
    existing = db.scalars(select(Finding).where(
        Finding.product_id == prod.id, Finding.feature_id == feat.id, Finding.is_current.is_(True),
        Finding.coverage_level.is_(None) if lv is None else Finding.coverage_level == lv)).first()
    if existing:
        out["existing"] += 1  # nooit iets bestaands vervangen
        return
    vq = verify_quote(db, v.id, None, r["q"])
    if not vq["verified"]:
        out["not_verified"] += 1
        return
    db.add(Finding(product_id=prod.id, feature_id=feat.id, coverage_level=lv, status=r["st"],
                   value_text=r.get("v"), value_number=r.get("n"),
                   explanation=r.get("e") or "Voorvergelijking uit de officiële documenten; controleer de bron.",
                   document_version_id=v.id, page_number=vq.get("page_number"), quote=r["q"], quote_verified=True,
                   origin=ORIGIN, confidence="middel", review_status="te_beoordelen"))
    out["created"] += 1


def recheck_after_new_version(db: Session, document_id: int, new_version_id: int) -> list[dict]:
    """Na een nieuwe documentversie: staan de citaten van de actuele bevindingen er nog letterlijk in?

    Bevindingen worden niet aangepast (ook niet vergrendelde); een citaat dat niet meer terug te vinden is,
    levert een melding 'Mogelijk gewijzigd' op zodat een mens het kan beoordelen."""
    from .documents import verify_quote
    from .monitor import notify
    old_ids = [v.id for v in db.scalars(select(DocumentVersion).where(DocumentVersion.document_id == document_id,
                                                                       DocumentVersion.id != new_version_id))]
    if not old_ids:
        return []
    changed = []
    for f in db.scalars(select(Finding).where(Finding.document_version_id.in_(old_ids), Finding.is_current.is_(True),
                                              Finding.quote.is_not(None))):
        if verify_quote(db, new_version_id, None, f.quote).get("verified"):
            continue
        prod = db.get(Product, f.product_id)
        prov = db.get(Provider, prod.provider_id) if prod else None
        feat = db.get(Feature, f.feature_id)
        changed.append({"finding_id": f.id, "provider_id": prov.id if prov else None,
                        "provider": prov.name if prov else "?", "feature": feat.label if feat else "?",
                        "value": f.value_text or f.status})
    seen = set()
    for c in changed:
        key = (c["provider"], c["feature"])
        if key in seen:
            continue
        seen.add(key)
        notify(db, "voorwaarden_gewijzigd", f"Mogelijk gewijzigd: {c['provider']} – {c['feature']}",
               f"De passage voor ‘{c['feature']}’ (nu: {c['value']}) staat niet meer letterlijk in de nieuwe versie "
               f"van de voorwaarden. Controleer of de regel is aangepast.",
               f"/documenten/{document_id}", "belangrijk")
    if changed:
        audit(db, "document", document_id, "citaten_hercontrole", {"niet_gevonden": len(changed)})
    return changed
