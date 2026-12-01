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
    {"name": "ANWB", "website": "https://www.anwb.nl", "provider_type": "distributeur",
     "description": "ANWB Oldtimerverzekering voor auto en motor (FEHAC-erkend), uitgevoerd door Unigarant."},
    {"name": "Unigarant", "website": "https://www.unigarant.nl", "provider_type": "verzekeraar",
     "description": "Verzekeraar (ANWB-groep) met oldtimerverzekering voor auto en motor."},
    {"name": "Nationale-Nederlanden", "website": "https://www.nn.nl", "provider_type": "verzekeraar",
     "start_pages": ["https://www.nn.nl/Particulier/Verzekeren/Oldtimerverzekering.htm"],
     "description": "Oldtimerverzekering voor auto's van minimaal 26 jaar oud."},
    {"name": "Interpolis", "website": "https://www.rabobank.nl", "provider_type": "verzekeraar",
     "start_pages": ["https://www.rabobank.nl/particulieren/verzekering/oldtimerverzekering"],
     "description": "Interpolis Oldtimerverzekering, alleen af te sluiten via de Rabobank."},
    {"name": "De Goudse", "website": "https://www.goudse.nl", "provider_type": "verzekeraar",
     "description": "Klassieke autoverzekering als onderdeel van het Privé Pakket."},
    {"name": "De Zeeuwse", "website": "https://www.dezeeuwse.nl", "provider_type": "verzekeraar",
     "description": "Klassieke autoverzekering als onderdeel van het Privé Pakket."},
    {"name": "ZLM", "website": "https://www.zlm.nl", "provider_type": "verzekeraar",
     "description": "Onderlinge verzekeraar met oldtimerverzekering (WA en allrisk)."},
    {"name": "VvAA", "website": "https://www.vvaa.nl", "provider_type": "tussenpersoon",
     "description": "Ledenorganisatie voor zorgprofessionals met een eigen oldtimerverzekering."},
    {"name": "Alpina", "website": "https://www.alpina.nl", "provider_type": "tussenpersoon",
     "description": "Specialist in oldtimer-, youngtimer-, motor- en bromfietsverzekeringen."},
    {"name": "Avéro Achmea", "website": "https://www.averoachmea.nl", "provider_type": "verzekeraar",
     "description": "Oldtimerverzekering die alleen via adviseurs wordt verkocht (Particulier Opzeker).",
     "documents": [
         ("https://averoachmea.nl/-/media/files/zakelijk/voorwaarden-poz/voorwaarden-2025/voorwaarden-oldtimer-wa----old-bv-52-251.pdf",
          "Voorwaarden Oldtimer WA OLD BV 52 251"),
         ("https://averoachmea.nl/-/media/files/zakelijk/voorwaarden-poz/voorwaarden-2025/voorwaarden-oldtimer-wa-beperkt-casco---old-bv-50-251.pdf",
          "Voorwaarden Oldtimer WA Beperkt Casco OLD BV 50 251"),
         ("https://www.averoachmea.nl/-/media/files/zakelijk/voorwaarden-poz/voorwaarden-2025/voorwaarden-oldtimer-wa-volledig-casco---old-bv-51-251.pdf",
          "Voorwaarden Oldtimer WA Volledig Casco OLD BV 51 251")]},
    {"name": "Porsche Verzekeringen", "website": "https://www.porsche.com/netherlands/nl", "provider_type": "distributeur",
     "segment": "sportauto",
     "start_pages": ["https://www.porsche.com/netherlands/nl/service/financielediensten/verzekering/youngtimer-classic/",
                     "https://www.porsche.com/netherlands/nl/service/financielediensten/verzekering/"],
     "description": "Verzekeringen van Porsche Nederland, ook voor youngtimers en klassiekers."},
    {"name": "Hagerty", "website": "https://www.hagerty.co.uk", "provider_type": "verzekeraar", "market": "VK",
     "start_pages": ["https://www.hagerty.co.uk/insurance/classic-car-insurance/", "https://www.hagerty.co.uk/insurance/documents/"],
     "description": "Klassiekerspecialist uit de VS; vergeleken wordt de Britse polis (hagerty.co.uk)."},
]
# Gezocht maar niet opgenomen, met reden (getoond in het startpakket)
NOT_INCLUDED = [
    ("Centraal Beheer en FBTO", "Hun websites weigeren geautomatiseerd ophalen; voeg documenten zo nodig handmatig toe."),
    ("Reaal", "Geen oldtimerverzekering (meer) op de eigen website gevonden."),
    ("Europeesche", "Is opgegaan in a.s.r."),
    ("Bovemij", "Oldtimerpolis alleen via BOVAG-bedrijven; geen eigen productpagina."),
    ("Allianz", "Alleen zakelijke verzekeringen op de Nederlandse website."),
    ("Polis Direct en Verzekeruzelf", "Websites niet bereikbaar."),
    ("Footman James (VK)", "Hun robots.txt staat geautomatiseerd ophalen niet toe; dat respecteren we."),
]
# Officiële logo-bestanden op de eigen website (gaan voor op de automatische keuze, als die verkeerd uitvalt)
LOGOS = {
    "ANWB": "https://www.anwb.nl/common/assets/anwb-icon-180.png",
    "Interpolis": "https://www.interpolis.nl/assets/images/logos/logo_ipo.svg",
    "De Zeeuwse": "https://www.dezeeuwse.nl/-/media/images/dezeeuwse/testimonials/zeeuwse-logo.png",
    "ZLM": "https://www.zlm.nl/themes/custom/zlm/favicon-apple-touch-icon-180x180.png",
    "Veenstra & de Jong": "https://www.veenstradejong.nl/wp-content/uploads/2021/10/cropped-favicon-270x270.png",
}


def logo_url(name: str) -> str | None:
    return LOGOS.get(name)


EXTRA_SITES = {"howden": [("https://www.youngtimer-verzekering.nl", "youngtimer"),
                          ("https://www.sportwagen-verzekering.nl", "sportauto")]}


def extra_sites(name: str) -> list[tuple[str, str]]:
    return EXTRA_SITES.get((name or "").lower(), [])


def crawl_options(name: str) -> dict:
    c = next((c for c in COMPETITORS if c["name"].lower() == (name or "").lower()), {})
    return {"start_pages": c.get("start_pages"), "direct_docs": c.get("documents"), "segment_hint": c.get("segment")}


FOREIGN_NOTE = ("Buitenlandse polis (Verenigd Koninkrijk); alleen zichtbaar voor de teamleider, ter vergelijking met "
                "Vetera. Niet af te sluiten voor Nederlandse kentekens.")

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
        p.market = c.get("market", "NL")
        if p.website != c["website"] and p.origin == "startlijst":
            p.website = c["website"]
        if p.status in ("te_beoordelen",) or (p.status == "afgewezen" and p.verification_note and "Verenigd Koninkrijk" in p.verification_note):
            p.status = "actief"
        if p.market != "NL":
            p.verification_note = FOREIGN_NOTE
        else:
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
    progress("Voorvergelijking toepassen…", total, total)
    from .prefill import apply_prefill
    try:
        result["prefill"] = apply_prefill(db)
    except Exception as exc:  # noqa: BLE001 - het ophalen zelf is dan wel gelukt
        db.rollback()
        result["prefill"] = {"error": str(exc)[:300]}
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


STARTPACK_VERSION = 5


def maybe_auto_start() -> int | None:
    """Na een update eenmalig het startpakket ophalen (zonder AI). Alleen de eerste keer wordt eerst alles gewist
    (na een back-up); bij een nieuwere startpakketversie worden alleen nieuwe aanbieders en documenten toegevoegd."""
    from ..db import SessionLocal
    from ..models import Setting
    from .jobs import start_job
    db = SessionLocal()
    try:
        st = db.get(Setting, "startpack_version")
        if st and (st.value or 0) >= STARTPACK_VERSION:
            return None
        reset = st is None  # alleen de allereerste keer alles wissen; latere versies vullen alleen aan
        if st is None:
            st = Setting(key="startpack_version", value=STARTPACK_VERSION)
            db.add(st)
        else:
            st.value = STARTPACK_VERSION
        db.commit()  # vóór de taak, zodat een herstart hem niet nogmaals uitvoert
    finally:
        db.close()
    if not reset:  # aanvullen na een update: eerst de huidige toestand veiligstellen
        from ..routers.system import make_backup
        try:
            make_backup("auto")
        except Exception:  # noqa: BLE001 - zonder back-up niet aanvullen
            import logging
            logging.getLogger("vetera.startpack").exception("Back-up vóór aanvullen mislukt; startpakket overgeslagen")
            return None
    return start_job("startpakket", fetch_all, reset)
