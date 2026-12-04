"""Opruimen van premies uit klantoffertes (geen offertegegevens in deze tool). Synthetische testdata."""
from datetime import date


def test_remove_client_offers_keeps_other_premiums(client, tmp_path):
    from app.db import SessionLocal
    from app.models import AuditLog, PremiumObservation, Provider
    from app.services.cleanup import CLIENT_OFFER_SOURCE, remove_client_offers
    db = SessionLocal()
    p = Provider(name="Testverzekeraar")
    db.add(p)
    db.flush()
    offer = PremiumObservation(provider_id=p.id, amount=300, annual_premium=300, observation_type="handmatige_offerte",
                               source_description=CLIENT_OFFER_SOURCE, reference_date=date.today())
    lab = PremiumObservation(provider_id=p.id, amount=310, annual_premium=310, observation_type="handmatige_offerte",
                             source_description="Premielab", reference_date=date.today())
    db.add_all([offer, lab])
    db.commit()
    offer_id = offer.id
    calls = []
    assert remove_client_offers(db, backup=lambda: calls.append(1)) == 1
    assert calls == [1]                                              # eerst een back-up
    left = db.query(PremiumObservation).all()
    assert [o.source_description for o in left] == ["Premielab"]     # Premielab blijft staan
    assert db.query(AuditLog).filter_by(entity="premium", entity_id=offer_id, action="klantofferte_verwijderd").count() == 1
    assert remove_client_offers(db, backup=lambda: calls.append(1)) == 0 and calls == [1]   # niets meer te doen: geen back-up
    db.close()


def test_backup_failure_deletes_nothing(client):
    from app.db import SessionLocal
    from app.models import PremiumObservation
    from app.services.cleanup import CLIENT_OFFER_SOURCE, remove_client_offers
    db = SessionLocal()
    db.add(PremiumObservation(amount=1, annual_premium=1, observation_type="handmatige_offerte", source_description=CLIENT_OFFER_SOURCE))
    db.commit()
    def boom():
        raise OSError("schijf vol")
    try:
        remove_client_offers(db, backup=boom)
    except OSError:
        pass
    db.rollback()
    assert db.query(PremiumObservation).count() == 1
    db.close()
