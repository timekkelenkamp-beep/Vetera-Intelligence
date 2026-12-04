"""Eenmalige opruimacties bij het starten. Afspraak: in deze tool staan geen klant- of offertegegevens.

Vroeger konden adviseurs een premie uit een klantofferte vastleggen (`roles.offer`, verwijderd in migratie 0015).
Die rijen herkennen we aan hun vaste bronomschrijving; premies uit het Premielab of een Excel-import blijven staan.
Vóór het verwijderen wordt altijd een back-up gemaakt en elke verwijderde rij wordt gelogd.
"""
import logging

from sqlalchemy import select
from sqlalchemy.orm import Session

from ..models import PremiumObservation
from .common import audit

log = logging.getLogger("vetera")
CLIENT_OFFER_SOURCE = "Offerte die een klant in een gesprek noemde (vastgelegd door adviseur, zonder klantgegevens)."


def client_offers(db: Session) -> list[PremiumObservation]:
    return list(db.scalars(select(PremiumObservation).where(PremiumObservation.observation_type == "handmatige_offerte",
                                                            PremiumObservation.source_description == CLIENT_OFFER_SOURCE)))


def remove_client_offers(db: Session, backup=None) -> int:
    """Verwijdert premies uit klantoffertes die adviseurs vroeger vastlegden. Geeft het aantal terug."""
    rows = client_offers(db)
    if not rows:
        return 0
    if backup:
        backup()                                   # eerst een back-up; mislukt die, dan wordt er niets verwijderd
    for o in rows:
        audit(db, "premium", o.id, "klantofferte_verwijderd",
              {"aanbieder_id": o.provider_id, "jaarpremie": o.annual_premium, "reden": "geen offertegegevens in deze tool"},
              actor="systeem")
        db.delete(o)
    db.commit()
    log.info("%d premie(s) uit klantoffertes verwijderd (back-up vooraf gemaakt).", len(rows))
    return len(rows)


def run_startup_cleanup() -> None:
    from ..db import SessionLocal
    from ..routers.system import make_backup
    db = SessionLocal()
    try:
        remove_client_offers(db, backup=lambda: make_backup("voor_opruimen"))
    except Exception:                              # opruimen mag het starten nooit blokkeren
        db.rollback()
        log.exception("Opruimen van klantoffertes mislukt; er is niets verwijderd.")
    finally:
        db.close()
