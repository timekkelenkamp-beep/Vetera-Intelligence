"""Weging, klanttypes en uitleg in klanttaal voor de vergelijking.

- Elk kenmerk heeft een gewicht (1 detail, 2 normaal, 3 belangrijk); de teamleider kan het aanpassen.
- Een klanttype overschrijft de gewichten voor wat voor die klant telt; 0 = telt voor dit klanttype niet mee
  (het verschil blijft zichtbaar, maar weegt niet in de score).
- IMPACT beschrijft per kenmerk wat het voor de klant betekent. Dit is algemene uitleg van het begrip, geen
  bewering over een bepaalde verzekeraar.
"""
from __future__ import annotations

HEAVY = ["acc_min_voertuigleeftijd", "acc_dagelijks_gebruik", "geb_km_beperking", "waa_taxatie", "waa_totaal_verlies",
         "dek_diefstal", "dek_volledig_casco", "dek_eigen_gebrek", "dek_pechhulp", "er_standaard"]
LIGHT = ["geb_zakelijk", "waa_dagwaarde", "dek_rechtsbijstand", "dek_ongevallen_inzittenden", "dek_schade_inzittenden",
         "acc_min_leeftijd_bestuurder", "dek_wa"]


def default_weight(key: str) -> int:
    return 3 if key in HEAVY else 1 if key in LIGHT else 2


WEIGHT_LABELS = {0: "telt niet mee", 1: "detail", 2: "normaal", 3: "belangrijk"}

PERSONAS: dict[str, dict] = {
    "toer": {"label": "Toerrijder", "hint": "Mooi weer, toertochten, soms naar het buitenland",
             "weights": {"geb_evenementen": 3, "dek_pechhulp": 3, "geb_buitenland": 3, "dek_eigen_gebrek": 3,
                         "geb_km_beperking": 2, "geb_circuit": 0, "acc_dagelijks_gebruik": 0, "geb_zakelijk": 0,
                         "col_meerdere_voertuigen": 0}},
    "rally": {"label": "Rally- en circuitrijder", "hint": "Regelmatigheidsritten, clubdagen, soms op het circuit",
              "weights": {"geb_circuit": 3, "geb_evenementen": 3, "dek_transport": 3, "dek_eigen_gebrek": 3,
                          "dek_volledig_casco": 3, "acc_dagelijks_gebruik": 0, "geb_km_beperking": 1,
                          "col_meerdere_voertuigen": 0, "dek_pechhulp": 2}},
    "verzamelaar": {"label": "Verzamelaar", "hint": "Meerdere voertuigen, waarde en stalling belangrijk",
                    "weights": {"col_meerdere_voertuigen": 3, "acc_stalling": 3, "waa_taxatie": 3, "waa_indexatie": 3,
                                "waa_taxatie_geldigheid": 2, "dek_diefstal": 3, "acc_dagelijks_gebruik": 0,
                                "geb_circuit": 0, "geb_km_beperking": 1, "dek_pechhulp": 1}},
    "dagelijks": {"label": "Youngtimer, vaak rijden", "hint": "Jonger voertuig, veel kilometers, soms dagelijks",
                  "weights": {"acc_dagelijks_gebruik": 3, "geb_km_beperking": 3, "acc_min_voertuigleeftijd": 3,
                              "er_standaard": 3, "dek_ruitbreuk": 2, "dek_pechhulp": 3, "geb_circuit": 0,
                              "geb_evenementen": 0, "col_meerdere_voertuigen": 0, "waa_indexatie": 0}},
    "waarde": {"label": "Hoge waarde", "hint": "Gerestaureerd of zeldzaam; vervangen is lastig",
               "weights": {"waa_taxatie": 3, "waa_totaal_verlies": 3, "waa_indexatie": 3, "dek_diefstal": 3,
                           "acc_stalling": 2, "dek_transport": 2, "acc_dagelijks_gebruik": 0, "geb_circuit": 1}},
}

IMPACT: dict[str, str] = {
    "acc_min_voertuigleeftijd": "Bepaalt vanaf welke leeftijd het voertuig als klassieker verzekerd kan worden.",
    "acc_min_leeftijd_bestuurder": "Jongere bestuurders kunnen soms niet, of alleen met extra eigen risico, mee.",
    "acc_dagelijks_gebruik": "Rijdt de klant er (bijna) dagelijks mee, dan kan dat bij een strengere regeling de dekking kosten.",
    "acc_stalling": "Eisen aan waar het voertuig staat (garage, beveiliging). Niet voldoen kan bij diefstal de uitkering kosten.",
    "geb_zakelijk": "Of het voertuig ook voor werk of verhuur gebruikt mag worden.",
    "geb_km_beperking": "Hoeveel de klant per jaar mag rijden. Meer rijden dan afgesproken kan bij schade problemen geven.",
    "geb_buitenland": "In welke landen de klant verzekerd is, bijvoorbeeld op vakantie of bij een rit naar een buitenlands evenement.",
    "geb_evenementen": "Of toertochten, regelmatigheidsritten en clubdagen meeverzekerd zijn.",
    "geb_circuit": "Of rijden op een circuit (clubdag, demonstratie) verzekerd is. Vaak uitgesloten.",
    "waa_taxatie": "Bij total loss of diefstal krijgt de klant de getaxeerde waarde, niet een lagere dagwaarde.",
    "waa_dagwaarde": "Uitkering op basis van de marktwaarde op het moment van schade; meestal lager dan een taxatie.",
    "waa_taxatie_geldigheid": "Hoe lang een taxatie geldig blijft voordat de klant opnieuw moet laten taxeren.",
    "waa_indexatie": "Of de verzekerde waarde mee kan stijgen als het voertuig meer waard wordt.",
    "waa_totaal_verlies": "Wat de klant krijgt bij total loss en of hij het wrak mag houden (handig voor restauratie).",
    "dek_wa": "Het maximum dat de verzekeraar betaalt voor schade aan anderen.",
    "dek_volledig_casco": "Of schade aan het eigen voertuig ook vergoed wordt als de klant de aanrijding zelf veroorzaakte.",
    "dek_brand": "Schade door brand, ontploffing of kortsluiting aan het eigen voertuig.",
    "dek_diefstal": "Vergoeding als het voertuig (of een deel ervan) wordt gestolen.",
    "dek_ruitbreuk": "Vergoeding voor kapotte ruiten; soms alleen via een aangesloten hersteller.",
    "dek_storm": "Schade door storm, hagel of andere natuurgeweld.",
    "dek_vandalisme": "Schade die iemand anders moedwillig aan het voertuig toebrengt.",
    "dek_eigen_gebrek": "Gaat er iets kapot door slijtage of een gebrek en raakt daardoor iets anders beschadigd: wordt dat vergoed?",
    "dek_transport": "Schade terwijl het voertuig op een aanhanger of door een vervoerder wordt vervoerd.",
    "dek_pechhulp": "Hulp bij pech langs de weg, in Nederland en/of het buitenland.",
    "dek_rechtsbijstand": "Hulp bij een juridisch conflict over het voertuig of een ongeval.",
    "dek_ongevallen_inzittenden": "Een vast bedrag bij overlijden of blijvend letsel van inzittenden.",
    "dek_schade_inzittenden": "Vergoeding van de werkelijke schade van inzittenden, ook als de bestuurder schuld heeft.",
    "er_standaard": "Het deel van de schade dat de klant zelf betaalt.",
    "col_meerdere_voertuigen": "Of meerdere klassiekers op één polis kunnen; vaak met korting en minder papierwerk.",
}


def weights_for(base: dict[str, int], persona: str | None) -> dict[str, int]:
    if persona and persona in PERSONAS:
        return {**base, **PERSONAS[persona]["weights"]}
    return base
