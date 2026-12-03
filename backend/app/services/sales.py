"""Gesprekscoach: ontdekvragen, bezwarenbank, prijsbezwaar, schadeverhalen, spiekbrief, afsluiten, leren van wat
werkt en oefenen.

Vangrails (gelden overal in dit bestand):
- Elke bewering over een verzekeraar komt uit een vastgelegde bevinding, met bron als die er is. Is de bron nog niet
  gecontroleerd, dan krijgt de adviseur de aanwijzing om voorzichtig te formuleren ('volgens onze gegevens').
- Onbekend = 'dat zoek ik voor u uit', nooit 'dat is niet verzekerd'.
- Een concurrent die aantoonbaar ruimer is, wordt eerlijk genoemd; daarna: speelt het voor deze klant?
- Feitelijke toon; de polisvoorwaarden zijn leidend.
- Vragen en schadeverhalen zijn algemeen (over de situatie van de klant) en bevatten geen beweringen over verzekeraars;
  de uitkomst per verzekeraar komt altijd uit de vastgelegde bevindingen.
"""
from __future__ import annotations

import random
import re
from datetime import datetime, timedelta

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from ..models import Feature, Mention, ObjectionScript, Provider
from .analysis import current_findings
from .common import KNOWN_STATUSES, audit, normalize_text
from .insights import _vetera_product, price_vs_vetera
from .roles import NUMERIC, REASONS, _main_product, _numbers, _src, _val, compare_pair
from .weighing import IMPACT, PERSONAS

POLICY_NOTE = "De polisvoorwaarden zijn leidend."
CAREFUL = "Bron nog niet door een mens gecontroleerd: zeg ‘volgens onze gegevens’ en check bij twijfel de polisvoorwaarden."

# ---------------------------------------------------------------- 2. ontdekvragen
# Elke optie: relevant (raakt dit kenmerk de klant?), en eventueel een klanttype of km die de coach overneemt.
DISCOVERY: list[dict] = [
    {"key": "km", "features": ["geb_km_beperking"],
     "q": "Hoeveel kilometer rijdt u ongeveer per jaar, toertochten meegerekend?",
     "options": [{"value": "weinig", "label": "Minder dan 3.000", "relevant": False, "km": 3000},
                 {"value": "midden", "label": "3.000 – 7.500", "relevant": True, "km": 7500},
                 {"value": "veel", "label": "Meer dan 7.500", "relevant": True, "km": 12000, "persona": "dagelijks"}]},
    {"key": "dagelijks", "features": ["acc_dagelijks_gebruik"],
     "q": "Gebruikt u het voertuig ook voor woon-werk of voor dagelijkse ritjes?",
     "options": [{"value": "ja", "label": "Ja, regelmatig", "relevant": True, "persona": "dagelijks"},
                 {"value": "nee", "label": "Nee, alleen voor de hobby", "relevant": False}]},
    {"key": "circuit", "features": ["geb_circuit"],
     "q": "Gaat u weleens naar een clubdag, demonstratie of training op een circuit?",
     "options": [{"value": "ja", "label": "Ja", "relevant": True, "persona": "rally"},
                 {"value": "misschien", "label": "Misschien in de toekomst", "relevant": True},
                 {"value": "nee", "label": "Nee", "relevant": False}]},
    {"key": "evenementen", "features": ["geb_evenementen"],
     "q": "Rijdt u mee met toertochten of regelmatigheidsritten van een club?",
     "options": [{"value": "ja", "label": "Ja, regelmatig", "relevant": True, "persona": "toer"},
                 {"value": "soms", "label": "Af en toe", "relevant": True},
                 {"value": "nee", "label": "Nee", "relevant": False}]},
    {"key": "buitenland", "features": ["geb_buitenland"],
     "q": "Neemt u het voertuig mee naar het buitenland, bijvoorbeeld voor een rit of een treffen?",
     "options": [{"value": "ja", "label": "Ja", "relevant": True, "persona": "toer"},
                 {"value": "nee", "label": "Nee", "relevant": False}]},
    {"key": "stalling", "features": ["acc_stalling", "dek_diefstal"],
     "q": "Waar staat het voertuig als u er niet mee rijdt: in een afgesloten garage, onder een carport of buiten?",
     "options": [{"value": "garage", "label": "Afgesloten garage", "relevant": True},
                 {"value": "carport", "label": "Carport of schuur", "relevant": True},
                 {"value": "buiten", "label": "Buiten", "relevant": True}]},
    {"key": "waarde", "features": ["waa_taxatie", "waa_indexatie", "waa_totaal_verlies"],
     "q": "Is het voertuig gerestaureerd of zeldzaam, en weet u wat het nu waard is?",
     "options": [{"value": "hoog", "label": "Ja, het is veel waard", "relevant": True, "persona": "waarde"},
                 {"value": "getaxeerd", "label": "Er is een taxatie", "relevant": True},
                 {"value": "weetniet", "label": "Weet ik niet precies", "relevant": True}]},
    {"key": "meerdere", "features": ["col_meerdere_voertuigen"],
     "q": "Heeft u meer dan één klassieker, of plannen daarvoor?",
     "options": [{"value": "ja", "label": "Ja", "relevant": True, "persona": "verzamelaar"},
                 {"value": "nee", "label": "Nee", "relevant": False}]},
    {"key": "pech", "features": ["dek_pechhulp"],
     "q": "Wat doet u nu als u onderweg met pech komt te staan?",
     "options": [{"value": "geen", "label": "Geen idee / niets geregeld", "relevant": True},
                 {"value": "lid", "label": "Ik heb al pechhulp (bijv. lidmaatschap)", "relevant": False},
                 {"value": "zelf", "label": "Ik los het zelf op", "relevant": False}]},
    {"key": "gebrek", "features": ["dek_eigen_gebrek"],
     "q": "Is er weleens iets mechanisch kapotgegaan, bijvoorbeeld aan de motor of de versnellingsbak?",
     "options": [{"value": "ja", "label": "Ja", "relevant": True},
                 {"value": "nee", "label": "Nee, nooit", "relevant": True}]},
    {"key": "transport", "features": ["dek_transport"],
     "q": "Vervoert u het voertuig weleens op een aanhanger of laat u het vervoeren?",
     "options": [{"value": "ja", "label": "Ja", "relevant": True},
                 {"value": "nee", "label": "Nee", "relevant": False}]},
    {"key": "schuld", "features": ["dek_volledig_casco"],
     "q": "Als u zelf een aanrijding veroorzaakt: wilt u dat de schade aan uw eigen voertuig vergoed wordt?",
     "options": [{"value": "ja", "label": "Ja, graag", "relevant": True},
                 {"value": "nee", "label": "Niet nodig", "relevant": False}]},
    {"key": "bestuurders", "features": ["acc_min_leeftijd_bestuurder"],
     "q": "Rijden er ook jongere bestuurders mee, bijvoorbeeld uw kinderen?",
     "options": [{"value": "ja", "label": "Ja", "relevant": True},
                 {"value": "nee", "label": "Nee", "relevant": False}]},
    {"key": "eigen_risico", "features": ["er_standaard"],
     "q": "Hoeveel eigen risico vindt u acceptabel bij een schade?",
     "options": [{"value": "laag", "label": "Zo laag mogelijk", "relevant": True},
                 {"value": "maakt_niet_uit", "label": "Maakt niet zoveel uit", "relevant": False}]},
]
DISCOVERY_BY_FEATURE = {k: q for q in DISCOVERY for k in q["features"]}

# ---------------------------------------------------------------- vraagtechniek (SPIN + LSD)
# Per ontdekvraag: een open situatievraag, een doorvraag, een implicatievraag (wat betekent het als het misgaat?) en
# een nutvraag (hoe belangrijk is een oplossing?). Allemaal over de situatie van de klant; geen beweringen over
# verzekeraars. 'summary' per antwoord vult de samenvatting ('Als ik het goed begrijp: …').
BLOCKS = {"gebruik": "Gebruik", "voertuig": "Het voertuig", "zekerheid": "Zekerheid bij schade"}
SPIN: dict[str, dict] = {
    "km": {"block": "gebruik", "open": "Vertelt u eens: hoe ziet een rijseizoen er bij u uit?",
           "probe": "Zijn er ritten bij die langer zijn dan normaal, bijvoorbeeld een vakantie of een meerdaagse tocht?",
           "implication": "Wat zou het voor u betekenen als u halverwege het seizoen tegen een kilometergrens aanloopt?",
           "payoff": "Hoe prettig is het als u daar onderweg niet over hoeft na te denken?",
           "summary": {"weinig": "u rijdt minder dan 3.000 km per jaar", "midden": "u rijdt tussen 3.000 en 7.500 km per jaar",
                       "veel": "u rijdt meer dan 7.500 km per jaar"}},
    "dagelijks": {"block": "gebruik", "open": "Bij welke gelegenheden pakt u het voertuig?",
                  "probe": "Hoe vaak gebeurt dat ongeveer per maand?",
                  "implication": "Wat als er iets gebeurt tijdens een gewone rit naar het werk, en dat gebruik blijkt niet te passen bij de polis?",
                  "payoff": "Hoe belangrijk is het dat de verzekering past bij hoe u het voertuig echt gebruikt?",
                  "summary": {"ja": "u gebruikt het voertuig ook voor dagelijkse ritten", "nee": "u rijdt alleen voor de hobby"}},
    "circuit": {"block": "gebruik", "open": "Welke evenementen staan er dit jaar op uw lijstje?",
                "probe": "Zit daar ook een clubdag of training op een circuit bij?",
                "implication": "Stel dat er op zo'n dag iets misgaat: wat zou dat voor u betekenen?",
                "payoff": "Wat zou het u waard zijn om vooraf te weten hoe dat geregeld is?",
                "summary": {"ja": "u gaat weleens naar een circuitdag", "misschien": "u overweegt een circuitdag",
                            "nee": "circuitdagen spelen niet"}},
    "evenementen": {"block": "gebruik", "open": "Hoe beleeft u de hobby: vooral alleen, of samen met een club?",
                    "probe": "Wat voor ritten zijn dat: toertochten, regelmatigheidsritten?",
                    "implication": "Wat zou het betekenen als zo'n rit net buiten de dekking blijkt te vallen?",
                    "payoff": "Hoe belangrijk is het dat u zonder zorgen mee kunt doen?",
                    "summary": {"ja": "u rijdt regelmatig mee met clubritten", "soms": "u rijdt af en toe mee met clubritten",
                                "nee": "clubritten spelen niet"}},
    "buitenland": {"block": "gebruik", "open": "Waar rijdt u het liefst, en komt u daarbij ook over de grens?",
                   "probe": "Om welke landen gaat het meestal?",
                   "implication": "Wat als u ver van huis met pech of schade staat: hoe zou u dat nu oplossen?",
                   "payoff": "Hoeveel rust geeft het als dat ook in het buitenland goed geregeld is?",
                   "summary": {"ja": "u neemt het voertuig mee naar het buitenland", "nee": "u blijft in Nederland"}},
    "stalling": {"block": "voertuig", "open": "Hoe is het voertuig gestald als u er niet mee rijdt?",
                 "probe": "Is die ruimte afgesloten, en hoe is het beveiligd?",
                 "implication": "Wat zou het voor u betekenen als het voertuig gestolen wordt of beschadigd raakt in de stalling?",
                 "payoff": "Hoe belangrijk is het dat diefstal en stalling goed geregeld zijn?",
                 "summary": {"garage": "het staat in een afgesloten garage", "carport": "het staat onder een carport of in een schuur",
                             "buiten": "het staat buiten"}},
    "waarde": {"block": "voertuig", "open": "Wat is het verhaal achter dit voertuig?",
               "probe": "Is er recent aan gewerkt of is het gerestaureerd? Hoe is de waarde vastgesteld?",
               "implication": "Als het total loss raakt: wat zou u terug willen krijgen, en wat als dat minder blijkt te zijn?",
               "payoff": "Hoe belangrijk is het dat de afgesproken waarde ook echt wordt uitgekeerd?",
               "summary": {"hoog": "het voertuig is veel waard", "getaxeerd": "er is een taxatie",
                           "weetniet": "de waarde is nog niet precies bekend"}},
    "meerdere": {"block": "voertuig", "open": "Hoe ziet uw verzameling eruit, of wat staat er op uw wensenlijst?",
                 "probe": "Rijdt u ze allemaal, of staan sommige vooral stil?",
                 "implication": "Hoeveel tijd en geld kost het nu om alles los te regelen?",
                 "payoff": "Wat zou het u opleveren als alles overzichtelijk op één plek geregeld is?",
                 "summary": {"ja": "u heeft (of plant) meer dan één klassieker", "nee": "het gaat om één voertuig"}},
    "pech": {"block": "zekerheid", "open": "Vertelt u eens over de laatste keer dat het voertuig niet wilde?",
             "probe": "Hoe heeft u dat toen opgelost, en hoe lang duurde het?",
             "implication": "Wat als dat gebeurt op een zondag, ver van huis, met een voertuig dat niet zomaar op elke wagen kan?",
             "payoff": "Hoe belangrijk is het dat er dan meteen iemand komt die weet hoe hij een klassieker vervoert?",
             "summary": {"geen": "pechhulp is nog niet geregeld", "lid": "u heeft al pechhulp", "zelf": "u lost pech zelf op"}},
    "gebrek": {"block": "zekerheid", "open": "Hoe gaat het technisch met het voertuig?",
               "probe": "Wat is er de afgelopen jaren aan vervangen of gerepareerd?",
               "implication": "Wat zou een motorschade of kapotte versnellingsbak u kosten, en wat doet dat met de rest van het seizoen?",
               "payoff": "Hoeveel waarde hecht u eraan dat gevolgschade door zo'n gebrek goed geregeld is?",
               "summary": {"ja": "er is eerder iets mechanisch kapotgegaan", "nee": "er is nog niets mechanisch kapotgegaan"}},
    "transport": {"block": "zekerheid", "open": "Hoe komt het voertuig op een evenement of bij de garage?",
                  "probe": "Gebruikt u dan een eigen aanhanger of een transportbedrijf?",
                  "implication": "Wat als het tijdens het laden of onderweg op de aanhanger beschadigd raakt?",
                  "payoff": "Hoe belangrijk is het dat het voertuig ook tijdens vervoer verzekerd is?",
                  "summary": {"ja": "het voertuig wordt weleens vervoerd", "nee": "het voertuig wordt niet vervoerd"}},
    "schuld": {"block": "zekerheid", "open": "Wat verwacht u van de verzekering als u zelf een fout maakt?",
               "probe": "Heeft u dat weleens meegemaakt, bij dit of een ander voertuig?",
               "implication": "Wat zou het voor u betekenen als u de schade aan uw eigen voertuig zelf moet betalen?",
               "payoff": "Hoe belangrijk is het dat ook eigen schuld is meeverzekerd?",
               "summary": {"ja": "u wilt dat schade bij eigen schuld vergoed wordt", "nee": "eigen schade bij eigen schuld hoeft niet"}},
    "bestuurders": {"block": "gebruik", "open": "Wie rijden er verder in het voertuig?",
                    "probe": "Hoe oud zijn zij ongeveer, en hoe vaak rijden ze?",
                    "implication": "Wat als er iets gebeurt terwijl een van hen rijdt en die situatie niet goed geregeld blijkt?",
                    "payoff": "Hoeveel rust geeft het als u het voertuig zonder twijfel kunt uitlenen?",
                    "summary": {"ja": "er rijden ook jongere bestuurders", "nee": "er rijden geen jongere bestuurders"}},
    "eigen_risico": {"block": "zekerheid", "open": "Hoe kijkt u aan tegen het eigen risico bij een schade?",
                     "probe": "Welk bedrag zou u bij een schade zonder problemen zelf betalen?",
                     "implication": "Wat als een kleinere schade daardoor helemaal voor eigen rekening komt?",
                     "payoff": "Hoe belangrijk is een laag eigen risico vergeleken met de premie per maand?",
                     "summary": {"laag": "u wilt een zo laag mogelijk eigen risico", "maakt_niet_uit": "het eigen risico weegt niet zwaar"}},
}
TECHNIQUE = {
    "title": "Vraagtechniek",
    "rules": [
        {"rule": "Open vóór gesloten", "how": "Begin met ‘Vertelt u eens…’ of ‘Hoe…’. Pas daarna de keuzevragen om te bevestigen."},
        {"rule": "LSD: Luisteren, Samenvatten, Doorvragen", "how": "Luister zonder te onderbreken, vat in eigen woorden samen en vraag door op wat de klant zelf zegt."},
        {"rule": "De klant praat het meest", "how": "Richtlijn: de klant ongeveer 70%, u 30%. Vertel pas over Vetera als u weet wat er speelt."},
        {"rule": "Eén vraag tegelijk", "how": "Stel één vraag en wacht. Laat een stilte even vallen: daar komt vaak het echte antwoord."},
        {"rule": "Geen sturende vragen", "how": "Niet ‘U wilt toch ook…?’, wel ‘Hoe belangrijk is … voor u?’."},
        {"rule": "Implicatie en nut", "how": "Vraag bij een kans wat het zou betekenen als het misgaat, en hoe belangrijk een oplossing is. Dan benoemt de klant zelf de waarde."},
        {"rule": "Samenvatten en bevestigen", "how": "Sluit de ontdekfase af met ‘Als ik het goed begrijp: … Klopt dat?’ Pas dan vergelijken."},
    ],
    "phases": [
        {"key": "situatie", "label": "Situatie", "how": "Hoe gebruikt de klant het voertuig?"},
        {"key": "doorvragen", "label": "Doorvragen", "how": "Concreet maken: hoe vaak, waar, hoeveel?"},
        {"key": "implicatie", "label": "Implicatie", "how": "Wat betekent het als het misgaat?"},
        {"key": "nut", "label": "Nut", "how": "Hoe belangrijk is een goede oplossing?"},
    ],
}


def summarize(answers: dict[str, str], priorities: str | None = None) -> dict:
    """'Als ik het goed begrijp: …' uit alle lagen van het situatieprofiel en de top 3 van de klant (alleen situatie,
    geen beweringen over verzekeraars)."""
    from .conversation import EXTRA_QUESTIONS
    extra = {q["key"]: {o["value"]: o.get("summary") for o in q["options"]} for q in EXTRA_QUESTIONS}
    parts = []
    for k, v in answers.items():
        t = SPIN[k]["summary"].get(v) if k in SPIN else (extra.get(k) or {}).get(v)
        if t:
            parts.append(t)
    ps, _ = _priority_features(priorities)
    if ps:
        labels = [p["label"].lower() for p in ps]
        parts.append("voor u telt vooral " + (labels[0] if len(labels) == 1 else ", ".join(labels[:-1]) + " en " + labels[-1]))
    if not parts:
        return {"text": "", "parts": []}
    body = parts[0] if len(parts) == 1 else ", ".join(parts[:-1]) + " en " + parts[-1]
    return {"text": f"Als ik het goed begrijp: {body}. Klopt dat?", "parts": parts}


def parse_answers(s: str | None) -> dict[str, str]:
    out = {}
    for part in (s or "").split(","):
        if ":" in part:
            k, v = part.split(":", 1)
            out[k.strip()] = v.strip()
    return out


# ---------------------------------------------------------------- 3. bezwarenbank (vaste bezwaren)
OBJECTIONS: dict[str, dict] = {
    "prijs": {"label": "Het is goedkoper", "says": "Bij {c} is het goedkoper.",
              "words": ["goedkoper", "duur", "prijs", "premie", "betaal", "kosten", "euro", "goedkoop"]},
    "dekking": {"label": "De dekking is beter", "says": "Bij {c} is de dekking beter.",
                "words": ["beter verzekerd", "betere dekking", "dekking is beter", "meer gedekt", "ruimer"]},
    "loyaliteit": {"label": "Ik zit er al jaren", "says": "Ik zit al jaren bij {c} en ben tevreden.",
                   "words": ["al jaren", "tevreden", "altijd al", "lang klant", "nooit problemen"]},
    "gedoe": {"label": "Overstappen is gedoe", "says": "Overstappen is me te veel gedoe.",
              "words": ["gedoe", "overstappen", "moeite", "opzeggen", "rompslomp", "papierwerk"]},
    "nadenken": {"label": "Ik denk erover na", "says": "Ik wil er nog even over nadenken.",
                 "words": ["nadenken", "overleggen", "partner", "vrouw", "man", "later", "even kijken", "bedenken"]},
    "club": {"label": "Mijn club adviseert…", "says": "Mijn club adviseert {c}.",
             "words": ["club", "vereniging", "merkclub", "lidmaatschap"]},
    "vertrouwen": {"label": "Vetera ken ik niet", "says": "Vetera ken ik niet; ik wil een bekende verzekeraar.",
                   "words": ["ken ik niet", "onbekend", "vertrouw", "bekende", "groot", "betrouwbaar"]},
}
REASON_TO_OBJECTION = {"prijs": "prijs", "dekking": "dekking", "voorwaarden": "dekking", "service": "vertrouwen",
                       "overig": "nadenken"}


# ---------------------------------------------------------------- gedeelde basis
def _context(db: Session, provider_id: int, vehicle: str | None, level: str | None, persona: str | None):
    prov = db.get(Provider, provider_id)
    if not prov or prov.is_reference:
        raise ValueError("Kies een concurrent.")
    other = _main_product(db, prov, vehicle, "oldtimer")
    ref = _vetera_product(db, vehicle or (other.vehicle_category if other and other.vehicle_category != "meerdere" else None))
    if not other or not ref:
        raise ValueError("Van deze aanbieder of van Vetera is nog geen product vastgelegd. Laad eerst het startpakket.")
    persona = persona if persona in PERSONAS else None
    return prov, ref, other, compare_pair(db, ref, other, level, persona)


def _verdicts(db: Session, ref, other, level: str | None, pair: dict) -> dict[str, dict]:
    """Per actief kenmerk: wie is ruimer (vetera/concurrent/anders/gelijk/onbekend), met waarden en bronnen."""
    feats = db.scalars(select(Feature).where(Feature.active.is_(True)).order_by(Feature.sort_order)).all()
    fm = current_findings(db, [ref.id, other.id], level)
    listed = {x["key"]: (kind, x) for kind, lst in (("vetera", pair["vetera_better"]), ("concurrent", pair["competitor_better"]),
                                                   ("anders", pair["different"])) for x in lst}
    out = {}
    for f in feats:
        r, o = fm.get((ref.id, f.id)), fm.get((other.id, f.id))
        rk, ok = bool(r and r.status in KNOWN_STATUSES), bool(o and o.status in KNOWN_STATUSES)
        if f.key in listed:
            kind, x = listed[f.key]
            item = {**x, "verdict": kind}
        else:
            mismatch = rk and ok and level is None and r.coverage_level and o.coverage_level and r.coverage_level != o.coverage_level
            item = {"feature": f.label, "key": f.key, "weight": f.weight or 2, "impact": IMPACT.get(f.key),
                    "vetera": _val(r, f) if rk else "onbekend", "other": _val(o, f) if ok else "onbekend",
                    "vetera_source": _src(r) if rk else None, "other_source": _src(o) if ok else None,
                    "verdict": "gelijk" if rk and ok and not mismatch else "onbekend"}
        rule = NUMERIC.get(f.key)
        if rule:
            pick = {"max": max, "min": min, "first": lambda xs: xs[0]}[rule[0]]
            item["vetera_number"] = pick(_numbers(r)) if rk and _numbers(r) else None
            item["other_number"] = pick(_numbers(o)) if ok and _numbers(o) else None
        item["careful"] = _careful(item.get("other_source")) if item["verdict"] in ("vetera", "concurrent", "anders") else False
        out[f.key] = item
    return out


MARKET_NAME = "andere verzekeraars"
MARKET_NOTE = ("Vergeleken met wat de meeste Nederlandse aanbieders doen (alleen kenmerken die bij minstens 3 aanbieders "
               "bekend zijn). Zeg ‘bij de meeste verzekeraars’, niet ‘overal’.")


class Ctx:
    """Vergelijkingscontext: één concurrent, of — als de klant nog geen verzekeraar heeft — de markt."""
    def __init__(self, name, says_name, verd, honest, ref, other=None, prov=None, market=False):
        self.name, self.says_name, self.verd, self.honest = name, says_name, verd, honest
        self.ref, self.other, self.prov, self.market = ref, other, prov, market


def _market_verdicts(db: Session, ref, vehicle: str | None, persona: str | None) -> dict[str, dict]:
    from .market import market_standard
    feats = {f.key: f for f in db.scalars(select(Feature).where(Feature.active.is_(True)))}
    fm = current_findings(db, [ref.id])
    pw = PERSONAS[persona]["weights"] if persona in PERSONAS else {}
    out = {}
    for m in market_standard(db, vehicle or "auto"):
        f = feats.get(m["key"])
        if not f:
            continue
        r = fm.get((ref.id, f.id))
        rk = bool(r and r.status in KNOWN_STATUSES)
        verdict = {"boven": "vetera", "onder": "concurrent", "op": "gelijk"}.get(m["position"], "onbekend") if rk else "onbekend"
        word = "meestal" if (m.get("share") or 0) >= 50 else "het vaakst"  # bij minder dan de helft niet 'meestal' zeggen
        other = (f"{word} {m['standard']} ({m['share']}% van {m['known']} aanbieders)" if m.get("standard") else "onbekend")
        out[f.key] = {"feature": f.label, "key": f.key, "weight": pw.get(f.key, f.weight if f.weight is not None else 2),
                      "impact": IMPACT.get(f.key), "vetera": _val(r, f) if rk else "onbekend", "other": other,
                      "vetera_source": _src(r) if rk else None, "other_source": None, "verdict": verdict, "market": True,
                      "vetera_number": m.get("vetera_number"), "other_number": m.get("standard_number"), "careful": False}
    return out


def _ctx(db: Session, provider_id: int | None, vehicle: str | None, level: str | None, persona: str | None) -> Ctx:
    if provider_id:
        prov, ref, other, pair = _context(db, provider_id, vehicle, level, persona)
        verd = _verdicts(db, ref, other, level, pair)
        return Ctx(prov.name, prov.name, verd, pair["competitor_better"], ref, other, prov)
    ref = _vetera_product(db, vehicle)
    if not ref:
        raise ValueError("Er is nog geen Vetera-product vastgelegd. Laad eerst het startpakket.")
    verd = _market_verdicts(db, ref, vehicle, persona)
    honest = sorted([x for x in verd.values() if x["verdict"] == "concurrent" and x["weight"] > 0], key=lambda x: -x["weight"])
    return Ctx(MARKET_NAME, "een andere verzekeraar", verd, honest, ref, market=True)


def _careful(src: dict | None) -> bool:
    return not (src and (src.get("verified") or src.get("reviewed")))


def _keys(s: str | None) -> set[str]:
    return {k for k in (s or "").split(",") if k}


def _strengths(verd: dict, skip: set[str] = frozenset(), prefer: list[str] | tuple = (), n: int = 3) -> list[dict]:
    xs = [x for x in verd.values() if x["verdict"] == "vetera" and x["key"] not in skip and x.get("weight", 2) > 0]
    xs.sort(key=lambda x: (x["key"] not in prefer, -x.get("weight", 2)))
    return xs[:n]


def _fact(x: dict, cname: str) -> str:
    return f"{x['feature']}: bij Vetera {x['vetera']}, bij {cname} {x['other']}."


def _sources(x: dict) -> list[dict]:
    return [dict(s, side=side) for side, s in (("Vetera", x.get("vetera_source")), ("concurrent", x.get("other_source"))) if s]


# ---------------------------------------------------------------- 2. ontdekvragen
def discovery(db: Session, provider_id: int | None, vehicle: str | None = "auto", level: str | None = None,
              persona: str | None = None, situation: str | None = None, priorities: str | None = None) -> dict:
    """Intakevragen in lagen (voertuig, gebruik, stalling, ervaring, wensen, besluit). Kernvragen: eerst de focus van
    de gesprekssituatie, dan waar Vetera ruimer of juist minder ruim is, dan wat de klant het belangrijkst vindt."""
    from .conversation import EXTRA_QUESTIONS, LAYER_OF, LAYERS, SITUATIONS, prevent_list
    verd, cname, market = {}, None, not provider_id
    try:
        C = _ctx(db, provider_id, vehicle, level, persona)
        verd, cname, market = C.verd, C.name, C.market
    except ValueError:
        pass  # geen product van deze aanbieder: algemene vragen
    sit = SITUATIONS.get(situation or "")
    _, pfeat = _priority_features(priorities)
    out = []
    for q in DISCOVERY + EXTRA_QUESTIONS:
        if situation and situation in q.get("skip_situations", []):
            continue
        facts = [verd[k] for k in q["features"] if k in verd]
        kinds = {x["verdict"] for x in facts}
        tag = "kans" if "vetera" in kinds else "risico" if "concurrent" in kinds else "neutraal"
        who = cname or "de meeste verzekeraars"
        tip = {"kans": "Vetera is hier ruimer. Raakt dit de klant, dan heeft u een sterk argument.",
               "risico": f"Bij {who} is dit ruimer. Speelt het voor de klant geen rol, dan valt dit punt weg; speelt het "
                         "wel, noem het dan zelf eerlijk.",
               "neutraal": "Helpt om de situatie van de klant te leren kennen."}[tag]
        sp = SPIN.get(q["key"], {}) if q in DISCOVERY else q
        summ = sp.get("summary", {}) if q in DISCOVERY else {o["value"]: o.get("summary") for o in q["options"]}
        out.append({"key": q["key"], "q": q["q"], "features": q["features"], "tag": tag, "tip": tip,
                    "layer": q.get("layer") or LAYER_OF.get(q["key"], "gebruik"),
                    "options": [dict(o, summary=summ.get(o["value"])) for o in q["options"]],
                    "block": sp.get("block", "gebruik"), "open": sp.get("open"), "probe": sp.get("probe"),
                    "implication": sp.get("implication"), "payoff": sp.get("payoff"),
                    "focus": bool(sit and q["key"] in sit["focus"]),
                    "priority": bool(set(q["features"]) & set(pfeat)),
                    "weight": max((x.get("weight", 2) for x in facts), default=2),
                    "facts": [{"feature": x["feature"], "key": x["key"], "verdict": x["verdict"], "vetera": x["vetera"],
                               "other": x["other"], "careful": x["careful"]} for x in facts if x["verdict"] != "onbekend"]})
    order = {"kans": 0, "risico": 1, "neutraal": 2}
    out.sort(key=lambda q: (not q["focus"], not q["priority"], order[q["tag"]], -q["weight"]))
    focus = [q["key"] for q in out if q["focus"]]
    core = list(dict.fromkeys(focus[:4] + [q["key"] for q in out if q["priority"]][:2]
                              + [q["key"] for q in out if q["tag"] != "neutraal"]))[:6] or [q["key"] for q in out][:4]
    return {"competitor": cname, "market": market, "questions": out, "core": core, "blocks": BLOCKS, "layers": LAYERS,
            "technique": TECHNIQUE, "prevent": prevent_list(db, situation, provider_id),
            "note": "Vraag eerst, vertel daarna. De vragen gaan over de situatie van de klant, niet over verzekeraars."}


# ---------------------------------------------------------------- 3. bezwarenbank
def _scripts(db: Session, key: str, situation: str | None = None) -> list[dict]:
    """Goedgekeurde antwoorden; die voor deze gesprekssituatie eerst, die voor een andere situatie niet."""
    rows = db.scalars(select(ObjectionScript).where(ObjectionScript.objection_key == key, ObjectionScript.status == "goedgekeurd")
                      .order_by(ObjectionScript.created_at.desc())).all()
    rows = [r for r in rows if not r.situation or r.situation == situation]
    rows.sort(key=lambda r: r.situation != situation)
    return [{"id": s.id, "text": s.text, "author": s.author, "situation": s.situation} for s in rows[:3]]


def _step(step: str, text: str, note: str | None = None, sources: list | None = None) -> dict:
    return {"step": step, "text": text, "note": note, "sources": sources or []}


def objection(db: Session, key: str, provider_id: int | None, vehicle: str | None = "auto", level: str | None = None,
              persona: str | None = None, skip: str | None = None, situation: str | None = None) -> dict:
    """Antwoord op één bezwaar in vier stappen: erkennen, vragen, onderbouwen, voorstel."""
    C = _ctx(db, provider_id, vehicle, level, persona)
    verd, c = C.verd, C.name
    skipped = _keys(skip)
    if key.startswith("kenmerk:"):
        return _feature_objection(db, key, verd, c, skipped, situation)
    if key not in OBJECTIONS:
        raise ValueError("Onbekend bezwaar.")
    o = OBJECTIONS[key]
    prefer = ("geb_evenementen", "geb_circuit", "dek_transport") if key == "club" else ()
    st = _strengths(verd, skipped, prefer)
    proof = " ".join(_fact(x, c) for x in st) if st else None
    srcs = [s for x in st for s in _sources(x)]
    careful = any(x["careful"] for x in st)
    tools, steps = [], []
    if key == "prijs":
        price = price_vs_vetera(db, C.other.id) if C.other else {"avg_diff_pct": None}
        ptxt = ""
        if price["avg_diff_pct"] is not None:
            d = price["avg_diff_pct"]
            ptxt = (f" Uit {price['profiles']} vergeleken rekenprofiel(en) is {c} gemiddeld {abs(d):.0f}% "
                    f"{'goedkoper' if d < 0 else 'duurder'}.")
        steps = [_step("Erkennen", "Begrijpelijk, de premie telt natuurlijk mee."),
                 _step("Vragen", "Mag ik vragen wat er in die offerte zit? Bijvoorbeeld het eigen risico, of er op "
                                 "taxatiewaarde wordt uitgekeerd en hoeveel kilometer u mag rijden."),
                 _step("Onderbouwen", ("Voor dat verschil krijgt u bij Vetera: " + proof) if proof else
                       "Er is geen aantoonbaar inhoudelijk voordeel vastgelegd. Wees eerlijk en kijk samen wat de klant "
                       "belangrijk vindt.", (ptxt.strip() or None), srcs),
                 _step("Voorstel", "Zal ik het verschil per maand voor u uitrekenen, naast wat u ervoor krijgt?")]
        tools.append("prijs")
    elif key == "dekking":
        honest = [x for x in C.honest if x["key"] not in skipped][:2]
        steps = [_step("Erkennen", "Goed dat u daar kritisch naar kijkt."),
                 _step("Vragen", "Welk onderdeel bedoelt u precies?", "Kies hieronder het kenmerk: dan krijgt u het exacte antwoord."),
                 _step("Onderbouwen", proof or "Er is geen aantoonbaar voordeel van Vetera vastgelegd.",
                       ("Eerlijk is eerlijk: bij " + c + " ruimer: " + "; ".join(f"{x['feature'].lower()} ({x['other']})" for x in honest) + ".")
                       if honest else None, srcs),
                 _step("Voorstel", "Zal ik per onderdeel laten zien wat voor u telt?")]
    elif key == "loyaliteit":
        q = (f"Weet u hoe {st[0]['feature'].lower()} bij u geregeld is? Dat verschilt namelijk per verzekeraar." if st
             else "Wanneer heeft u uw voorwaarden voor het laatst naast die van een ander gelegd?")
        steps = [_step("Erkennen", "Fijn dat u tevreden bent; dat is precies waar het om gaat."),
                 _step("Vragen", q),
                 _step("Onderbouwen", proof or "Er is geen aantoonbaar voordeel vastgelegd; dring dan niet aan.", None, srcs),
                 _step("Voorstel", "Zal ik u een overzicht sturen, zodat u het bij de verlenging rustig kunt vergelijken?")]
    elif key == "gedoe":
        steps = [_step("Erkennen", "Dat snap ik; niemand zit te wachten op gedoe met een verzekering."),
                 _step("Vragen", "Waar ziet u het meest tegen op: het opzeggen, de taxatie of het invullen?"),
                 _step("Onderbouwen", "Ik loop de aanvraag graag samen met u door, dan weet u precies waar u aan toe bent."
                       + (f" En u krijgt er wel iets voor: {st[0]['feature'].lower()} is bij Vetera {st[0]['vetera']}." if st else ""),
                       "Beloof alleen hulp die Vetera echt biedt.", srcs[:2]),
                 _step("Voorstel", "Zullen we de aanvraag nu samen invullen?")]
    elif key == "nadenken":
        steps = [_step("Erkennen", "Natuurlijk, het is een belangrijke keuze."),
                 _step("Vragen", "Waar twijfelt u nog over: de prijs, de dekking of iets anders?",
                       "Het antwoord brengt u bij het echte bezwaar. Kies dat daarna hierboven."),
                 _step("Onderbouwen", (f"Om het makkelijk te maken: het belangrijkste verschil voor u is {st[0]['feature'].lower()}: "
                                       f"bij Vetera {st[0]['vetera']}, bij {c} {st[0]['other']}.") if st else
                       "Vat samen wat u gehoord heeft, zonder te pushen.", None, srcs[:2]),
                 _step("Voorstel", "Zal ik de vergelijking mailen en u later deze week even bellen?",
                       "Geen druk zetten (zoals ‘alleen vandaag’): dat past niet bij goed advies.")]
    elif key == "club":
        steps = [_step("Erkennen", "Clubs hebben vaak goede afspraken; fijn dat u daar lid van bent."),
                 _step("Vragen", "Weet u wat die afspraak inhoudt: korting op de premie of ruimere voorwaarden?"),
                 _step("Onderbouwen", proof or "Er is geen aantoonbaar voordeel vastgelegd.", None, srcs),
                 _step("Voorstel", "Zal ik de voorwaarden naast elkaar zetten? Dan kunt u het ook aan de club laten zien.")]
    elif key == "vertrouwen":
        steps = [_step("Erkennen", "Begrijpelijk; u wilt zeker weten dat het goed geregeld is."),
                 _step("Vragen", "Wat is voor u het belangrijkst: de juiste dekking, snelle schadeafhandeling of persoonlijk contact?"),
                 _step("Onderbouwen", "Alles wat ik noem staat in de polisvoorwaarden; die stuur ik mee, zodat u het zelf kunt nalezen."
                       + (" " + proof if proof else ""), "Noem alleen feiten over Vetera die u zeker weet.", srcs),
                 _step("Voorstel", "Zal ik de polisvoorwaarden en de vergelijking meesturen?")]
    return {"key": key, "label": o["label"], "says": o["says"].format(c=C.says_name), "steps": steps, "tools": tools,
            "careful": CAREFUL if careful else None, "scripts": _scripts(db, key, situation),
            "note": POLICY_NOTE + (" " + MARKET_NOTE if C.market else "")}


def _feature_objection(db: Session, key: str, verd: dict, c: str, skipped: set[str], situation: str | None = None) -> dict:
    fk = key.split(":", 1)[1]
    x = verd.get(fk)
    if not x:
        raise ValueError("Onbekend kenmerk.")
    dq = DISCOVERY_BY_FEATURE.get(fk)
    ask = dq["q"] if dq else "Hoe belangrijk is dit voor u?"
    v, o, f = x["vetera"], x["other"], x["feature"]
    srcs = _sources(x)
    action = None
    if x["verdict"] == "vetera":
        steps = [_step("Erkennen", "Goed dat u het noemt; laten we het naast elkaar leggen."),
                 _step("Onderbouwen", f"Bij Vetera: {v}. Bij {c}: {o}. Op dit punt is Vetera ruimer.", None, srcs),
                 _step("Vragen", ask),
                 _step("Voorstel", "Zal ik u de passage uit de voorwaarden meesturen?")]
    elif x["verdict"] == "gelijk":
        steps = [_step("Erkennen", "Goed dat u daarop let."),
                 _step("Onderbouwen", f"Dit is bij beide gelijk geregeld (Vetera: {v}; {c}: {o}).", None, srcs),
                 _step("Vragen", "Dan is dit geen reden om te kiezen. Wat vindt u verder belangrijk?")]
    elif x["verdict"] == "anders":
        steps = [_step("Erkennen", "Goed punt; het is net anders geregeld."),
                 _step("Onderbouwen", f"Bij Vetera: {v}. Bij {c}: {o}.", None, srcs),
                 _step("Vragen", ask + " Dan kijken we welke regeling het best bij u past.")]
    elif x["verdict"] == "concurrent":
        counter = _strengths(verd, skipped | {fk}, n=1)
        steps = [_step("Erkennen", f"Dat klopt: bij {c} {o}, bij Vetera {v}.", "Eerlijk erkennen maakt u geloofwaardig.", srcs),
                 _step("Vragen", f"Speelt dit voor u? {ask}"),
                 _step("Onderbouwen", ("Daar staat tegenover: " + _fact(counter[0], c)) if counter else
                       "Er staat geen aantoonbaar voordeel van Vetera tegenover.", None, _sources(counter[0]) if counter else []),
                 _step("Voorstel", f"Weegt dit voor u zwaar, dan is {c} op dit punt ruimer. Zal ik laten zien hoe het "
                                   "totaalplaatje er voor u uitziet?")]
    else:
        action = "uitzoeken"
        steps = [_step("Erkennen", "Goede vraag."),
                 _step("Onderbouwen", "Dat hebben we nog niet vastgesteld. Ik zoek het voor u uit en kom erop terug.",
                       "Zeg nooit ‘dat is daar niet verzekerd’ zonder bron: ontbreken is niet hetzelfde als niet gedekt.")]
    return {"key": key, "label": f, "says": f"Bij {c} is {f.lower()} beter geregeld.", "verdict": x["verdict"],
            "impact": x.get("impact"), "steps": steps, "tools": [], "action": action,
            "careful": CAREFUL if x.get("careful") else None, "scripts": _scripts(db, key, situation),
            "note": POLICY_NOTE + (" " + MARKET_NOTE if x.get("market") else "")}


def objection_menu(db: Session, provider_id: int | None, vehicle: str | None = "auto", level: str | None = None,
                   persona: str | None = None) -> dict:
    C = _ctx(db, provider_id, vehicle, level, persona)
    verd = C.verd
    order = {"concurrent": 0, "vetera": 1, "anders": 2, "gelijk": 3, "onbekend": 4}
    feats = sorted(verd.values(), key=lambda x: (order[x["verdict"]], -x.get("weight", 2)))
    return {"competitor": C.name, "market": C.market,
            "fixed": [{"key": k, "label": o["label"], "says": o["says"].format(c=C.says_name)} for k, o in OBJECTIONS.items()],
            "features": [{"key": f"kenmerk:{x['key']}", "label": x["feature"], "verdict": x["verdict"]} for x in feats]}


def match_objection(db: Session, text: str, provider_id: int | None = None) -> dict:
    """'Klant zegt …' (vrije tekst) → passende bezwaren en eventueel een andere concurrent."""
    nq = f" {normalize_text(text)} "
    fixed = [k for k, o in OBJECTIONS.items() if any(f" {normalize_text(w)}" in nq for w in o["words"])]
    feats = []
    for f in db.scalars(select(Feature).where(Feature.active.is_(True))):
        words = [normalize_text(f.label)] + [normalize_text(k) for k in (f.keywords or [])]
        if any(w and len(w) > 3 and w in nq for w in words):
            feats.append(f"kenmerk:{f.key}")
    prov = next((p for p in db.scalars(select(Provider).where(Provider.status == "actief", Provider.is_reference.is_(False)))
                 if f" {normalize_text(p.name)} " in nq or (len(normalize_text(p.name).split()[0]) > 2
                                                           and f" {normalize_text(p.name).split()[0]} " in nq)), None)
    if feats and "dekking" in fixed:
        fixed.remove("dekking")  # het concrete kenmerk is beter dan het algemene bezwaar
    from .conversation import signals
    return {"keys": feats[:2] + fixed[:2], "provider_id": prov.id if prov else provider_id,
            "provider": prov.name if prov else None, "signals": signals(text)}


# ---------------------------------------------------------------- vergelijken (met concurrent of met de markt)
def compare(db: Session, provider_id: int | None, vehicle: str | None = "auto", level: str | None = None,
            persona: str | None = None) -> dict:
    C = _ctx(db, provider_id, vehicle, level, persona)

    def row(x):
        return {"key": x["key"], "feature": x["feature"], "vetera": x["vetera"], "other": x["other"], "weight": x.get("weight", 2),
                "impact": x.get("impact"), "careful": x["careful"], "vetera_source": x.get("vetera_source"),
                "other_source": x.get("other_source")}
    xs = sorted(C.verd.values(), key=lambda x: -x.get("weight", 2))
    return {"competitor": C.name, "market": C.market, "note": MARKET_NOTE if C.market else None,
            "vetera_better": [row(x) for x in xs if x["verdict"] == "vetera"],
            "competitor_better": [row(x) for x in xs if x["verdict"] == "concurrent"],
            "same": sum(1 for x in xs if x["verdict"] in ("gelijk", "anders")),
            "unknown": sum(1 for x in xs if x["verdict"] == "onbekend")}


# ---------------------------------------------------------------- 4. prijsbezwaar omrekenen
def price_context(db: Session, provider_id: int | None, vehicle: str | None = "auto", level: str | None = None,
                  persona: str | None = None, skip: str | None = None) -> dict:
    C = _ctx(db, provider_id, vehicle, level, persona)
    verd = C.verd
    er = verd.get("er_standaard", {})
    price = price_vs_vetera(db, C.other.id) if C.other else {"avg_diff_pct": None, "profiles": 0}
    return {"competitor": C.name, "market": C.market,
            "deductible": {"vetera": er.get("vetera_number"), "other": er.get("other_number"),
                           "vetera_text": er.get("vetera"), "other_text": er.get("other")},
            "profiles": price,
            "strengths": [{"feature": x["feature"], "vetera": x["vetera"], "other": x["other"], "impact": x.get("impact")}
                          for x in _strengths(verd, _keys(skip), n=5)],
            "note": "Rekent alleen met de bedragen die de klant noemt; die worden nergens opgeslagen. Er wordt niets geschat."}


# ---------------------------------------------------------------- 5. schadeverhalen
SCENARIOS: list[dict] = [
    {"key": "diefstal", "title": "De auto wordt ’s nachts gestolen",
     "story": "Uw klassieker staat ’s nachts onder een carport en wordt gestolen. Wat krijgt u vergoed, en telt waar hij stond?",
     "features": ["dek_diefstal", "acc_stalling", "waa_taxatie"]},
    {"key": "motorschade", "title": "De motor loopt vast onderweg",
     "story": "Tijdens een toertocht loopt de motor vast door een mechanisch gebrek en raken andere onderdelen beschadigd. "
              "Wie betaalt de schade, en hoe komt u thuis?", "features": ["dek_eigen_gebrek", "dek_pechhulp"]},
    {"key": "total_loss", "title": "Total loss na een aanrijding",
     "story": "U veroorzaakt zelf een aanrijding en de auto is total loss. Wat krijgt u uitgekeerd, en mag u het wrak houden "
              "om te restaureren?", "features": ["dek_volledig_casco", "waa_taxatie", "waa_totaal_verlies"]},
    {"key": "circuit", "title": "Clubdag op het circuit",
     "story": "U rijdt mee op een clubdag op het circuit en schuift van de baan.", "features": ["geb_circuit", "geb_evenementen"]},
    {"key": "buitenland", "title": "Pech tijdens een rit in het buitenland",
     "story": "U rijdt naar een treffen in Duitsland en krijgt onderweg pech.", "features": ["geb_buitenland", "dek_pechhulp"]},
    {"key": "transport", "title": "Schade tijdens transport",
     "story": "Op weg naar een show schuift de auto op de aanhanger en raakt beschadigd.", "features": ["dek_transport"]},
    {"key": "storm", "title": "Hagel of een omgewaaide boom",
     "story": "Een zware storm: er valt een tak op de geparkeerde auto en hagel beschadigt het lak.",
     "features": ["dek_storm", "dek_vandalisme"]},
    {"key": "km", "title": "Meer gereden dan gedacht",
     "story": "Door een paar extra toertochten rijdt u dit jaar meer kilometers dan u had opgegeven. Wat betekent dat bij een schade?",
     "features": ["geb_km_beperking"]},
    {"key": "waardestijging", "title": "Het voertuig wordt meer waard",
     "story": "Na een restauratie of door marktstijging is uw voertuig flink meer waard dan bij het afsluiten.",
     "features": ["waa_indexatie", "waa_taxatie_geldigheid"]},
]


def scenarios(db: Session, provider_id: int | None, vehicle: str | None = "auto", level: str | None = None,
              persona: str | None = None, skip: str | None = None) -> dict:
    C = _ctx(db, provider_id, vehicle, level, persona)
    verd = C.verd
    skipped = _keys(skip)
    out = []
    for s in SCENARIOS:
        rows = [verd[k] for k in s["features"] if k in verd]
        known = [x for x in rows if x["verdict"] != "onbekend"]
        if not known:
            continue
        b = sum(1 for x in known if x["verdict"] == "vetera")
        w = sum(1 for x in known if x["verdict"] == "concurrent")
        out.append({"key": s["key"], "title": s["title"], "story": s["story"],
                    "outcome": "gemengd" if b and w else "vetera" if b else "concurrent" if w else "gelijk",
                    "relevant": not any(k in skipped for k in s["features"][:1]),
                    "rows": [{"feature": x["feature"], "verdict": x["verdict"], "vetera": x["vetera"], "other": x["other"],
                              "sources": _sources(x), "careful": x["careful"]} for x in rows]})
    order = {"vetera": 0, "gemengd": 1, "gelijk": 2, "concurrent": 3}
    out.sort(key=lambda s: (not s["relevant"], order[s["outcome"]]))
    return {"competitor": C.name, "market": C.market, "scenarios": out,
            "note": "Voorbeeld ter illustratie. De uitkomst hangt af van de polisvoorwaarden en de omstandigheden van de schade."}


# ---------------------------------------------------------------- 6. spiekbrief per concurrent
def cheat_sheet(db: Session, provider_id: int | None, vehicle: str | None = "auto", level: str | None = None,
                persona: str | None = None, situation: str | None = None) -> dict:
    C = _ctx(db, provider_id, vehicle, level, persona)
    verd = C.verd
    qs = [q for q in discovery(db, provider_id, vehicle, level, persona, situation)["questions"] if q["tag"] != "neutraal"][:3]
    since = datetime.now() - timedelta(days=365)
    heard = {}
    q = select(Mention).where(Mention.created_at >= since)
    q = q.where(Mention.provider_id == C.prov.id) if C.prov else q.where(Mention.situation == situation) if situation else q
    for m in db.scalars(q):
        k = m.objection or REASON_TO_OBJECTION.get(m.reason or "")
        if k:
            heard[k] = heard.get(k, 0) + 1
    keys = [k for k, _ in sorted(heard.items(), key=lambda kv: -kv[1])]
    for k in ("prijs", "loyaliteit", "nadenken"):
        if k not in keys:
            keys.append(k)
    objs = []
    for k in keys[:3]:
        try:
            o = objection(db, k, provider_id, vehicle, level, persona, situation=situation)
        except ValueError:
            continue
        objs.append({"key": k, "says": o["says"], "heard": heard.get(k, 0),
                     "answer": " ".join(s["text"] for s in o["steps"] if s["step"] in ("Erkennen", "Onderbouwen", "Voorstel")),
                     "script": o["scripts"][0]["text"] if o["scripts"] else None})
    honest = C.honest[0] if C.honest else None
    sc = scenarios(db, provider_id, vehicle, level, persona)["scenarios"]
    return {"competitor": C.name, "market": C.market, "questions": qs, "objections": objs,
            "strengths": [{"feature": x["feature"], "vetera": x["vetera"], "other": x["other"], "careful": x["careful"]}
                          for x in _strengths(verd)],
            "honest": {"feature": honest["feature"], "vetera": honest["vetera"], "other": honest["other"]} if honest else None,
            "scenario": next((s for s in sc if s["outcome"] == "vetera"), None), "note": POLICY_NOTE}


# ---------------------------------------------------------------- 7. afsluiten en vervolgmail
def _priority_features(priorities: str | None) -> tuple[list[dict], list[str]]:
    from .conversation import PRIORITIES
    ps = [dict(PRIORITIES[k], key=k) for k in (priorities or "").split(",") if k in PRIORITIES][:3]
    return ps, [f for p in ps for f in p["features"]]


def closing(db: Session, provider_id: int | None, vehicle: str | None = "auto", level: str | None = None,
            persona: str | None = None, relevant: str | None = None, skip: str | None = None,
            priorities: str | None = None, situation: str | None = None) -> dict:
    from .conversation import SITUATIONS
    C = _ctx(db, provider_id, vehicle, level, persona)
    verd, c = C.verd, C.name
    ps, pfeat = _priority_features(priorities)
    focus = pfeat + [k for k in _keys(relevant) if k not in pfeat]
    st = _strengths(verd, _keys(skip), focus, n=3)
    names = [x["feature"].lower() for x in st]
    sugg = []
    # terugverwijzen naar wat de klant zelf het belangrijkst noemde
    for p in ps:
        hit = next((verd[k] for k in p["features"] if k in verd and verd[k]["verdict"] == "vetera"), None)
        worse = next((verd[k] for k in p["features"] if k in verd and verd[k]["verdict"] == "concurrent"), None)
        if hit:
            sugg.append(f"U zei dat {p['label'].lower()} voor u het belangrijkst is. Daar is Vetera ruimer: "
                        f"{hit['feature'].lower()} is bij ons {hit['vetera']}. Zal ik het zo voor u vastleggen?")
            break
        if worse:
            who = "het bij de meeste verzekeraars" if C.market else f"{c}"
            sugg.append(f"U noemde {p['label'].lower()} als belangrijk. Eerlijk is eerlijk: op {worse['feature'].lower()} is "
                        f"{who} ruimer ({worse['other']}; bij Vetera {worse['vetera']}). Weegt dat voor u zwaarder dan de "
                        "andere punten die we bespraken?")
            break
    if not sugg:
        if len(names) >= 2:
            sugg.append(f"Samengevat: voor u tellen vooral {names[0]} en {names[1]}, en daar is Vetera ruimer. Zal ik de aanvraag klaarzetten?")
        elif names:
            sugg.append(f"Samengevat: {names[0]} is voor u belangrijk, en daar is Vetera ruimer. Zal ik de aanvraag klaarzetten?")
    sit = SITUATIONS.get(situation or "")
    if sit:
        sugg += [x for x in sit["closing"] if x not in sugg]
    else:
        sugg += [f"Zal ik de offerte vandaag mailen{', met de passage over ' + names[0] + ' erbij' if names else ''}?",
                 "Wat heeft u nog nodig om een besluit te nemen?",
                 "Zal ik later deze week even bellen om uw vragen te beantwoorden?"]
    lines = [f"- {x['feature']}: bij Vetera {x['vetera']}." for x in st]
    mail = ("Beste {naam},\n\nDank voor het prettige gesprek. Zoals afgesproken zet ik de belangrijkste punten voor u op een rij.\n\n"
            + ("Wat voor u belangrijk is, en hoe dat bij Vetera geregeld is:\n" + "\n".join(lines) + "\n\n" if lines else "")
            + "Ik stuur de polisvoorwaarden mee, zodat u alles rustig kunt nalezen. " + POLICY_NOTE + "\n\n"
            "Heeft u nog vragen? Ik hoor het graag.\n\nMet vriendelijke groet,\n{adviseur}\nVetera")
    return {"competitor": c, "market": C.market, "suggestions": sugg[:5], "mail": mail, "points": [x["key"] for x in st],
            "sensitive": bool(sit and sit.get("sensitive")), "trial_close": sit["trial_close"] if sit else None,
            "note": "{naam} en {adviseur} vult u zelf in uw mailprogramma in; de klant wordt nergens in deze tool vastgelegd."}


TONE_RULES: list[tuple[str, str]] = [
    (r"\bslecht", "Negatief over een concurrent: blijf bij de feiten uit de voorwaarden."),
    (r"waardeloos|oplicht|prutser|amateur", "Afgeven op een concurrent past niet bij goed advies."),
    (r"\bbeste verzekering|\bnummer [eé][eé]n\b|goedkoopste", "Absolute claims zijn niet te onderbouwen."),
    (r"altijd gedekt|alles (is )?gedekt|overal gedekt|volledig gedekt", "‘Altijd/alles gedekt’ klopt vrijwel nooit: noem de voorwaarden."),
    (r"gegarandeerd|100\s?%|garantie", "Geen garanties beloven; de polisvoorwaarden zijn leidend."),
    (r"niet verzekerd bij|daar niet gedekt|dekken ze niet", "Bewering over niet-gedekt bij een ander: alleen met bron noemen."),
    (r"alleen vandaag|laatste kans|nu of nooit", "Druk zetten past niet bij zorgvuldig advies."),
]


SENSITIVE_RULES: list[tuple[str, str]] = [
    (r"\bvandaag\b|\bnu meteen\b|\bsnel beslissen|\bkorting\b|\baanbieding\b|\bactie\b",
     "Gevoelig gesprek: geen haast, korting of aanbieding; de klant bepaalt het tempo."),
    (r"\bafsluiten\b|\btekenen\b", "Gevoelig gesprek: bied rust en informatie, geen afsluitdruk."),
]
BEHOUD_RULES: list[tuple[str, str]] = [
    (r"\bfout\b|\bvergissing\b|spijt krijgen|\bdom\b", "Behoudgesprek: geen oordeel over de keuze van de klant of de ander."),
]


def tone_check(text: str, situation: str | None = None) -> list[dict]:
    from .conversation import SITUATIONS
    t = (text or "").lower()
    out = []
    rules = list(TONE_RULES)
    if (SITUATIONS.get(situation or "") or {}).get("sensitive"):
        rules += SENSITIVE_RULES
    if situation == "behoud":
        rules += BEHOUD_RULES
    for pat, why in rules:
        m = re.search(pat, t)
        if m:
            out.append({"match": m.group(0), "why": why})
    if text and "polisvoorwaarden" not in t:
        out.append({"match": None, "why": f"Voeg toe: ‘{POLICY_NOTE}’"})
    return out


# ---------------------------------------------------------------- 8. leren van wat werkt
def _valid_objection(db: Session, key: str | None) -> str | None:
    if not key:
        return None
    if key in OBJECTIONS:
        return key
    if key.startswith("kenmerk:") and db.scalars(select(Feature).where(Feature.key == key.split(":", 1)[1])).first():
        return key
    return None


def record(db: Session, data: dict) -> dict:
    """Leg de afloop van een gesprek vast (zonder persoonsgegevens): situatie, koopstijl, concurrent (of geen), bezwaar,
    argument, afloop."""
    from .conversation import SITUATIONS, STYLES
    pid = int(data.get("provider_id") or 0)
    prov = db.get(Provider, pid) if pid else None
    if pid and (not prov or prov.is_reference):
        raise ValueError("Kies een concurrent.")
    situation = data.get("situation") if data.get("situation") in SITUATIONS else None
    style = data.get("style") if data.get("style") in STYLES else None
    if not prov and not situation:
        raise ValueError("Kies een concurrent of een gesprekssituatie.")
    obj = _valid_objection(db, data.get("objection"))
    arg = data.get("argument")
    if arg and not (arg in ("prijs", "geen") or db.scalars(select(Feature).where(Feature.key == arg)).first()):
        arg = None
    reason = data.get("reason") if data.get("reason") in REASONS else (
        "prijs" if obj == "prijs" else "dekking" if obj and (obj == "dekking" or obj.startswith("kenmerk:")) else None)
    outcome = data.get("outcome") if data.get("outcome") in ("behouden", "verloren", "onbekend") else None
    m = Mention(provider_id=prov.id if prov else None, reason=reason, outcome=outcome, argument=arg, objection=obj,
                adviser=_name(data.get("adviser")), situation=situation, style=style)
    db.add(m)
    db.commit()
    return {"id": m.id, "objection": obj, "outcome": outcome, "situation": situation, "style": style}


def _label(db: Session, key: str) -> str:
    if key in OBJECTIONS:
        return OBJECTIONS[key]["label"]
    if key.startswith("kenmerk:"):
        f = db.scalars(select(Feature).where(Feature.key == key.split(":", 1)[1])).first()
        return f"Kenmerk: {f.label}" if f else key
    return key


def objection_stats(db: Session, days: int = 180) -> list[dict]:
    since = datetime.now() - timedelta(days=days)
    rows: dict[str, dict] = {}
    for m in db.scalars(select(Mention).where(Mention.created_at >= since, Mention.objection.is_not(None))):
        r = rows.setdefault(m.objection, {"key": m.objection, "label": _label(db, m.objection), "used": 0, "kept": 0, "lost": 0})
        r["used"] += 1
        if m.outcome == "behouden":
            r["kept"] += 1
        elif m.outcome == "verloren":
            r["lost"] += 1
    for k in OBJECTIONS:
        rows.setdefault(k, {"key": k, "label": OBJECTIONS[k]["label"], "used": 0, "kept": 0, "lost": 0})
    out = []
    for r in rows.values():
        n = r["kept"] + r["lost"]
        scripts = db.scalars(select(ObjectionScript).where(ObjectionScript.objection_key == r["key"],
                                                           ObjectionScript.status != "afgewezen")
                             .order_by(ObjectionScript.created_at.desc())).all()
        out.append({**r, "rate": round(100 * r["kept"] / n) if n else None,
                    "scripts": [{"id": s.id, "text": s.text, "author": s.author, "status": s.status,
                                 "situation": s.situation} for s in scripts]})
    return sorted(out, key=lambda r: (-r["used"], r["label"]))


def propose_script(db: Session, key: str, text: str, author: str | None, situation: str | None = None) -> dict:
    from .conversation import SITUATIONS
    key = _valid_objection(db, key)
    text = (text or "").strip()
    situation = situation if situation in SITUATIONS else None
    if not key or len(text) < 10:
        raise ValueError("Kies een bezwaar en schrijf een antwoord van minstens een zin.")
    warn = [w for w in tone_check(text, situation) if w["match"]]
    if warn:
        raise ValueError("Pas de tekst aan: " + warn[0]["why"])
    s = ObjectionScript(objection_key=key, text=text[:1500], author=(author or "").strip()[:60] or None, situation=situation)
    db.add(s)
    db.flush()
    audit(db, "objection_script", s.id, "voorgesteld", {"bezwaar": key, "door": s.author, "situatie": situation})
    db.commit()
    return {"id": s.id, "status": s.status}


def set_script_status(db: Session, sid: int, status: str) -> dict:
    s = db.get(ObjectionScript, sid)
    if not s:
        raise ValueError("Antwoord niet gevonden.")
    if status not in ("goedgekeurd", "afgewezen", "voorstel"):
        raise ValueError("Ongeldige status.")
    s.status = status
    audit(db, "objection_script", s.id, f"status:{status}", {"bezwaar": s.objection_key})
    db.commit()
    return {"id": s.id, "status": s.status}


# ---------------------------------------------------------------- 9. oefenen: bezwarenquiz
SOFT_QUESTIONS: list[dict] = [
    {"says": "Ik wil er nog even over nadenken.",
     "good": "Natuurlijk. Waar twijfelt u nog over: de prijs, de dekking of iets anders?",
     "bad": ["Dit aanbod geldt alleen vandaag.", "Prima, ik hoor het wel van u.", "Bij uw huidige verzekeraar zit u slechter."],
     "why": "Erkennen en doorvragen brengt het echte bezwaar boven. Druk zetten of afgeven op een ander past niet bij goed advies."},
    {"says": "Bij mijn huidige verzekeraar is het goedkoper.",
     "good": "Begrijpelijk. Mag ik vragen wat er in die offerte zit, zoals het eigen risico en de taxatie?",
     "bad": ["Wij zijn altijd de goedkoopste.", "Dan kunt u beter daar blijven.", "Die zijn goedkoop omdat ze niets dekken."],
     "why": "Eerst vergelijken wat er in de offerte zit; pas dan is een prijsverschil te beoordelen."},
    {"says": "Ik zit er al twintig jaar en ben altijd tevreden geweest.",
     "good": "Fijn om te horen. Weet u hoe bijvoorbeeld het eigen gebrek bij u geregeld is? Dat verschilt per verzekeraar.",
     "bad": ["Twintig jaar? Dan betaalt u vast te veel.", "Tevredenheid zegt niets.", "Dan ga ik u niet storen."],
     "why": "Waardeer de tevredenheid en maak het verschil concreet met één relevant kenmerk."},
    {"says": "Overstappen is me te veel gedoe.",
     "good": "Dat snap ik. Waar ziet u het meest tegen op? Dan lopen we dat samen door.",
     "bad": ["Het is helemaal geen gedoe.", "Iedereen stapt tegenwoordig over.", "Jammer, dan niet."],
     "why": "Benoem het concrete obstakel en bied hulp; beloof alleen wat Vetera echt doet."},
    {"says": "Is dat bij jullie ook allemaal gedekt?",
     "good": "Dat verschilt per onderdeel. Wat wilt u in elk geval goed geregeld hebben? Dan laat ik het in de voorwaarden zien.",
     "bad": ["Ja, bij ons is alles gedekt.", "Ja, gegarandeerd.", "Dat staat ergens in de kleine lettertjes."],
     "why": "‘Alles gedekt’ klopt vrijwel nooit. Concreet maken en de bron laten zien."},
]

ANSWER_TYPES = {
    "vetera": "Op dit punt is Vetera ruimer; ik laat u de passage zien.",
    "concurrent": "Dat klopt, daar is het ruimer. Speelt dat voor u?",
    "gelijk": "Dat is bij beide hetzelfde geregeld.",
    "onbekend": "Dat weet ik niet zeker; ik zoek het voor u uit.",
}


def practice_quiz(db: Session, vehicle: str = "auto", n: int = 8, seed: int | None = None, kind: str | None = None) -> list[dict]:
    if kind == "stijl":
        from .conversation import style_quiz
        return style_quiz(max(2, n * 2 // 3), seed)[:n]
    rnd = random.Random(seed)
    ref = _vetera_product(db, vehicle)
    pool = []
    if ref:
        for prov in db.scalars(select(Provider).where(Provider.status == "actief", Provider.is_reference.is_(False))):
            if (prov.market or "NL") != "NL":
                continue
            other = _main_product(db, prov, vehicle, "oldtimer")
            if not other:
                continue
            verd = _verdicts(db, ref, other, None, compare_pair(db, ref, other, None))
            for x in verd.values():
                if x["verdict"] in ANSWER_TYPES and (x["verdict"] != "onbekend" or x["vetera"] != "onbekend"):
                    pool.append((prov.name, x))
    rnd.shuffle(pool)
    out, seen = [], {}
    per_type = max(1, (n - 2) // 4 + 1)
    for cname, x in pool:
        if seen.get(x["verdict"], 0) >= per_type or len(out) >= n - 2:
            continue
        seen[x["verdict"]] = seen.get(x["verdict"], 0) + 1
        opts = [(k, t.replace("daar", f"bij {cname}") if k == "concurrent" else t) for k, t in ANSWER_TYPES.items()]
        rnd.shuffle(opts)
        facts = (f"Vetera: {x['vetera']}; {cname}: {x['other']}." if x["verdict"] != "onbekend"
                 else f"Van {cname} is dit nog niet vastgesteld. Onbekend is niet ‘niet verzekerd’.")
        out.append({"kind": "kenmerk", "says": f"Bij {cname} is {x['feature'].lower()} beter geregeld.",
                    "options": [t for _, t in opts], "answer": [k for k, _ in opts].index(x["verdict"]),
                    "explain": facts})
    for s in rnd.sample(SOFT_QUESTIONS, min(len(SOFT_QUESTIONS), max(2, n - len(out)))):
        opts = [s["good"], *rnd.sample(s["bad"], 3)]
        rnd.shuffle(opts)
        out.append({"kind": "gesprek", "says": s["says"], "options": opts, "answer": opts.index(s["good"]), "explain": s["why"]})
    rnd.shuffle(out)
    return out[:n]


# ---------------------------------------------------------------- hulpfunctie voornaam adviseur
NAME_RE = re.compile(r"[^\w .'-]", re.UNICODE)


def _name(s: str | None) -> str | None:
    s = NAME_RE.sub("", (s or "").strip())[:60].strip()
    return s or None


# ---------------------------------------------------------------- 12. mijn voortgang (geen ranglijst)
def my_progress(db: Session, name: str | None, days: int = 90) -> dict:
    from ..models import Finding, QuizResult
    n = _name(name)
    if not n:
        return {"name": None, "note": "Vul je voornaam in om je eigen voortgang te zien."}
    since = datetime.now() - timedelta(days=days)
    low = n.lower()
    ms = db.scalars(select(Mention).where(func.lower(Mention.adviser) == low, Mention.created_at >= since)).all()
    kept = sum(1 for m in ms if m.outcome == "behouden")
    lost = sum(1 for m in ms if m.outcome == "verloren")
    quiz = {}
    for kind in ("quiz", "bezwaren", "stijl"):
        rs = db.scalars(select(QuizResult).where(func.lower(QuizResult.name) == low, QuizResult.kind == kind,
                                                 QuizResult.created_at >= since).order_by(QuizResult.created_at)).all()
        quiz[kind] = {"rounds": len(rs), "best": max((round(100 * r.score / r.total) for r in rs if r.total), default=None),
                      "last": round(100 * rs[-1].score / rs[-1].total) if rs and rs[-1].total else None,
                      "first": round(100 * rs[0].score / rs[0].total) if rs and rs[0].total else None}
    scripts = db.scalars(select(ObjectionScript).where(func.lower(ObjectionScript.author) == low)).all()
    gaps = db.scalars(select(Finding).where(func.lower(Finding.contributor) == low)).all()
    obj = {}
    for m in ms:
        if m.objection:
            o = obj.setdefault(m.objection, {"key": m.objection, "label": _label(db, m.objection), "used": 0, "kept": 0})
            o["used"] += 1
            o["kept"] += m.outcome == "behouden"
    tips = []
    if quiz["bezwaren"]["rounds"] == 0:
        tips.append({"text": "Oefen de bezwaren een keer: 8 vragen, 3 minuten.", "link": "/oefenen"})
    weak = [o for o in obj.values() if o["used"] >= 2 and o["kept"] / o["used"] < 0.5]
    if weak:
        tips.append({"text": f"‘{weak[0]['label']}’ kwam vaak terug. Bekijk de goedgekeurde antwoorden van collega's.",
                     "link": "/oefenen"})
    if not ms:
        tips.append({"text": "Leg na een gesprek de afloop vast in de coach; dan zie je hier wat voor jou werkt.", "link": "/"})
    return {"name": n, "days": days, "conversations": len(ms), "kept": kept, "lost": lost,
            "rate": round(100 * kept / (kept + lost)) if kept + lost else None,
            "objections": sorted(obj.values(), key=lambda o: -o["used"]), "quiz": quiz,
            "scripts": {"proposed": len(scripts), "approved": sum(1 for s in scripts if s.status == "goedgekeurd")},
            "gaps": {"proposed": len(gaps), "approved": sum(1 for g in gaps if g.review_status in ("goedgekeurd", "gecorrigeerd"))},
            "tips": tips, "note": "Alleen voor jezelf: geen ranglijst en geen vergelijking met collega's."}


# ---------------------------------------------------------------- 13. klantvergelijking (één A4, klanttaal)
def client_sheet(db: Session, provider_id: int | None, vehicle: str | None = "auto", level: str | None = None,
                 persona: str | None = None, relevant: str | None = None, skip: str | None = None,
                 answers: str | None = None, priorities: str | None = None) -> dict:
    """Bijlage voor de klant: wat speelt er (eigen woorden van de klant), en hoe dat bij Vetera en de genoemde
    verzekeraar (of de markt) geregeld is. Alleen punten met een vastgezette of gecontroleerde bron, of een geverifieerd
    citaat; eerlijk waar de ander ruimer is."""
    C = _ctx(db, provider_id, vehicle, level, persona)
    verd = C.verd
    ps, pfeat = _priority_features(priorities)
    focus = pfeat + [k for k in _keys(relevant) if k not in pfeat]
    skipped = _keys(skip)
    fm = current_findings(db, [C.ref.id] + ([C.other.id] if C.other else []), level)
    fid = {f.key: f.id for f in db.scalars(select(Feature))}

    def trusted(prod_id: int, key: str) -> bool:
        f = fm.get((prod_id, fid.get(key)))
        return bool(f and (f.locked or f.quote_verified or f.review_status in ("goedgekeurd", "gecorrigeerd")))

    def ok(x):  # alleen wat door een mens is vastgezet/gecontroleerd of letterlijk in het document staat
        return trusted(C.ref.id, x["key"]) and (C.market or trusted(C.other.id, x["key"]))

    def row(x):
        return {"key": x["key"], "feature": x["feature"], "impact": x.get("impact") or IMPACT.get(x["key"]),
                "vetera": x["vetera"], "other": x["other"], "verdict": x["verdict"]}

    cand = [x for x in verd.values() if x["verdict"] in ("vetera", "concurrent", "anders", "gelijk")
            and x["key"] not in skipped and x.get("weight", 2) > 0]
    cand.sort(key=lambda x: (x["key"] not in focus, {"vetera": 0, "anders": 1, "concurrent": 2, "gelijk": 3}[x["verdict"]],
                             -x.get("weight", 2)))
    shown = [x for x in cand if ok(x)]
    better = [row(x) for x in shown if x["verdict"] == "vetera"][:5]
    honest = [row(x) for x in shown if x["verdict"] == "concurrent" and (not focus or x["key"] in focus)][:2]
    same = [row(x) for x in shown if x["verdict"] in ("gelijk", "anders") and x["key"] in focus][:3]
    return {"competitor": "de meeste verzekeraars" if C.market else C.name, "market": C.market, "vehicle": vehicle,
            "date": datetime.now().date().isoformat(),
            "situation": summarize(parse_answers(answers))["parts"], "priorities": [p["label"] for p in ps],
            "better": better, "honest": honest, "same": same,
            "left_out": sum(1 for x in cand if not ok(x)),
            "note": "Gebaseerd op de openbare polisvoorwaarden zoals vastgelegd op de genoemde datum. " + POLICY_NOTE +
                    (" De vergelijking met de markt gaat over wat de meeste Nederlandse aanbieders doen." if C.market else "") +
                    " Aan dit overzicht kunnen geen rechten worden ontleend; acceptatie en premie volgen uit de aanvraag."}
