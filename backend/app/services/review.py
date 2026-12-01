"""Snel beoordelen: één bevinding tegelijk, twijfelgevallen eerst.

Twijfel wordt alleen gesignaleerd, nooit automatisch opgelost:
- tegenstrijdig: bij een ruimere dekking minder dekking dan bij een smallere (of 'alle dekkingen' botst met een niveau);
- citaat_niet_gevonden: het citaat staat niet letterlijk in het document;
- melding_adviseur: een adviseur meldde 'Klopt niet';
- mogelijk_gewijzigd: er is een nieuwere documentversie waarin het citaat niet meer voorkomt.
"""
from __future__ import annotations

import re

from sqlalchemy import select
from sqlalchemy.orm import Session

from ..models import AuditLog, Document, DocumentPage, DocumentVersion, Feature, Finding, Product, Provider
from .common import COVERAGE_LEVELS, FINDING_STATUSES, KNOWN_STATUSES, LEVEL_ORDER, normalize_text

RANK = {"gedekt": 3, "aanvullende_clausule": 2, "voorwaardelijk": 2, "uitgesloten": 0}
FLAG_TEXT = {
    "tegenstrijdig": "Tegenstrijdig met een ander dekkingsniveau",
    "citaat_niet_gevonden": "Citaat niet letterlijk teruggevonden in het document",
    "melding_adviseur": "Een adviseur meldde ‘Klopt niet’",
    "mogelijk_gewijzigd": "Nieuwere documentversie: citaat staat er niet meer in",
}


def _level_label(lv: str | None) -> str:
    return COVERAGE_LEVELS.get(lv, lv) if lv else "alle dekkingen"


def contradictions(rows: list[Finding], feats: dict[int, Feature]) -> dict[int, str]:
    """finding_id → uitleg. Alleen voor dekkingskenmerken (dek_*); eigen risico mag per niveau verschillen."""
    out: dict[int, str] = {}
    groups: dict[tuple[int, int], list[Finding]] = {}
    for f in rows:
        if f.status in RANK and feats.get(f.feature_id) and feats[f.feature_id].key.startswith("dek_"):
            groups.setdefault((f.product_id, f.feature_id), []).append(f)
    for fs in groups.values():
        if len(fs) < 2:
            continue
        general = [f for f in fs if f.coverage_level is None]
        levels = sorted((f for f in fs if f.coverage_level in LEVEL_ORDER), key=lambda f: LEVEL_ORDER.index(f.coverage_level))
        for g in general:
            for f in levels:
                if abs(RANK[g.status] - RANK[f.status]) >= 2:
                    for a, b in ((g, f), (f, g)):
                        out[a.id] = (f"Voor alle dekkingen ‘{FINDING_STATUSES.get(g.status, g.status).lower()}’, maar bij "
                                     f"{_level_label(f.coverage_level)} ‘{FINDING_STATUSES.get(f.status, f.status).lower()}’")
        for i, lo in enumerate(levels):
            for hi in levels[i + 1:]:
                if RANK[lo.status] - RANK[hi.status] >= 2:
                    msg = (f"Bij {_level_label(lo.coverage_level)} ‘{FINDING_STATUSES.get(lo.status, lo.status).lower()}’, maar bij "
                           f"de ruimere {_level_label(hi.coverage_level)} ‘{FINDING_STATUSES.get(hi.status, hi.status).lower()}’")
                    out[lo.id] = out[hi.id] = msg
    return out


def _context(db: Session, f: Finding, width: int = 260) -> str | None:
    """Tekst rond het citaat op de pagina, zodat de beoordelaar de zin in zijn verband ziet."""
    if not f.document_version_id or not f.quote:
        return None
    q = f.quote.strip()
    head = re.escape(" ".join(q.split()[:5])).replace(r"\ ", r"\s+")
    pages = db.scalars(select(DocumentPage).where(DocumentPage.version_id == f.document_version_id)
                       .order_by(DocumentPage.page_number)).all()
    if f.page_number:
        pages.sort(key=lambda p: p.page_number != f.page_number)
    for p in pages:
        m = re.search(head, p.text or "", re.I)
        if m:
            a, b = max(0, m.start() - width), min(len(p.text), m.start() + len(q) + width)
            return ("…" if a else "") + " ".join(p.text[a:b].split()) + ("…" if b < len(p.text) else "")
    return None


def _flags(db: Session, rows: list[Finding], feats: dict[int, Feature]) -> dict[int, list[dict]]:
    from .documents import verify_quote
    flags: dict[int, list[dict]] = {}
    add = lambda fid, k, extra=None: flags.setdefault(fid, []).append({"key": k, "text": extra or FLAG_TEXT[k]})  # noqa: E731
    for fid, msg in contradictions(rows, feats).items():
        add(fid, "tegenstrijdig", msg)
    reported = {(a.changes or {}).get("bevinding") for a in db.scalars(select(AuditLog).where(AuditLog.action == "feedback_adviseur"))}
    current_version: dict[int, int | None] = {}
    for f in rows:
        if f.quote_verified is False:
            add(f.id, "citaat_niet_gevonden")
        if f.id in reported:
            add(f.id, "melding_adviseur")
        if f.document_version_id and f.quote:
            v = db.get(DocumentVersion, f.document_version_id)
            if v and v.document_id not in current_version:
                d = db.get(Document, v.document_id)
                current_version[v.document_id] = d.current_version_id if d else None
            cur = current_version.get(v.document_id) if v else None
            if cur and cur != f.document_version_id and not verify_quote(db, cur, None, f.quote).get("verified"):
                add(f.id, "mogelijk_gewijzigd")
    return flags


def queue(db: Session, provider_id: int | None = None, only_doubt: bool = False, limit: int = 40) -> dict:
    feats = {f.id: f for f in db.scalars(select(Feature).where(Feature.active.is_(True)))}
    prods = {p.id: p for p in db.scalars(select(Product))}
    provs = {p.id: p for p in db.scalars(select(Provider))}
    rows = [f for f in db.scalars(select(Finding).where(Finding.is_current.is_(True))) if f.feature_id in feats
            and f.product_id in prods and (not provider_id or prods[f.product_id].provider_id == provider_id)]
    flags = _flags(db, rows, feats)
    todo = [f for f in rows if f.review_status == "te_beoordelen" and not f.locked]
    if only_doubt:
        todo = [f for f in todo if f.id in flags]
    todo.sort(key=lambda f: (-len(flags.get(f.id, [])), f.contributor is None, not feats[f.feature_id].is_core,
                             provs[prods[f.product_id].provider_id].name, feats[f.feature_id].sort_order or 0))
    by_pf: dict[tuple[int, int], list[Finding]] = {}
    for f in rows:
        by_pf.setdefault((f.product_id, f.feature_id), []).append(f)
    # dezelfde regel (zelfde citaat en uitkomst) bij meerdere producten van één aanbieder: één kaart
    grouped: dict[tuple, list[Finding]] = {}
    for f in todo:
        k = (prods[f.product_id].provider_id, f.feature_id, f.coverage_level, f.status, f.value_text,
             normalize_text(f.quote or "") or f.id)
        grouped.setdefault(k, []).append(f)
    items = []
    for group in list(grouped.values())[:limit]:
        f = group[0]
        prod = prods[f.product_id]
        prov = provs[prod.provider_id]
        feat = feats[f.feature_id]
        items.append({
            "id": f.id, "ids": [x.id for x in group], "products": [prods[x.product_id].name for x in group],
            "vehicles": sorted({prods[x.product_id].vehicle_category for x in group}),
            "provider_id": prov.id, "provider": prov.name, "is_reference": prov.is_reference,
            "logo": f"/api/providers/{prov.id}/logo" if prov.logo_status == "goedgekeurd" else None,
            "product": prod.name, "vehicle": prod.vehicle_category, "feature_id": feat.id, "feature": feat.label,
            "core": feat.is_core, "level": f.coverage_level, "level_label": _level_label(f.coverage_level),
            "status": f.status, "status_label": FINDING_STATUSES.get(f.status, f.status), "value": f.value_text,
            "value_number": f.value_number, "quote": f.quote, "version_id": f.document_version_id, "page": f.page_number,
            "origin": f.origin, "contributor": f.contributor, "context": _context(db, f),
            "flags": [fl for x in group for fl in flags.get(x.id, [])][:4],
            "siblings": [{"level_label": _level_label(o.coverage_level), "status_label": FINDING_STATUSES.get(o.status, o.status),
                          "value": o.value_text} for o in by_pf[(f.product_id, f.feature_id)] if o.id != f.id],
        })
    known = [f for f in rows if f.status in KNOWN_STATUSES]
    return {"items": items, "cards": len(grouped), "open": len([f for f in rows if f.review_status == "te_beoordelen" and not f.locked]),
            "doubt": len([f for f in rows if f.id in flags and f.review_status == "te_beoordelen" and not f.locked]),
            "reviewed": len([f for f in known if f.review_status in ("goedgekeurd", "gecorrigeerd")]), "total": len(known),
            "doubt_reviewed": len([f for f in rows if f.id in flags and f.review_status in ("goedgekeurd", "gecorrigeerd")])}
