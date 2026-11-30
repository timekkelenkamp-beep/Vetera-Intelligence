"""Startpakket: schoon beginnen, concurrenten klaarzetten, alles ophalen en (na akkoord) met AI vergelijken.

Alle gegevens komen live van de officiële websites; er wordt niets meegeleverd of verzonnen.
"""
from __future__ import annotations

import gc
import shutil

from sqlalchemy import select, text
from sqlalchemy.orm import Session

from ..config import get_settings
from ..db import Base
from ..models import Document, DocumentVersion, Finding, Product, Provider
from .ai_client import build_preview, estimate_cost, estimate_tokens
from .common import audit
from .settings_store import get_setting

VETERA_WEBSITE = "https://www.vetera-oldtimerverzekeringen.nl"

# Gecontroleerd in november 2026: officiële website en of er een Nederlandse oldtimerpolis is.
COMPETITORS = [
    {"name": "ASR", "website": "https://www.asr.nl", "provider_type": "verzekeraar",
     "description": "a.s.r. schadeverzekering; oldtimerverzekering voor auto en motor via adviseurs."},
    {"name": "KNAC", "website": "https://www.knac.nl", "provider_type": "tussenpersoon",
     "description": "KNAC Services (onderdeel van ANWB) bemiddelt de KNAC Classic Car-verzekering."},
    {"name": "Howden", "website": "https://www.oldtimer-verzekering.nl", "provider_type": "tussenpersoon",
     "description": "Howden Nederland, voorheen VLC & Partners; eigen oldtimersite oldtimer-verzekering.nl."},
    {"name": "Univé", "website": "https://www.unive.nl", "provider_type": "verzekeraar",
     "description": "Coöperatieve verzekeraar met oldtimerverzekering voor auto, motor en bromfiets."},
    {"name": "Veenstra & de Jong", "website": "https://www.veenstradejong.nl", "provider_type": "tussenpersoon",
     "description": "Assurantiekantoor in Heerenveen; bemiddelt oldtimerpolissen van meerdere verzekeraars."},
    {"name": "Kuiper Verzekeringen", "website": "https://www.kuiperverzekeringen.nl", "provider_type": "gevolmachtigde",
     "description": "Kuiper Assuradeuren; klassieke motorrijtuigenverzekering als gevolmachtigde."},
    {"name": "TVM", "website": "https://www.tvm.nl", "provider_type": "verzekeraar",
     "description": "TVM verzekeringen; oldtimerverzekering voor particulieren."},
    {"name": "GIO", "website": "https://gio.eu", "provider_type": "onbekend",
     "description": "GIO Klassiekerverzekering voor auto, motor en bromfiets."},
    {"name": "Hagerty", "website": "https://www.hagerty.co.uk", "provider_type": "onbekend", "foreign": True,
     "description": "Klassiekerverzekeraar in het Verenigd Koninkrijk en de VS. hagerty.nl is een ander bedrijf."},
    {"name": "Footman James", "website": "https://www.footmanjames.co.uk", "provider_type": "tussenpersoon", "foreign": True,
     "description": "Britse klassiekerverzekeraar (onderdeel van Everywhen)."},
]
FOREIGN_NOTE = ("Biedt geen Nederlandse oldtimerpolis aan (alleen Verenigd Koninkrijk). Daarom niet meegenomen in de "
                "vergelijking; zet de status op 'actief' als dat verandert.")

# tabellen die bij 'Opnieuw beginnen' blijven bestaan
KEEP_TABLES = {"features", "settings", "score_profiles", "import_mapping_templates", "alembic_version", "jobs",
               "reference_profiles"}


def reset_all(db: Session, keep_job_id: int | None = None) -> dict:
    """Wis alle concurrenten, documenten, bevindingen, premies en analyses (na een back-up)."""
    from ..routers.system import make_backup
    from .seed import seed_defaults
    backup = make_backup()
    s = get_settings()
    conn = db.connection()
    conn.execute(text("PRAGMA foreign_keys=OFF"))
    counts = {}
    for t in reversed(Base.metadata.sorted_tables):
        if t.name in KEEP_TABLES:
            continue
        counts[t.name] = conn.execute(t.delete()).rowcount
    conn.execute(text("DELETE FROM reference_profiles WHERE is_example = 0"))
    conn.execute(text("DELETE FROM jobs WHERE id != :j"), {"j": keep_job_id or -1})
    try:
        conn.execute(text("INSERT INTO page_fts(page_fts) VALUES('rebuild')"))
    except Exception:  # noqa: BLE001 - zoekindex is optioneel
        pass
    db.commit()
    conn = db.connection()
    conn.execute(text("PRAGMA foreign_keys=ON"))
    for sub in ("documents", "imports", "logos", "reports"):
        shutil.rmtree(s.data_dir / sub, ignore_errors=True)
        (s.data_dir / sub).mkdir(parents=True, exist_ok=True)
    seed_defaults(db)
    audit(db, "data", None, "opnieuw_begonnen", {"backup": backup.name})
    db.commit()
    return {"backup": backup.name, "deleted": {k: v for k, v in counts.items() if v}}


def ensure_providers(db: Session) -> list[Provider]:
    """Zet Vetera (met website) en de vaste concurrenten klaar; bestaande gegevens blijven staan."""
    vet = db.scalars(select(Provider).where(Provider.is_reference.is_(True))).first()
    if vet and not vet.website:
        vet.website = VETERA_WEBSITE
        vet.description = vet.description or "Vetera Oldtimerverzekeringen (Vrieling Adviesgroep)."
    by_name = {p.name.lower(): p for p in db.scalars(select(Provider))}
    out = [vet] if vet else []
    for c in COMPETITORS:
        p = by_name.get(c["name"].lower())
        if not p:
            p = Provider(name=c["name"], origin="startlijst", provider_type=c["provider_type"])
            db.add(p)
            db.flush()
            audit(db, "provider", p.id, "aangemaakt", {"name": p.name, "bron": "startpakket"}, "systeem")
        p.website = p.website or c["website"]
        p.description = p.description or c["description"]
        if c.get("foreign"):
            if p.status == "te_beoordelen":
                p.status = "afgewezen"
            p.verification_note = FOREIGN_NOTE
        else:
            if p.status == "te_beoordelen":
                p.status = "actief"
            p.verification_note = p.verification_note or "Website gecontroleerd; producten en voorwaarden automatisch opgehaald."
            out.append(p)
    db.commit()
    return out


def fetch_all(db: Session, progress, reset: bool = False) -> dict:
    """Haal voor Vetera en alle Nederlandse concurrenten de voorwaarden en productinformatie op (zonder AI)."""
    from .logos import auto_logo
    from .research import import_selected, start
    result = {"reset": None, "providers": []}
    if reset:
        progress("Back-up maken en gegevens wissen…", 0, 1)
        result["reset"] = reset_all(db, getattr(progress, "job_id", None))
    provs = ensure_providers(db)
    total = len(provs)
    for i, prov in enumerate(provs):
        name = prov.name

        def sub(msg, *_a, _n=name, _i=i):
            progress(f"{_n}: {msg}", _i, total)
        row = {"provider_id": prov.id, "name": name, "ok": False}
        try:
            sub("website doorzoeken…")
            res = start(db, prov.id, False, sub, ai_fallback=False)
            selection = [x["id"] for k in ("products", "documents", "premiums") for x in res[k] if x.get("selected")]
            imp = import_selected(db, prov.id, res["analysis_id"], selection, sub)
            prov = db.get(Provider, row["provider_id"])
            if prov.status == "te_beoordelen":
                prov.status = "actief"
            sub("logo ophalen…")
            try:
                auto_logo(db, prov)
            except Exception:  # noqa: BLE001 - logo is bijzaak
                pass
            prods = res["products"]
            row.update(ok=True, products=len(prods), documents=imp["created"]["documents"],
                       levels=sorted({lv for p in prods for lv in p.get("levels", [])}),
                       missing=res.get("missing", [])[:4], errors=imp["errors"][:3])
        except Exception as exc:  # noqa: BLE001 - één aanbieder mag de rest niet stoppen
            db.rollback()
            row["error"] = str(exc)[:300]
        result["providers"].append(row)
        db.commit()
        gc.collect()
    progress("Klaar", total, total)
    return result


# ---------------------------------------------------------------- AI-vergelijking
def _scope(db: Session, product: Product) -> list[DocumentVersion]:
    """De korte, gestructureerde bronnen per product: verzekeringskaarten en productpagina's.
    Zonder verzekeringskaart: ook korte polisvoorwaarden."""
    docs = db.scalars(select(Document).where(Document.product_id == product.id)).all()
    vs = [(d, db.get(DocumentVersion, d.current_version_id)) for d in docs if d.current_version_id]
    vs = [(d, v) for d, v in vs if v and v.status == "gereed"]
    kaart = [v for d, v in vs if d.document_type == "verzekeringskaart"]
    pages = [v for d, v in vs if d.document_type == "productinformatie"][:2]
    extra = [] if kaart else [v for d, v in vs if d.document_type in ("polisvoorwaarden", "aanvullende_voorwaarden")
                              and (v.page_count or 0) <= 40][:2]
    return kaart + pages + extra


def analysis_plan(db: Session) -> dict:
    """Welke documenten nog door AI gelezen moeten worden, met kostenraming (dry run)."""
    analysed = {v for (v,) in db.execute(select(Finding.document_version_id).where(Finding.origin == "ai").distinct())}
    feats = db.execute(text("SELECT COUNT(*) FROM features WHERE active = 1")).scalar() or 40
    model = get_setting(db, "ai_model", "claude-opus-5-5")
    items, cost = [], 0.0
    for prod in db.scalars(select(Product).join(Provider).where(Provider.status.in_(["actief"]))):
        for v in _scope(db, prod):
            if v.id in analysed:
                continue
            chars = sum(len(p.text or "") for p in v.pages)
            c = estimate_cost(model, estimate_tokens("x" * (chars + feats * 80 + 3500)), 5000)
            cost += c
            doc = db.get(Document, v.document_id)
            items.append({"version_id": v.id, "product_id": prod.id, "provider": prod.provider.name,
                          "product": prod.name, "title": doc.title, "pages": v.page_count, "cost_eur": round(c, 3)})
    budget = float(get_setting(db, "ai_monthly_budget_eur", 25.0) or 0)
    preview = build_preview(db, "extractie", "", "", {"items": {"documenten": len(items)},
                            "aanbieders": sorted({i["provider"] for i in items})}, 0)
    preview.update(estimated_cost_eur=round(cost, 2), estimated_input_tokens=None, estimated_output_tokens=None,
                   text_excerpt="", characters=None,
                   note=f"{len(items)} korte documenten (verzekeringskaarten en productpagina's) worden één voor één door AI "
                        f"gelezen. Lange polisvoorwaarden niet; die blijven doorzoekbaar.")
    return {"items": items, "estimated_cost_eur": round(cost, 2), "monthly_budget_eur": budget, "preview": preview}


def analyze_all(db: Session, progress, version_ids: list[int] | None = None) -> dict:
    from .ai_tasks import extract_document
    plan = analysis_plan(db)["items"]
    if version_ids is not None:
        plan = [p for p in plan if p["version_id"] in set(version_ids)]
    out = []
    for n, it in enumerate(plan):
        progress(f"{it['provider']}: {it['title'][:70]}", n, len(plan))
        try:
            r = extract_document(db, it["version_id"], it["product_id"], False)
            out.append({**it, "ok": True, "created": r["created"], "cost_eur": r["cost_eur"]})
        except Exception as exc:  # noqa: BLE001
            db.rollback()
            out.append({**it, "ok": False, "error": str(exc)[:200]})
            if "budget" in str(exc).lower():
                break  # maandbudget op: niet verder proberen
        gc.collect()
    progress("Klaar", len(plan), len(plan))
    return {"done": out, "ok": sum(1 for o in out if o["ok"]), "failed": sum(1 for o in out if not o["ok"]),
            "cost_eur": round(sum(o.get("cost_eur") or 0 for o in out), 2)}


STARTPACK_VERSION = 1


def maybe_auto_start() -> int | None:
    """Na een update eenmalig: back-up, alles wissen en het startpakket ophalen (zonder AI)."""
    from ..db import SessionLocal
    from ..models import Setting
    from .jobs import start_job
    db = SessionLocal()
    try:
        st = db.get(Setting, "startpack_version")
        if st and (st.value or 0) >= STARTPACK_VERSION:
            return None
        if st is None:
            st = Setting(key="startpack_version", value=STARTPACK_VERSION)
            db.add(st)
        else:
            st.value = STARTPACK_VERSION
        db.commit()  # vóór de taak, zodat een herstart hem niet nogmaals uitvoert
    finally:
        db.close()
    return start_job("startpakket", fetch_all, True)
