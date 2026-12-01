"""Voorvergelijking: kernkenmerken die (in een Claude Code-sessie) uit de officiële documenten zijn gelezen.

Elke regel verwijst naar een document-URL en bevat een letterlijk citaat. De server neemt een regel alleen over
als het citaat letterlijk terug te vinden is in het document dat hij zelf van die URL heeft opgehaald
(services.prefill). Niets hier is verzonnen; ontbreekt een passage, dan staat het kenmerk er niet in.

Velden: p = aanbieder, veh = voertuig (None = hoofdproduct), seg = segment, url = document,
f = kenmerk, lv = dekkingsniveau (None = alle), st = status, v = korte waarde, n = bedrag, q = citaat, e = uitleg.
Gelezen: 1 december 2026.
"""

WA, BD, BC, VC = "wa", "wa_brand_diefstal", "wa_beperkt_casco", "wa_volledig_casco"

# Welke klassieke voertuigen elke aanbieder volgens zijn eigen documenten verzekert (oldtimersegment).
VEHICLES = {
    "Vetera": ["auto", "motor", "bromfiets"], "ASR": ["auto", "motor"], "Univé": ["auto", "motor", "bromfiets"],
    "GIO": ["auto", "motor", "bromfiets"], "ANWB": ["auto", "motor"], "Unigarant": ["auto", "motor"],
    "Interpolis": ["auto", "motor", "bromfiets"], "ZLM": ["auto", "motor"], "Kuiper Verzekeringen": ["auto", "motor"],
    "Veenstra & de Jong": ["auto", "motor"], "Alpina": ["auto", "motor", "bromfiets"],
}


def F(p, url, f, st, q, v=None, lv=None, n=None, e=None, veh=None, seg="oldtimer"):
    return {"p": p, "url": url, "f": f, "st": st, "q": q, "v": v, "lv": lv, "n": n, "e": e, "veh": veh, "seg": seg}


# ---------------------------------------------------------------- Vetera
_V = "https://verzekeringskaarten.nl/vrieling/"
_VW, _VB, _VC = _V + "oldtimerverzekering-wa.pdf", _V + "oldtimerverzekering-branddiefstal.pdf", _V + "oldtimerverzekering.pdf"
_VA = "https://www.vetera-oldtimerverzekeringen.nl/oldtimerverzekering-auto/"
VETERA = [
    F("Vetera", _VW, "acc_min_voertuigleeftijd", "voorwaardelijk", "Wij beschouwen een auto als oldtimer wanneer die 25 jaar of ouder is",
      v="25 jaar", veh="auto"),
    F("Vetera", _VW, "acc_min_voertuigleeftijd", "voorwaardelijk",
      "Een motor en bromfiets beschouwen wij als oldtimer wanneer die 20 jaar oud of ouder is", v="20 jaar", veh="motor"),
    F("Vetera", _VW, "acc_min_voertuigleeftijd", "voorwaardelijk",
      "Een motor en bromfiets beschouwen wij als oldtimer wanneer die 20 jaar oud of ouder is", v="20 jaar", veh="bromfiets"),
    F("Vetera", _VW, "acc_dagelijks_gebruik", "uitgesloten",
      "de oldtimer gebruikt voor dagelijks vervoer of zakelijke doeleinden, dan is er geen dekking op deze verzekering",
      v="nee; andere auto voor dagelijks gebruik verplicht"),
    F("Vetera", _VW, "geb_km_beperking", "voorwaardelijk",
      "Het maximaal aantal te rijden kilometers per jaar staat op de offerte en op de polis", v="maximum op polis, te verhogen"),
    F("Vetera", _VW, "geb_buitenland", "gedekt",
      "Deze dekking is geldig binnen het op de groene kaart van het verzekerde motorrijtuig aangegeven dekkingsgebied",
      v="groene-kaartlanden"),
    F("Vetera", _VB, "geb_evenementen", "gedekt",
      "Deelname aan club en/of merkevenementen en het rijden van demonstratieritten en tourritten", lv=BD,
      v="club-/merkevenementen en tourritten"),
    F("Vetera", _VC, "geb_evenementen", "gedekt", "Deelname aan club en/of merkevenementen", lv=VC,
      v="club-/merkevenementen en tourritten"),
    F("Vetera", _VB, "waa_taxatie", "gedekt",
      "Dan vergoeden wij de werkelijke waarde met een maximum van 15% boven de getaxeerde waarde", lv=BD,
      v="taxatiewaarde + max. 15%"),
    F("Vetera", _VC, "waa_taxatie", "gedekt", "met een maximum van 15% boven de getaxeerde", lv=VC, v="taxatiewaarde + max. 15%"),
    F("Vetera", _VB, "waa_taxatie_geldigheid", "voorwaardelijk", "Een taxatierapport mag maximaal drie jaar oud zijn", v="3 jaar"),
    F("Vetera", _VW, "dek_diefstal", "uitgesloten", "Diefstal of total loss van uw oldtimer is niet verzekerd", lv=WA),
    F("Vetera", _VB, "dek_diefstal", "gedekt", "Bij diefstal of total loss vergoeden wij de taxatiewaarde", lv=BD,
      v="taxatiewaarde"),
    F("Vetera", _VC, "dek_diefstal", "gedekt", "Bij diefstal of total loss vergoeden wij de", lv=VC, v="taxatiewaarde"),
    F("Vetera", _VW, "dek_pechhulp", "uitgesloten", "Het uitvallen van uw oldtimer door een mechanisch gebrek is niet verzekerd",
      lv=WA),
    F("Vetera", _VC, "dek_pechhulp", "voorwaardelijk",
      "Valt uw oldtimer in het buitenland uit door een mechanisch gebrek? Dan vergoeden wij de", lv=VC, v="alleen buitenland"),
    F("Vetera", _VA, "col_meerdere_voertuigen", "gedekt", "kunt u met deze verzamelpolis tot 7 auto’s verzekeren op één polis",
      v="verzamelpolis tot 7 auto's", veh="auto"),
]

# ---------------------------------------------------------------- ASR
_A = "https://verzekeringskaarten.nl/asr/oldtimerverzekering-auto-"
_AW, _AA, _AB = _A + "wa.pdf", _A + "wa-casco-allrisk.pdf", _A + "wa-casco-beperkt.pdf"
ASR = [
    F("ASR", _AW, "acc_min_voertuigleeftijd", "voorwaardelijk", "De oldtimer moet 30 jaar of ouder zijn", v="30 jaar", veh="auto"),
    F("ASR", _AW, "geb_km_beperking", "voorwaardelijk", "je kunt kiezen of je maximaal 5.000 of maximaal 7.500 kilometer per jaar rijdt",
      v="5.000 of 7.500 km", veh="auto"),
    F("ASR", _AW, "acc_dagelijks_gebruik", "uitgesloten", "De oldtimer is niet bedoeld voor dagelijks gebruik", v="nee", veh="auto"),
    F("ASR", _AW, "dek_pechhulp", "gedekt", "Standaard is hulpverlening (waaronder pechhulp) binnen Nederland gedekt",
      v="NL standaard, Europa als keuze", veh="auto"),
    F("ASR", _AA, "waa_taxatie", "gedekt", "Bij diefstal of total loss van de oldtimer krijg je de verzekerde taxatiewaarde", lv=VC,
      v="taxatiewaarde", veh="auto"),
    F("ASR", _AB, "waa_taxatie", "gedekt", "Bij diefstal of total loss van de oldtimer krijg je de verzekerde taxatiewaarde", lv=BC,
      v="taxatiewaarde", veh="auto"),
    F("ASR", _AA, "waa_taxatie_geldigheid", "voorwaardelijk", "het taxatierapport mag maximaal 3 jaar oud zijn", v="3 jaar", veh="auto"),
    F("ASR", _AW, "dek_diefstal", "uitgesloten", "Diefstal of total loss Niet verzekerd", lv=WA, veh="auto"),
    F("ASR", _AA, "dek_diefstal", "gedekt", "Bij diefstal of total loss van de oldtimer krijg je de verzekerde taxatiewaarde", lv=VC,
      v="taxatiewaarde", veh="auto"),
    F("ASR", _AB, "dek_diefstal", "gedekt", "Bij diefstal of total loss van de oldtimer krijg je de verzekerde taxatiewaarde", lv=BC,
      v="taxatiewaarde", veh="auto"),
    F("ASR", _AW, "er_standaard", "gedekt", "Eigen risico Niet van toepassing", lv=WA, v="geen", n=0, veh="auto"),
    F("ASR", _AA, "er_standaard", "voorwaardelijk", "Je kiest zelf je eigen risico: € 0, € 150, € 250 of € 500", lv=VC,
      v="keuze € 0 – € 500", veh="auto"),
]

# ---------------------------------------------------------------- KNAC
_KC, _KW = "https://verzekeringskaarten.nl/knac/knac-classic-car-volledig-casco.pdf", "https://verzekeringskaarten.nl/knac/knac-classic-car-wa.pdf"
_KP = "https://www.knac.nl/oldtimer-verzekering/"
KNAC = [
    F("KNAC", _KC, "acc_min_voertuigleeftijd", "voorwaardelijk", "Dit is een auto ouder dan 25 jaar en gebruikt u niet dagelijks",
      v="ouder dan 25 jaar"),
    F("KNAC", _KC, "acc_dagelijks_gebruik", "uitgesloten", "Naast uw oldtimer moet u een auto voor dagelijks gebruik hebben",
      v="nee; andere auto verplicht"),
    F("KNAC", _KC, "geb_km_beperking", "voorwaardelijk", "Keuze uit kilometrages van 2.500, 5.000, 7.500 of 10.000 per jaar",
      v="2.500 tot 10.000 km"),
    F("KNAC", _KP, "geb_evenementen", "gedekt", "Deelname aan toer- en regelmatigheidsritten is gedekt", v="toer- en regelmatigheidsritten"),
    F("KNAC", _KC, "waa_taxatie", "gedekt", "De clubtaxateur moet voldoen aan de deskundigheidseisen van FEHAC", lv=VC,
      v="taxatie (FEHAC-taxateur)"),
    F("KNAC", _KC, "dek_diefstal", "gedekt", "Bij diefstal of totaal verlies van uw oldtimer vergoeden wij maximaal het verzekerd bedrag",
      lv=VC, v="verzekerd bedrag"),
    F("KNAC", _KW, "dek_pechhulp", "uitgesloten", "Pechhulp Niet verzekerd", lv=WA),
    F("KNAC", _KC, "dek_pechhulp", "voorwaardelijk", "Verzekerd is hulp langs de weg als gevolg van pech in het buitenland", lv=VC,
      v="buitenland, max. € 500"),
    F("KNAC", _KC, "er_standaard", "voorwaardelijk", "standaard eigen risico van € 250,- per schadegebeurtenis", lv=VC, v="€ 250", n=250),
]

# ---------------------------------------------------------------- Howden (tussenpersoon; algemene informatie van oldtimer-verzekering.nl)
_HA = "https://www.oldtimer-verzekering.nl/oldtimerverzekering-all-risk"
HOWDEN = [
    F("Howden", _HA, "geb_km_beperking", "voorwaardelijk", "Vanaf 3.000 km tot > 20.000 km per jaar", v="3.000 tot meer dan 20.000 km"),
    F("Howden", _HA, "acc_dagelijks_gebruik", "gedekt", "Ook voor de dagelijkse of zakelijke rijder", v="ja, ook dagelijks"),
    F("Howden", _HA, "waa_taxatie", "gedekt", "Verzekeren op taxatiewaarde", v="taxatiewaarde"),
    F("Howden", _HA, "waa_taxatie_geldigheid", "voorwaardelijk",
      "In bijna alle gevallen is de geldigheidsduur van een taxatierapport drie jaar", v="meestal 3 jaar (per verzekeraar)"),
    F("Howden", _HA, "dek_pechhulp", "aanvullende_clausule", "heeft u een dekking in heel Nederland (inclusief woonplaats)",
      v="los bij te sluiten, NL incl. woonplaats"),
]

# ---------------------------------------------------------------- Univé
_U, _UP = "https://verzekeringskaarten.nl/unive/oldtimerverzekering.pdf", "https://www.unive.nl/oldtimerverzekering"
UNIVE = [
    F("Univé", _U, "acc_min_voertuigleeftijd", "voorwaardelijk", "die minimaal 25 jaar oud is én gebruikt wordt als oldtimer",
      v="25 jaar"),
    F("Univé", _U, "acc_dagelijks_gebruik", "uitgesloten", "Er zijn situaties waarin wij niets uitkeren, ook geen aansprakelijkheidsschade. Bijvoorbeeld: als u – of iemand anders – rijdt zonder rijbewijs, met opzet schade veroorzaakt of rijdt onder invloed van alcohol of drugs. Maar ook als u de oldtimer dagelijks gebruikt", v="nee"),
    F("Univé", _UP, "geb_km_beperking", "voorwaardelijk", "Rijd tot 15.000 kilometer per jaar", v="tot 15.000 km"),
    F("Univé", _U, "geb_buitenland", "gedekt", "U bent verzekerd in Europa, Marokko, Tunesië en Turkije",
      v="Europa, Marokko, Tunesië, Turkije"),
    F("Univé", _U, "waa_taxatie", "gedekt", "Tot het bijbehorende taxatierapport 3 jaar oud is wordt de taxatiewaarde vergoed", lv=BC,
      v="taxatiewaarde"),
    F("Univé", _U, "waa_taxatie", "gedekt", "Tot het bijbehorende taxatierapport 3 jaar oud is wordt de taxatiewaarde vergoed", lv=VC,
      v="taxatiewaarde"),
    F("Univé", _U, "waa_taxatie_geldigheid", "voorwaardelijk", "een recent taxatierapport van maximaal 1 jaar oud",
      v="bij afsluiten max. 1 jaar oud; 3 jaar geldig"),
    F("Univé", _U, "dek_diefstal", "gedekt", "Dit is gedekt op een Beperkt Casco of All Risk dekking", lv=BC, v="taxatiewaarde"),
    F("Univé", _U, "dek_diefstal", "gedekt", "Dit is gedekt op een Beperkt Casco of All Risk dekking", lv=VC, v="taxatiewaarde"),
    F("Univé", _U, "dek_pechhulp", "uitgesloten", "Pechhulp dekking is geen dekkingskeuze bij deze verzekering", v="niet mogelijk"),
    F("Univé", _U, "er_standaard", "voorwaardelijk", "Het standaard eigen risico voor schade aan uw oldtimer is € 100", v="€ 100", n=100),
]

# ---------------------------------------------------------------- Veenstra & de Jong (tussenpersoon; verzekeringskaart VKG)
_VJ = "https://www.veenstradejong.nl/wp-content/uploads/2024/12/2020_12_25_oldtimerverzekering-auto-wa_versie_4_VKG.pdf"
VEENSTRA = [
    F("Veenstra & de Jong", _VJ, "acc_min_voertuigleeftijd", "voorwaardelijk", "Het voertuig moet 15 jaar of ouder zijn", v="15 jaar", veh="auto"),
    F("Veenstra & de Jong", _VJ, "geb_km_beperking", "voorwaardelijk",
      "je kunt kiezen of je maximaal 5.000 of maximaal 8.000 kilometer per jaar rijdt", v="5.000 of 8.000 km", veh="auto"),
    F("Veenstra & de Jong", _VJ, "acc_dagelijks_gebruik", "uitgesloten", "De oldtimer is niet bedoeld voor dagelijks gebruik", v="nee", veh="auto"),
    F("Veenstra & de Jong", _VJ, "dek_pechhulp", "gedekt", "Deze dekking biedt hulp bij pech onderweg met je oldtimer",
      v="NL standaard, Europa als keuze", veh="auto"),
    F("Veenstra & de Jong", _VJ, "geb_buitenland", "gedekt", "Praktisch gezien zijn dit de landen van Europa en Israël, Marokko en Tunesië",
      v="Europa, Israël, Marokko, Tunesië"),
]

# ---------------------------------------------------------------- Kuiper
_KU = "https://www.kuiperverzekeringen.nl/files/download/69ca74a8162e7440571021.pdf"
_KUP = "https://www.kuiperverzekeringen.nl/klassieke-autos/kuiper-klassieke-autoverzekering"
KUIPER = [
    F("Kuiper Verzekeringen", _KU, "acc_dagelijks_gebruik", "uitgesloten",
      "Het gaat om een klassiek motorrijtuig dat u hobbymatig en niet dagelijks gebruikt", v="nee, alleen hobbymatig"),
    F("Kuiper Verzekeringen", _KU, "geb_buitenland", "gedekt",
      "Deze verzekering geldt in alle landen die op het Internationaal Verzekeringsbewijs staan", v="groene-kaartlanden"),
    F("Kuiper Verzekeringen", _KU, "geb_evenementen", "gedekt",
      "Deelname aan regelmatigheids- en behendigheidsritten als onderdeel van een officiële, professioneel georganiseerde regelmatigheidsrally is gedekt",
      v="regelmatigheidsrally's (geen snelheid)"),
    F("Kuiper Verzekeringen", _KU, "waa_taxatie", "gedekt", "het klassieke motorrijtuig is getaxeerd, dan ontvangt u de taxatiewaarde",
      lv=VC, v="taxatiewaarde"),
    F("Kuiper Verzekeringen", _KU, "waa_taxatie_geldigheid", "voorwaardelijk", "Het taxatierapport is maximaal 36 maanden geldig",
      v="3 jaar"),
    F("Kuiper Verzekeringen", _KU, "dek_diefstal", "gedekt",
      "Schade door (een poging) tot inbraak is verzekerd en diefstal uit het klassieke motorrijtuig ook", lv=BC, v="ja"),
    F("Kuiper Verzekeringen", _KU, "dek_diefstal", "gedekt", "Als uw klassieke motorrijtuig gestolen wordt", lv=VC, v="taxatiewaarde"),
    F("Kuiper Verzekeringen", _KUP, "dek_pechhulp", "gedekt",
      "We vergoeden pechhulp, waaronder het slepen en vervoer van het motorrijtuig naar huis na pech of een ongeval", v="ja", veh="auto"),
    F("Kuiper Verzekeringen", _KU, "er_standaard", "voorwaardelijk",
      "Bij schade aan uw klassieke motorrijtuig is het eigen risico minimaal € 150 per gebeurtenis", lv=VC, v="min. € 150", n=150),
    F("Kuiper Verzekeringen", _KU, "er_standaard", "gedekt",
      "Voor schade die valt onder de dekking voor Wettelijke Aansprakelijkheid (WA), Beperkt Casco en Hulpverlening geldt geen eigen risico",
      lv=BC, v="geen", n=0),
]

# ---------------------------------------------------------------- TVM
_T, _TP = "https://verzekeringskaarten.nl/tvm/oldtimerverzekering.pdf", "https://www.tvm.nl/verzekeringen/oldtimerverzekering"
TVM = [
    F("TVM", _TP, "acc_min_voertuigleeftijd", "voorwaardelijk", "Uw auto geldt als oldtimer vanaf 25 jaar", v="25 jaar"),
    F("TVM", _T, "geb_km_beperking", "voorwaardelijk",
      "Ook geldt er een maximum aantal kilometers dat u per jaar mag rijden. Dat is afhankelijk van de leeftijd van uw oldtimer",
      v="maximum, afhankelijk van leeftijd"),
    F("TVM", _TP, "geb_evenementen", "gedekt", "rally’s en clubritten zijn verzekerd, zolang er geen snelheidselement is",
      v="rally's en clubritten (geen snelheid)"),
    F("TVM", _T, "waa_taxatie", "gedekt", "Als er een geldig taxatierapport is afgegeven, vergoeden wij de getaxeerde waarde", lv=BC,
      v="taxatiewaarde"),
    F("TVM", _T, "waa_taxatie", "gedekt", "Als er een geldig taxatierapport is afgegeven, vergoeden wij de getaxeerde waarde", lv=VC,
      v="taxatiewaarde"),
    F("TVM", _T, "waa_taxatie_geldigheid", "voorwaardelijk", "Een taxatierapport mag maximaal 3 jaar oud zijn", v="3 jaar"),
    F("TVM", _T, "dek_diefstal", "gedekt", "Bij diefstal en total loss van de oldtimer krijgt u een schadevergoeding", lv=BC, v="ja"),
    F("TVM", _T, "dek_diefstal", "gedekt", "Bij diefstal en total loss van de oldtimer krijgt u een schadevergoeding", lv=VC, v="ja"),
    F("TVM", _T, "dek_pechhulp", "voorwaardelijk", "Als u uw oldtimer Volledig casco heeft verzekerd, heeft u ook een pechhulp dekking",
      lv=VC, v="alleen buitenland"),
    F("TVM", _T, "er_standaard", "voorwaardelijk", "Heeft u een Beperkt cascodekking, dan is het eigen risico € 135", lv=BC, v="€ 135", n=135),
    F("TVM", _T, "er_standaard", "voorwaardelijk", "dan heeft u de keuze uit een eigen risico variërend tussen € 135 en € 900", lv=VC,
      v="keuze € 135 – € 900"),
]

# ---------------------------------------------------------------- GIO
_GW, _GC = "https://gio.eu/storage/240/gio-klassieker-wa.pdf", "https://gio.eu/storage/242/gio-klassieker-wa-casco.pdf"
_GP, _GM = "https://gio.eu/verzekeringen/auto", "https://gio.eu/verzekeringen/motor"
GIO = [
    F("GIO", _GP, "acc_min_voertuigleeftijd", "voorwaardelijk", "in de basis geldt dat een voertuig minimaal 20 jaar of ouder moet zijn",
      v="20 jaar (soms jonger)", veh="auto"),
    F("GIO", _GW, "acc_dagelijks_gebruik", "voorwaardelijk", "tarief dan geldt deze beperking niet",
      v="alleen met 20.000 km-tarief (auto)", e="Standaard niet bedoeld voor dagelijks gebruik; met het 20.000 km-tarief vervalt die beperking.", veh="auto"),
    F("GIO", _GW, "geb_buitenland", "gedekt", "Je bent verzekerd in de landen die op je Internationale Motorrijtuigverzekeringskaart (de groene kaart) staan",
      v="groene-kaartlanden", veh="auto"),
    F("GIO", _GP, "geb_evenementen", "gedekt", "tijdens een deelnemen aan een rally of toertocht gedekt", v="rally's en toertochten (geen snelheid)", veh="auto"),
    F("GIO", _GC, "waa_taxatie", "gedekt", "klassieker is getaxeerd, dan ontvang je de taxatiewaarde", lv=VC, v="taxatiewaarde", veh="auto"),
    F("GIO", _GC, "waa_taxatie_geldigheid", "voorwaardelijk", "Een taxatierapport mag maximaal 36 maanden oud zijn", v="3 jaar", veh="auto"),
    F("GIO", _GW, "dek_diefstal", "uitgesloten", "Diefstal of total loss Niet verzekerd", lv=WA, veh="auto"),
    F("GIO", _GC, "dek_diefstal", "gedekt", "Als jouw klassieker is gestolen of door een andere gedekt voorval total loss is", lv=VC,
      v="taxatiewaarde", veh="auto"),
    F("GIO", _GM, "col_meerdere_voertuigen", "gedekt", "Alle klassiekers in een GIO Collectie Polis", v="collectiepolis"),
]

# ---------------------------------------------------------------- ANWB en Unigarant (zelfde productlijn)
_N, _NP = "https://verzekeringskaarten.nl/anwb/oldtimerauto.pdf", "https://www.anwb.nl/verzekeringen/oldtimerverzekering/auto"
ANWB = [
    F("ANWB", _N, "acc_min_voertuigleeftijd", "voorwaardelijk",
      "Dit is een auto ouder dan 25 jaar (benzine) of een auto van 40 jaar of ouder (lpg of diesel)", v="25 jaar (benzine), 40 (diesel/lpg)", veh="auto"),
    F("ANWB", _N, "acc_dagelijks_gebruik", "uitgesloten", "Naast je oldtimer moet je een auto voor dagelijks gebruik hebben",
      v="nee; andere auto verplicht", veh="auto"),
    F("ANWB", _N, "geb_km_beperking", "voorwaardelijk", "Je kunt kiezen voor de categorie t/m 5.000 of t/m 7.500 kilometer per jaar",
      v="5.000 of 7.500 km", veh="auto"),
    F("ANWB", _N, "geb_buitenland", "gedekt", "bent verzekerd in Europa, Israël, Marokko, Tunesië en Turkije",
      v="Europa, Israël, Marokko, Tunesië, Turkije", veh="auto"),
    F("ANWB", _N, "geb_evenementen", "gedekt",
      "De oldtimer ook verzekerd is wanneer het deelneemt aan toer- en regelmatigheids- of behendigheidswedstrijden",
      v="toer-/regelmatigheidsritten tot gem. 50 km/u", veh="auto"),
    F("ANWB", _N, "waa_taxatie", "gedekt", "Bij diefstal of totaal verlies van uw oldtimer vergoeden wij de taxatiewaarde", lv=VC,
      v="taxatiewaarde", veh="auto"),
    F("ANWB", _N, "waa_taxatie_geldigheid", "voorwaardelijk", "Het taxatierapport is 3 jaar geldig", v="3 jaar", veh="auto"),
    F("ANWB", _N, "dek_diefstal", "gedekt", "Diefstal en totaal verlies vallen beiden onder de Casco dekking", lv=VC, v="taxatiewaarde",
      veh="auto"),
    F("ANWB", _N, "dek_pechhulp", "aanvullende_clausule", "Verzekerd is hulp langs de weg als gevolg van pech in het buitenland",
      v="keuze, buitenland, max. € 200", veh="auto"),
    F("ANWB", _NP, "er_standaard", "voorwaardelijk", "Het eigen risico bij schade is € 150,-", lv=VC, v="€ 150", n=150, veh="auto"),
    F("ANWB", _N, "er_standaard", "gedekt", "Bij Wettelijke Aansprakelijkheid heeft u geen eigen risico", lv=WA, v="geen", n=0, veh="auto"),
]
_UG, _UGP = "https://verzekeringskaarten.nl/unigarant/oldtimerauto.pdf", "https://www.unigarant.nl/verzekeringen/oldtimerverzekering/"
UNIGARANT = [
    F("Unigarant", _UG, "acc_min_voertuigleeftijd", "voorwaardelijk",
      "Dit is een auto van 25 jaar of ouder (benzine) of een auto van 40 jaar of ouder (lpg of diesel)", v="25 jaar (benzine), 40 (diesel/lpg)",
      veh="auto"),
    F("Unigarant", _UG, "acc_dagelijks_gebruik", "uitgesloten", "Naast uw oldtimer moet u een auto voor dagelijks gebruik hebben",
      v="nee; andere auto verplicht", veh="auto"),
    F("Unigarant", _UG, "geb_km_beperking", "voorwaardelijk", "U kunt kiezen voor de categorie t/m 5.000 of t/m 7.500 kilometer per jaar",
      v="5.000 of 7.500 km", veh="auto"),
    F("Unigarant", _UG, "geb_buitenland", "gedekt", "U bent verzekerd in Europa, Israël, Marokko, Tunesië en Turkije",
      v="Europa, Israël, Marokko, Tunesië, Turkije", veh="auto"),
    F("Unigarant", _UG, "geb_evenementen", "gedekt",
      "De oldtimer ook verzekerd is wanneer het deelneemt aan toer- en regelmatigheids- of behendigheidswedstrijden",
      v="toer-/regelmatigheidsritten tot gem. 50 km/u", veh="auto"),
    F("Unigarant", _UG, "waa_taxatie", "gedekt", "Bij diefstal of totaal verlies van uw oldtimer vergoeden wij de taxatiewaarde", lv=VC,
      v="taxatiewaarde", veh="auto"),
    F("Unigarant", _UG, "waa_taxatie_geldigheid", "voorwaardelijk", "Het taxatierapport is 3 jaar geldig", v="3 jaar", veh="auto"),
    F("Unigarant", _UG, "dek_diefstal", "gedekt", "Diefstal en totaal verlies vallen beide onder de Volledig Cascodekking", lv=VC,
      v="taxatiewaarde", veh="auto"),
    F("Unigarant", _UG, "dek_pechhulp", "aanvullende_clausule", "Verzekerd is hulp langs de weg als gevolg van pech in het buitenland",
      v="keuze, buitenland", veh="auto"),
    F("Unigarant", _UGP, "er_standaard", "voorwaardelijk", "Er is een standaard eigen risico van € 150,- bij iedere schade", lv=VC,
      v="€ 150", n=150, veh="auto"),
    F("Unigarant", _UG, "er_standaard", "gedekt", "Bij Wettelijke Aansprakelijkheid heeft u geen eigen risico", lv=WA, v="geen", n=0,
      veh="auto"),
]

# ---------------------------------------------------------------- Nationale-Nederlanden (productpagina)
_NN = "https://www.nn.nl/Particulier/Verzekeren/Oldtimerverzekering.htm"
NN = [
    F("Nationale-Nederlanden", _NN, "acc_min_voertuigleeftijd", "voorwaardelijk", "Jouw oldtimer minimaal 26 jaar oud is", v="26 jaar"),
    F("Nationale-Nederlanden", _NN, "geb_km_beperking", "voorwaardelijk", "Je minder dan 7.500 kilometer per jaar rijdt met je oldtimer",
      v="minder dan 7.500 km"),
    F("Nationale-Nederlanden", _NN, "acc_dagelijks_gebruik", "uitgesloten", "Je de oldtimer niet gebruikt voor woon-werkverkeer",
      v="nee, geen woon-werkverkeer"),
    F("Nationale-Nederlanden", _NN, "waa_taxatie", "gedekt", "Jouw oldtimer is tot drie jaar na de taxatiedatum verzekerd voor de taxatiewaarde",
      lv=VC, v="taxatiewaarde"),
    F("Nationale-Nederlanden", _NN, "waa_taxatie_geldigheid", "voorwaardelijk",
      "Jouw oldtimer is tot drie jaar na de taxatiedatum verzekerd voor de taxatiewaarde", v="3 jaar"),
    F("Nationale-Nederlanden", _NN, "dek_diefstal", "gedekt",
      "Schade aan jouw eigen auto door diefstal, ruitbreuk, brand, botsing met dieren, storm, hagel en joyriding", lv=VC, v="ja"),
    F("Nationale-Nederlanden", _NN, "er_standaard", "voorwaardelijk", "Bij de dekking WA Casco is het eigen risico standaard € 150",
      lv=VC, v="€ 150 (keuze tot € 1.000)", n=150),
]

# ---------------------------------------------------------------- Interpolis (via Rabobank)
_I = "https://verzekeringskaarten.nl/interpolis/interpolis-oldtimerverzekering-aiep-20.pdf"
_IP = "https://www.rabobank.nl/particulieren/verzekering/oldtimerverzekering"
INTERPOLIS = [
    F("Interpolis", _IP, "acc_min_voertuigleeftijd", "voorwaardelijk", "De auto, motor of bromfiets is minimaal 25 jaar oud",
      v="25 jaar (35 bij bestuurder onder 27)"),
    F("Interpolis", _IP, "geb_km_beperking", "voorwaardelijk", "Je rijdt maximaal 7.500 kilometer per jaar", v="max. 7.500 km"),
    F("Interpolis", _I, "geb_buitenland", "gedekt", "Uw oldtimer is verzekerd in heel Europa, Aziatisch Turkije, Marokko en Tunesië",
      v="Europa, Turkije, Marokko, Tunesië"),
    F("Interpolis", _I, "waa_taxatie", "gedekt", "Met Beperkt Casco of Volledig Casco krijgt u bij een geldig taxatierapport de getaxeerde",
      lv=BC, v="taxatiewaarde"),
    F("Interpolis", _I, "waa_taxatie", "gedekt", "Met Beperkt Casco of Volledig Casco krijgt u bij een geldig taxatierapport de getaxeerde",
      lv=VC, v="taxatiewaarde"),
    F("Interpolis", _I, "waa_taxatie_geldigheid", "voorwaardelijk", "Een geldig taxatierapport is een rapport dat maximaal 3 jaar oud is",
      v="3 jaar"),
    F("Interpolis", _I, "dek_diefstal", "gedekt", "Met Beperkt Casco of Volledig Casco krijgt u bij een geldig taxatierapport de getaxeerde",
      lv=BC, v="taxatiewaarde"),
    F("Interpolis", _I, "dek_diefstal", "gedekt", "Met Beperkt Casco of Volledig Casco krijgt u bij een geldig taxatierapport de getaxeerde",
      lv=VC, v="taxatiewaarde"),
    F("Interpolis", _I, "dek_pechhulp", "aanvullende_clausule", "Met Pechhulp Nederland en/of Pechhulp Buitenland is hulp bij pech verzekerd",
      v="keuze: NL en/of buitenland"),
]

# ---------------------------------------------------------------- De Goudse
_GOB = "https://verzekeringskaarten.nl/goudse/klassieke-autoverzekering-beperkt-casco.pdf"
_GOV = "https://verzekeringskaarten.nl/goudse/klassieke-autoverzekering-casco-dekking.pdf"
GOUDSE = [
    F("De Goudse", _GOB, "acc_min_voertuigleeftijd", "voorwaardelijk", "De klassieke auto moet minimaal 25 jaar oud zijn", v="25 jaar"),
    F("De Goudse", _GOB, "geb_km_beperking", "voorwaardelijk", "Er geldt een maximum van 7.500 km per jaar", v="max. 7.500 km"),
    F("De Goudse", _GOB, "acc_dagelijks_gebruik", "uitgesloten", "hobbymatige en recreatieve doeleinden komen niet voor acceptatie in aanmerking",
      v="nee, alleen hobbymatig"),
    F("De Goudse", _GOB, "waa_taxatie", "gedekt", "Bij diefstal of total loss krijg je de taxatiewaarde", lv=BC, v="taxatiewaarde"),
    F("De Goudse", _GOV, "waa_taxatie", "gedekt", "Bij diefstal of total loss krijg je de taxatiewaarde", lv=VC, v="taxatiewaarde"),
    F("De Goudse", _GOB, "waa_taxatie_geldigheid", "voorwaardelijk", "De taxatiewaarde geldt als het taxatierapport maximaal 3 jaar oud is",
      v="3 jaar"),
    F("De Goudse", _GOB, "dek_diefstal", "gedekt", "Schade door diefstal, een poging tot diefstal of inbraak is verzekerd", lv=BC, v="taxatiewaarde"),
    F("De Goudse", _GOV, "dek_diefstal", "gedekt", "Bij diefstal of total loss krijg je de taxatiewaarde", lv=VC, v="taxatiewaarde"),
    F("De Goudse", _GOB, "dek_pechhulp", "uitgesloten", "Pechhulp Niet verzekerd", lv=BC),
    F("De Goudse", _GOV, "dek_pechhulp", "voorwaardelijk", "Pechhulp in het buitenland is (beperkt) standaard meeverzekerd", lv=VC,
      v="buitenland, beperkt"),
    F("De Goudse", _GOB, "er_standaard", "voorwaardelijk", "Het standaard eigen risico is € 150,- per gebeurtenis", v="€ 150", n=150),
]

# ---------------------------------------------------------------- ZLM
_Z = "https://verzekeringskaarten.nl/zlm-verzekeringen/oldtimerverzekering.pdf"
ZLM = [
    F("ZLM", _Z, "acc_min_voertuigleeftijd", "voorwaardelijk", "Deze verzekering vergoedt schade door of aan uw oldtimer van 25 jaar of ouder",
      v="25 jaar"),
    F("ZLM", _Z, "acc_dagelijks_gebruik", "uitgesloten", "Het moet gaan om een auto of motor die u niet dagelijks gebruikt", v="nee"),
    F("ZLM", _Z, "geb_km_beperking", "voorwaardelijk", "niet meer dan 7500 kilometer per jaar rijdt met uw oldtimer", v="max. 7.500 km"),
    F("ZLM", _Z, "geb_buitenland", "gedekt", "U bent verzekerd in Europa, Israël, Marokko, Tunesië en Turkije",
      v="Europa, Israël, Marokko, Tunesië, Turkije"),
    F("ZLM", _Z, "waa_taxatie", "gedekt", "Bij diefstal of total loss krijgt u de taxatiewaarde", lv=VC, v="taxatiewaarde"),
    F("ZLM", _Z, "waa_taxatie_geldigheid", "voorwaardelijk", "Een taxatierapport mag maximaal 3 jaar oud zijn, anders gaan wij uit van de dagwaarde",
      v="3 jaar"),
    F("ZLM", _Z, "dek_diefstal", "gedekt", "Diefstal en total loss vallen onder de Casco-dekking", lv=VC, v="taxatiewaarde"),
    F("ZLM", _Z, "dek_pechhulp", "gedekt", "Deze dekking biedt hulp bij pech onderweg met uw oldtimer. Dit valt onder de Casco-dekking", lv=VC,
      v="ja, bij casco"),
    F("ZLM", _Z, "er_standaard", "voorwaardelijk", "Het eigen risico is € 135,- per gebeurtenis", lv=VC,
      v="€ 135 (vervalt bij aangesloten hersteller)", n=135),
]

# ---------------------------------------------------------------- De Zeeuwse
_ZE = "https://verzekeringskaarten.nl/dezeeuwse/"
_ZW, _ZB = _ZE + "klassieke-autoverzekering.pdf", _ZE + "de-zeeuwse-klassieke-autoverzekering-beperkt-casco.pdf"
_ZV, _ZP = _ZE + "de-zeeuwse-klassieke-autoverzekering-casco-dekking.pdf", "https://www.dezeeuwse.nl/particulier/mijn-vervoer/klassieke-auto"
ZEEUWSE = [
    F("De Zeeuwse", _ZW, "acc_min_voertuigleeftijd", "voorwaardelijk", "De klassieke auto moet minimaal 25 jaar oud zijn", v="25 jaar"),
    F("De Zeeuwse", _ZW, "geb_km_beperking", "voorwaardelijk", "Er geldt een maximum van 7.500 km per jaar", v="max. 7.500 km"),
    F("De Zeeuwse", _ZW, "acc_dagelijks_gebruik", "uitgesloten", "hobbymatige en recreatieve doeleinden komen niet voor acceptatie in aanmerking",
      v="nee, alleen hobbymatig"),
    F("De Zeeuwse", _ZW, "dek_diefstal", "uitgesloten", "Diefstal of total loss Niet verzekerd", lv=WA),
    F("De Zeeuwse", _ZB, "dek_diefstal", "gedekt", "Bij diefstal of total loss krijgt u de taxatiewaarde", lv=BC, v="taxatiewaarde"),
    F("De Zeeuwse", _ZV, "dek_diefstal", "gedekt", "Bij diefstal of total loss krijg je de taxatiewaarde", lv=VC, v="taxatiewaarde"),
    F("De Zeeuwse", _ZB, "waa_taxatie", "gedekt", "Bij diefstal of total loss krijgt u de taxatiewaarde", lv=BC, v="taxatiewaarde"),
    F("De Zeeuwse", _ZV, "waa_taxatie", "gedekt", "Bij diefstal of total loss krijg je de taxatiewaarde", lv=VC, v="taxatiewaarde"),
    F("De Zeeuwse", _ZB, "waa_taxatie_geldigheid", "voorwaardelijk", "Een taxatierapport mag maximaal 3 jaar oud zijn", v="3 jaar"),
    F("De Zeeuwse", _ZW, "dek_pechhulp", "uitgesloten", "Pechhulp Niet verzekerd", lv=WA),
    F("De Zeeuwse", _ZV, "dek_pechhulp", "voorwaardelijk", "Pechhulp in het buitenland is (beperkt) standaard meeverzekerd", lv=VC,
      v="buitenland, beperkt"),
    F("De Zeeuwse", _ZB, "er_standaard", "voorwaardelijk", "Het standaard eigen risico is € 150,- per gebeurtenis", lv=BC, v="€ 150", n=150),
    F("De Zeeuwse", _ZP, "er_standaard", "gedekt", "WA-dekking: geen eigen risico", lv=WA, v="geen", n=0),
]

# ---------------------------------------------------------------- VvAA
VVAA = [
    F("VvAA", "https://www.vvaa.nl/verzekeringen/oldtimerverzekering", "dek_pechhulp", "gedekt",
      "Je ontvangt hulpverlening in Nederland als je oldtimer om wat voor reden dan ook uitvalt", v="NL standaard, Europa als keuze"),
]

# ---------------------------------------------------------------- Alpina (tussenpersoon; algemene productinformatie)
_AL = "https://www.alpina.nl/oldtimerverzekering/"
ALPINA = [
    F("Alpina", _AL, "acc_min_voertuigleeftijd", "voorwaardelijk", "Bij Alpina kun je je oldtimer al verzekeren zodra de auto 25 jaar of ouder is",
      v="25 jaar (soms vanaf 10)", veh="auto"),
    F("Alpina", _AL, "geb_km_beperking", "voorwaardelijk", "Gebruik 5000 en 7500 kilometer per jaar mogelijk", v="5.000 of 7.500 km", veh="auto"),
    F("Alpina", _AL, "acc_dagelijks_gebruik", "uitgesloten",
      "Daarnaast moet er naast de oldtimer een andere auto aanwezig zijn die voor het dagelijks verkeer wordt ingezet", v="nee; andere auto verplicht", veh="auto"),
    F("Alpina", _AL, "waa_taxatie", "gedekt", "Verzekeren op basis van een taxatierapport is mogelijk", v="taxatiewaarde mogelijk"),
]

# ---------------------------------------------------------------- Avéro Achmea (polisvoorwaarden 2025)
_AV = "https://averoachmea.nl/-/media/files/zakelijk/voorwaarden-poz/voorwaarden-2025/voorwaarden-oldtimer-wa-beperkt-casco---old-bv-50-251.pdf"
AVERO = [
    F("Avéro Achmea", _AV, "geb_km_beperking", "voorwaardelijk", "De oldtimer gaat meer dan 7.500 km per jaar rijden",
      v="max. 7.500 km (meer melden)"),
    F("Avéro Achmea", _AV, "geb_buitenland", "gedekt", "In alle landen op de groene kaart. Volgens de wetten en regels van dat land",
      v="groene-kaartlanden"),
    F("Avéro Achmea", _AV, "dek_diefstal", "gedekt", "U bent verzekerd voor schade aan uw oldtimer door brand, storm, natuur, diefstal en inbraak",
      lv=BC, v="ja"),
    F("Avéro Achmea", _AV, "waa_taxatie", "gedekt", "We betalen dan de waarde die staat in het taxatierapport", lv=BC, v="taxatiewaarde"),
    F("Avéro Achmea", _AV, "waa_taxatie_geldigheid", "voorwaardelijk", "Het rapport is maximaal 3 jaar oud", v="3 jaar"),
]

# ---------------------------------------------------------------- Hagerty (VK, Aviva-polis)
_HG, _HGP = "https://hagerty.co.uk/wp-content/uploads/2026/07/Aviva-IPID-May-2026-FINAL.pdf", "https://www.hagerty.co.uk/insurance/classic-car-insurance/"
HAGERTY = [
    F("Hagerty", _HGP, "acc_min_voertuigleeftijd", "voorwaardelijk", "we define a classic car as a vehicle over 15 years old", v="15 jaar"),
    F("Hagerty", _HG, "geb_buitenland", "gedekt", "The United Kingdom and the European Union, as defined in the policy wording", v="VK en EU"),
    F("Hagerty", _HG, "geb_evenementen", "gedekt", "we will cover an insured vehicle while you are taking part in an officially organised rally on the public highway",
      v="officiële rally's op de openbare weg"),
    F("Hagerty", _HGP, "waa_taxatie", "gedekt", "In the event of a covered total loss, you will be paid your vehicle’s full agreed value",
      v="vooraf afgesproken waarde"),
    F("Hagerty", _HGP, "dek_pechhulp", "gedekt", "Breakdown and recovery assistance from the RAC is included with our classic car insurance policies",
      v="VK en Europa standaard (RAC)"),
    F("Hagerty", _HGP, "col_meerdere_voertuigen", "gedekt", "get cover for up to six classic cars online today", v="tot 6 auto's online"),
]

# ================================================================ youngtimer en sportauto (alleen teamleider)
_KY = "https://www.knac.nl/youngtimer-verzekering/"
_VJY = "https://www.veenstradejong.nl/youngtimer-verzekering/"
_HY = "https://www.youngtimer-verzekering.nl/"
_PY = "https://www.porsche.com/netherlands/nl/service/financielediensten/verzekering/youngtimer-classic/"
_PS = "https://www.porsche.com/netherlands/nl/service/financielediensten/verzekering/"
YOUNGTIMER = [
    F("KNAC", _KY, "acc_min_leeftijd_bestuurder", "voorwaardelijk", "De bestuurder(s) moet(en) ouder dan 25 jaar zijn", v="ouder dan 25 jaar",
      seg="youngtimer"),
    F("KNAC", _KY, "geb_km_beperking", "voorwaardelijk", "Alleen hobbymatig gebruik (max. 12.000 kilometer per jaar)",
      v="7.500 of 12.000 km", seg="youngtimer"),
    F("KNAC", _KY, "acc_dagelijks_gebruik", "uitgesloten", "Wij verzekeren geen youngtimers op onze youngtimer verzekering die dagelijks worden gebruikt",
      v="nee", seg="youngtimer"),
    F("KNAC", _KY, "geb_evenementen", "gedekt", "Deelname aan puzzelritten en regelmatigheidsritten is verzekerd",
      v="puzzel- en regelmatigheidsritten", seg="youngtimer"),
    F("KNAC", _KY, "er_standaard", "voorwaardelijk", "minus uw eigen risico van € 350", lv=VC, v="€ 350 (af te kopen)", n=350,
      seg="youngtimer"),
    F("KNAC", _KY, "waa_dagwaarde", "voorwaardelijk", "Bij een schade krijgt u maximaal de dagwaarde van de auto uitgekeerd",
      v="dagwaarde (aanschafwaarde mogelijk)", seg="youngtimer"),
    F("Veenstra & de Jong", _VJY, "acc_min_voertuigleeftijd", "voorwaardelijk",
      "Voor onze youngtimerverzekering geldt dat de auto meestal tussen de 25 en 40 jaar oud is", v="meestal 25 – 40 jaar", seg="youngtimer"),
    F("Veenstra & de Jong", _VJY, "acc_dagelijks_gebruik", "uitgesloten", "Daarnaast moet er een andere auto beschikbaar zijn voor dagelijks gebruik",
      v="nee; andere auto verplicht", seg="youngtimer"),
    F("Veenstra & de Jong", _VJY, "waa_taxatie", "gedekt", "Met een youngtimerverzekering wordt de auto verzekerd op basis van de getaxeerde waarde",
      v="taxatiewaarde", seg="youngtimer"),
    F("Univé", "https://www.unive.nl/autoverzekering/youngtimer-autoverzekering", "acc_min_voertuigleeftijd", "voorwaardelijk",
      "Bij Univé bieden we geen speciale youngtimerverzekering aan", v="geen apart product (gewone autoverzekering)", seg="youngtimer"),
    F("Howden", _HY + "goedkope-oldtimerverzekering", "acc_min_voertuigleeftijd", "voorwaardelijk",
      "Wij bieden mogelijkheden voor auto’s vanaf 8 jaar oud", v="vanaf 8 jaar", seg="youngtimer"),
    F("Howden", _HY + "semi-oldtimer-verzekering", "geb_km_beperking", "voorwaardelijk",
      "vanaf 3.000 kilometer per jaar tot en met 7.500 kilometer per jaar", v="3.000 – 7.500 km (of 20.000 km dagelijks)", seg="youngtimer"),
    F("Howden", _HY + "verzekeringen/youngtimers-dagelijks-gebruik", "acc_dagelijks_gebruik", "gedekt",
      "Deze youngtimer verzekering is bedoeld voor de dagelijkse rijder", v="ja, aparte variant", seg="youngtimer"),
    F("Howden", _HY + "semi-oldtimer-verzekering", "waa_taxatie", "gedekt", "semi-oldtimer Allrisk op basis van taxatiewaarde verzekeren", lv=VC,
      v="taxatiewaarde", seg="youngtimer"),
    F("Porsche Verzekeringen", _PY, "waa_totaal_verlies", "gedekt", "ontvangt u de dagwaarde van uw Porsche +10%",
      v="dagwaarde + 10% (eerste jaar)", seg="youngtimer"),
    F("Porsche Verzekeringen", _PY, "er_standaard", "gedekt", "Bovendien geldt er geen eigen risico", v="geen", n=0, seg="youngtimer"),
]
SPORTAUTO = [
    F("Howden", "https://www.sportwagen-verzekering.nl/verzekeringen/categorie/sportwagens", "acc_min_voertuigleeftijd", "voorwaardelijk",
      "Onze sportwagen verzekeringen zijn ook beschikbaar voor auto’s ouder dan 10 jaar, dan moet echter de taxatiewaarde minimaal € 35.000,- bedragen",
      v="ook ouder dan 10 jaar bij waarde vanaf € 35.000", seg="sportauto"),
    F("Porsche Verzekeringen", _PS, "er_standaard", "voorwaardelijk", "Eigen risico €250,- bij herstel door Porsche Centrum", v="€ 250 (Essence)",
      n=250, seg="sportauto"),
    F("Porsche Verzekeringen", _PS, "waa_totaal_verlies", "gedekt", "Geen eigen risico bij totaalverlies", v="geen eigen risico bij totaalverlies",
      seg="sportauto"),
]

# ---------------------------------------------------------------- circuit en evenementen (polisvoorwaarden)
_VTR = "https://www.vetera-oldtimerverzekeringen.nl/assets/uploads/documents/Voorwaarden-Vetera-Oldtimerverzekering-VTR-2.2.pdf"
EVENTS = [
    F("Vetera", _VTR, "geb_circuit", "gedekt",
      "waarbij geheel of gedeeltelijk wordt gereden op een circuit of een hiervoor geschikt gemaakt tracé, zijn verzekerd",
      v="club-/merkevenementen, ook (deels) op circuit",
      e="Polisvoorwaarden VTR 2.2, art. 3.2.1. Ook vergoeding van inschrijfgeld tot € 7.500 als u door schade niet kunt deelnemen."),
    F("Kuiper Verzekeringen", _KU, "geb_circuit", "uitgesloten",
      "niet verzekerd is het rijden op circuits en/of evenementen waarbij het snelheidselement voor enig deel een rol speelt", v="niet verzekerd"),
    F("KNAC", _KY, "geb_circuit", "uitgesloten", "Deelname aan snelheidsritten, wedstrijden of rijden op circuits valt niet onder de dekking",
      v="niet verzekerd", seg="youngtimer"),
]

# ================================================================ uitbreiding: meer kenmerken per aanbieder
_VAR = "https://www.vetera-oldtimerverzekeringen.nl/oldtimer-all-risk-verzekeren/"
VETERA_2 = [
    F("Vetera", _VW, "dek_wa", "gedekt",
      "Het verzekerd bedrag voor materiële schade is € 5.000.000,- en het verzekerd bedrag voor letselschade is € 6.450.000,-",
      v="€ 5 mln materieel, € 6,45 mln letsel"),
    F("Vetera", _VW, "dek_brand", "uitgesloten", "Schade door bijvoorbeeld brand of natuur aan uw oldtimer is niet verzekerd", lv=WA),
    F("Vetera", _VB, "dek_brand", "gedekt",
      "Schade door bijvoorbeeld brand, blikseminslag, ontploffing, kortsluiting en zelfontbranding is verzekerd", lv=BD, v="ja"),
    F("Vetera", _VC, "dek_brand", "gedekt", "brand, blikseminslag, ontploffing, kortsluiting en zelfontbranding is verzekerd", lv=VC, v="ja"),
    F("Vetera", _VW, "dek_storm", "uitgesloten", "Schade door bijvoorbeeld brand of natuur aan uw oldtimer is niet verzekerd", lv=WA),
    F("Vetera", _VW, "dek_ruitbreuk", "uitgesloten", "Ruitbreuk is niet verzekerd", lv=WA),
    F("Vetera", _VB, "dek_ruitbreuk", "uitgesloten", "Ruitbreuk is niet verzekerd", lv=BD),
    F("Vetera", _VC, "dek_ruitbreuk", "gedekt", "Schade aan glazen ruiten of een glazen dakdeel van uw oldtimer is verzekerd", lv=VC, v="ja"),
    F("Vetera", _VW, "dek_ongevallen_inzittenden", "aanvullende_clausule",
      "Deze dekking keert eenmalig een bedrag uit bij blijvende invaliditeit of overlijden door een ongeval", v="keuzedekking"),
    F("Vetera", _VW, "dek_schade_inzittenden", "aanvullende_clausule",
      "Dekking voor u en uw medepassagiers tegen lichamelijke en materiële schade na een ongeluk", v="keuze, max. € 1 mln"),
    F("Vetera", _VC, "acc_stalling", "voorwaardelijk",
      "Om voor diefstal, verduistering, joy-riding en inbraak verzekerd te zijn vragen wij uw oldtimer goed te beveiligen",
      v="beveiligingseis volgens polis (naar waarde)"),
    F("Vetera", _VW, "geb_zakelijk", "uitgesloten",
      "Blijkt bij schade dat u de oldtimer gebruikt voor dagelijks vervoer of zakelijke doeleinden, dan is er geen dekking", v="nee"),
    F("Vetera", _VAR, "waa_dagwaarde", "gedekt", "Dan is taxatie niet verplicht en kunt u uw oldtimer verzekeren tegen de dagwaarde",
      v="dagwaarde tot € 15.000 zonder taxatie"),
    F("Vetera", _VB, "waa_totaal_verlies", "gedekt", "Bij total loss kunt u het wrak terugkrijgen", lv=BD, v="taxatiewaarde, wrak terug"),
    F("Vetera", _VC, "waa_totaal_verlies", "gedekt", "Bij total loss kunt u het wrak terugkrijgen", lv=VC, v="taxatiewaarde, wrak terug"),
    F("Vetera", _VB, "waa_indexatie", "gedekt", "met een maximum van 15% boven de getaxeerde waarde", lv=BD, v="tot 15% overwaarde"),
    F("Vetera", _VC, "waa_indexatie", "gedekt", "met een maximum van 15% boven de getaxeerde", lv=VC, v="tot 15% overwaarde"),
]

ASR_2 = [
    F("ASR", _AA, "dek_wa", "gedekt", "bij letselschade: € 6.450.000; - bij schade aan spullen: € 2.500.000",
      v="€ 6,45 mln letsel, € 2,5 mln zaken", veh="auto"),
    F("ASR", _AA, "dek_brand", "gedekt", "Je bent verzekerd voor schade door bijvoorbeeld brand, hagel, bliksem, storm, overstroming", lv=VC,
      v="ja", veh="auto"),
    F("ASR", _AB, "dek_brand", "gedekt", "Je bent verzekerd voor schade door bijvoorbeeld brand, hagel, bliksem, storm, overstroming", lv=BC,
      v="ja", veh="auto"),
    F("ASR", _AA, "dek_storm", "gedekt", "brand, hagel, bliksem, storm, overstroming of aanrijding met een loslopend dier", lv=VC, v="ja",
      veh="auto"),
    F("ASR", _AB, "dek_storm", "gedekt", "brand, hagel, bliksem, storm, overstroming of aanrijding met een loslopend dier", lv=BC, v="ja",
      veh="auto"),
    F("ASR", _AA, "dek_ruitbreuk", "gedekt", "Je bent verzekerd voor het breken of barsten van de autoruit", lv=VC, v="ja", veh="auto"),
    F("ASR", _AB, "dek_ruitbreuk", "gedekt", "Je bent verzekerd voor het breken of barsten van de autoruit", lv=BC, v="ja", veh="auto"),
    F("ASR", _AA, "dek_volledig_casco", "gedekt", "Ook als het jouw eigen schuld is (bijvoorbeeld een aanrijding)", lv=VC,
      v="ook eigen schuld", veh="auto"),
    F("ASR", _AA, "dek_eigen_gebrek", "uitgesloten",
      "Je krijgt geen vergoeding voor schade aan je eigen oldtimer die ontstaat doordat je jouw oldtimer niet goed hebt (laten) onderhouden",
      lv=VC, veh="auto"),
    F("ASR", _AA, "dek_ongevallen_inzittenden", "aanvullende_clausule",
      "Ongevallen Inzittenden (keert een afgesproken bedrag uit aan getroffen inzittenden)", v="keuzedekking", veh="auto"),
    F("ASR", _AA, "dek_schade_inzittenden", "aanvullende_clausule",
      "Schade Inzittenden (vergoedt de werkelijke schade van inzittenden, tot maximaal € 1.000.000)", v="keuze, max. € 1 mln", veh="auto"),
    F("ASR", _AA, "dek_rechtsbijstand", "aanvullende_clausule",
      "Rechtsbijstand Motorrijtuigen (juridische hulp bij schade met je oldtimer in het verkeer)", v="keuzedekking", veh="auto"),
    F("ASR", _AA, "acc_stalling", "voorwaardelijk",
      "Staat de oldtimer niet gestald in een afgesloten gebouw, terwijl hij niet buitenshuis wordt gebruikt? Dan ben je niet verzekerd voor diefstal",
      lv=VC, v="afgesloten gebouw", veh="auto"),
    F("ASR", _AA, "acc_min_leeftijd_bestuurder", "voorwaardelijk",
      "Maar is de werkelijke bestuurder van de oldtimer jonger dan 24 jaar? Dan geldt er een extra eigen risico van € 250",
      v="24 jaar (jonger: € 250 extra eigen risico)", veh="auto"),
    F("ASR", _AA, "geb_zakelijk", "uitgesloten", "Of als je de oldtimer zakelijk gebruikt", v="nee", veh="auto"),
    F("ASR", _AA, "waa_totaal_verlies", "gedekt", "Bij total loss kun je het wrak terugkrijgen", lv=VC, v="taxatiewaarde, wrak terug",
      veh="auto"),
]

_KV = "https://www.knac.nl/wp-content/uploads/2026/05/Voorwaarden-KNAC-Classic-Car-OLD-KNC-05-26.pdf"
KNAC_2 = [
    F("KNAC", _KC, "dek_brand", "gedekt", "Schade door brand, storm, hagel, en natuurgeweld, zoals aardbeving", lv=VC, v="ja"),
    F("KNAC", _KW, "dek_brand", "uitgesloten", "Schade door brand of natuur Niet verzekerd", lv=WA),
    F("KNAC", _KC, "dek_storm", "gedekt", "Schade door brand, storm, hagel, en natuurgeweld, zoals aardbeving", lv=VC, v="ja"),
    F("KNAC", _KC, "dek_ruitbreuk", "gedekt", "Ruitbreuk als gevolg van breken of barsten is verzekerd", lv=VC, v="ja"),
    F("KNAC", _KW, "dek_ruitbreuk", "uitgesloten", "Ruitschade Niet verzekerd", lv=WA),
    F("KNAC", _KC, "dek_volledig_casco", "gedekt", "Schade aan uw oldtimer is verzekerd. Ook als de schade uw eigen schuld is", lv=VC,
      v="ook eigen schuld"),
    F("KNAC", _KV, "dek_vandalisme", "gedekt", "slippen en botsen. • Vandalisme", lv=VC, v="ja"),
    F("KNAC", _KV, "dek_eigen_gebrek", "uitgesloten", "Die bestaat uit de herstelkosten van gebreken, zoals slijtage, reparatie-, constructie- of materiaalfouten",
      lv=VC),
    F("KNAC", _KC, "dek_schade_inzittenden", "aanvullende_clausule",
      "Verzekerd is zaak- en personenschade van de bestuurder en inzittenden bij een verkeersongeval", v="keuze, € 400.000 of € 1 mln"),
    F("KNAC", _KC, "dek_ongevallen_inzittenden", "aanvullende_clausule",
      "Deze dekking geeft recht op een uitkering wanneer een inzittende ten gevolge van een ongeval met de auto", v="keuzedekking"),
    F("KNAC", _KW, "dek_rechtsbijstand", "aanvullende_clausule",
      "Verzekerd is het verhalen van schade door een ander aan u, uw oldtimer, verlies van inkomen", v="keuzedekking"),
    F("KNAC", _KC, "geb_zakelijk", "uitgesloten", "zakelijk gebruik, zoals rijles, verhuur of vervoer van personen en goederen", v="nee"),
    F("KNAC", _KC, "geb_circuit", "uitgesloten", "het rijden op een circuit", v="niet verzekerd"),
    F("KNAC", _KC, "acc_stalling", "voorwaardelijk", "afhankelijk van de vastgestelde waarde van de oldtimer beveiligingseisen gesteld",
      v="beveiligingseis naar waarde"),
]

_UV = "https://www.unive.nl/binaries/br/content/assets/particulier-sales/oldtimerverzekering/voorwaarden-unive-oldtimerverzekering.pdf"
_UBR = "Dit zijn schades veroorzaakt door brand, hagel, storm, bliksem, overstroming en aanrijding met dieren"
UNIVE_2 = [
    F("Univé", _U, "dek_brand", "gedekt", _UBR, lv=BC, v="ja"), F("Univé", _U, "dek_brand", "gedekt", _UBR, lv=VC, v="ja"),
    F("Univé", _U, "dek_storm", "gedekt", _UBR, lv=BC, v="ja"), F("Univé", _U, "dek_storm", "gedekt", _UBR, lv=VC, v="ja"),
    F("Univé", _U, "dek_ruitbreuk", "gedekt", "Dit is schade aan glazen ruiten of een glazen dakdeel en is gedekt op de Beperkt Casco en All Risk dekking",
      lv=BC, v="ja"),
    F("Univé", _U, "dek_ruitbreuk", "gedekt", "Dit is schade aan glazen ruiten of een glazen dakdeel en is gedekt op de Beperkt Casco en All Risk dekking",
      lv=VC, v="ja"),
    F("Univé", _U, "dek_vandalisme", "gedekt", "Schades door een verkeersongeval, door vandalisme, slippen of omvallen zijn gedekt op de All Risk dekking",
      lv=VC, v="ja"),
    F("Univé", _U, "dek_volledig_casco", "gedekt", "Schades door een verkeersongeval, door vandalisme, slippen of omvallen zijn gedekt op de All Risk dekking",
      lv=VC, v="ook eigen schuld"),
    F("Univé", _U, "dek_rechtsbijstand", "aanvullende_clausule", "Aanvulling met Rechtshulp of Inzittendenverzekering is mogelijk", v="keuzedekking"),
    F("Univé", _U, "dek_schade_inzittenden", "aanvullende_clausule", "Aanvulling met Rechtshulp of Inzittendenverzekering is mogelijk",
      v="keuzedekking"),
    F("Univé", _UV, "dek_ongevallen_inzittenden", "aanvullende_clausule",
      "Dit geldt als u een Inzittendenverzekering of een Ongevallenverzekering heeft", v="keuzedekking"),
    F("Univé", _U, "acc_stalling", "voorwaardelijk",
      "Een oldtimer auto met een taxatiewaarde van minstens € 20.000 moet een CCV goedgekeurde startonderbreker of een CCV goedgekeurde mechanische beveiliging hebben",
      v="vanaf € 20.000: CCV-beveiliging", veh="auto"),
    F("Univé", _U, "acc_stalling", "voorwaardelijk", "Een oldtimer motor moet minimaal 1 ART slot met 4 of 5 sterren hebben",
      v="ART-slot 4 of 5 sterren", veh="motor"),
    F("Univé", _U, "acc_stalling", "voorwaardelijk", "Een oldtimer bromfiets moet minimaal 1 ART slot met 3 of meer sterren hebben",
      v="ART-slot 3 sterren of meer", veh="bromfiets"),
    F("Univé", _U, "waa_totaal_verlies", "gedekt", "Bij een total loss schade heeft u altijd de keuze om het beschadigde voertuig te houden",
      v="taxatiewaarde, voertuig houden"),
]

_KUV = "https://www.kuiperverzekeringen.nl/files/download/69ca5fc006579287359747.pdf"
_KBR = "Schade door bijvoorbeeld brand, hagel, bliksem, een overstroming of een aanrijding met een dier is gedekt"
KUIPER_2 = [
    F("Kuiper Verzekeringen", _KU, "dek_wa", "gedekt",
      "Het verzekerd bedrag voor materiële schade is € 2.500.000 en het verzekerd bedrag voor letselschade is € 7.500.000 per gebeurtenis",
      v="€ 2,5 mln zaken, € 7,5 mln letsel"),
    F("Kuiper Verzekeringen", _KU, "dek_brand", "gedekt", _KBR, lv=BC, v="ja"),
    F("Kuiper Verzekeringen", _KU, "dek_brand", "gedekt", _KBR, lv=VC, v="ja"),
    F("Kuiper Verzekeringen", _KU, "dek_storm", "gedekt", _KBR, lv=BC, v="ja"),
    F("Kuiper Verzekeringen", _KU, "dek_storm", "gedekt", _KBR, lv=VC, v="ja"),
    F("Kuiper Verzekeringen", _KU, "dek_ruitbreuk", "gedekt", "Wij vergoeden ruitreparatie of -vervanging", lv=BC, v="ja"),
    F("Kuiper Verzekeringen", _KU, "dek_ruitbreuk", "gedekt", "Wij vergoeden ruitreparatie of -vervanging", lv=VC, v="ja"),
    F("Kuiper Verzekeringen", _KU, "dek_volledig_casco", "gedekt", "Schade aan uw klassieke motorrijtuig is verzekerd. Ook als het uw eigen schuld is",
      lv=VC, v="ook eigen schuld"),
    F("Kuiper Verzekeringen", _KUV, "dek_eigen_gebrek", "uitgesloten",
      "Niet verzekerd is schade aan mechanische of elektronische onderdelen, als gevolg van een eigen gebrek aan het betreffende onderdeel zelf"),
    F("Kuiper Verzekeringen", _KU, "dek_rechtsbijstand", "gedekt",
      "Op deze verzekering zijn ook de voorwaarden van de Kuiper Verhaalsrechtsbijstand KVMV2025 van toepassing", v="verhaalsrechtsbijstand standaard"),
    F("Kuiper Verzekeringen", _KUV, "dek_ongevallen_inzittenden", "aanvullende_clausule", "RUBRIEK ONGEVALLEN IN-/OPZITTENDEN", v="keuzedekking"),
    F("Kuiper Verzekeringen", _KUV, "dek_schade_inzittenden", "aanvullende_clausule", "RUBRIEK SCHADE IN-/OPZITTENDENVERZEKERING",
      v="keuzedekking"),
    F("Kuiper Verzekeringen", _KU, "acc_stalling", "voorwaardelijk", "te stallen in een afgesloten ruimte en deze ruimte adequaat tegen diefstal te beveiligen",
      v="afgesloten ruimte"),
    F("Kuiper Verzekeringen", _KU, "waa_totaal_verlies", "gedekt", "Bij total loss kunt u het restant terugkrijgen", lv=VC,
      v="taxatiewaarde, restant terug"),
]

_TV = "https://www.tvm.nl/sites/default/files/2026-09/Actuele-polisvoorwaarden-oltimerverzekering-KVP.pdf"
_TBR = "Schade door bijvoorbeeld brand, hagel, bliksem, overstroming of botsing met een dier is verzekerd"
_TEX = "De verzekering is naar keuze uit te breiden met een Ongevallen Inzittenden dekking, Schadeverzekering Inzittenden en Rechtsbijstanddekking"
TVM_2 = [
    F("TVM", _T, "dek_brand", "gedekt", _TBR, lv=BC, v="ja"), F("TVM", _T, "dek_brand", "gedekt", _TBR, lv=VC, v="ja"),
    F("TVM", _T, "dek_storm", "gedekt", _TBR, lv=BC, v="ja"), F("TVM", _T, "dek_storm", "gedekt", _TBR, lv=VC, v="ja"),
    F("TVM", _T, "dek_ruitbreuk", "gedekt", "De kosten van ruitreparatie of -vervanging zijn verzekerd", lv=BC, v="ja"),
    F("TVM", _T, "dek_ruitbreuk", "gedekt", "De kosten van ruitreparatie of -vervanging zijn verzekerd", lv=VC, v="ja"),
    F("TVM", _T, "dek_volledig_casco", "gedekt", "Schade aan uw oldtimer is verzekerd. Ook als de schade uw eigen schuld is", lv=VC,
      v="ook eigen schuld"),
    F("TVM", _TV, "dek_vandalisme", "gedekt", "inbraak, vandalisme en joyriding", lv=VC, v="ja"),
    F("TVM", _TV, "dek_eigen_gebrek", "uitgesloten", "ontstaan door slijtage (een geleidelijke afname in sterkte en bruikbaarheid", lv=VC),
    F("TVM", _T, "dek_ongevallen_inzittenden", "aanvullende_clausule", _TEX, v="keuzedekking"),
    F("TVM", _T, "dek_schade_inzittenden", "aanvullende_clausule", _TEX, v="keuzedekking"),
    F("TVM", _T, "dek_rechtsbijstand", "aanvullende_clausule", _TEX, v="keuzedekking"),
]

_GBR = "Je bent verzekerd voor schade door bijvoorbeeld brand, hagel, bliksem, storm, overstroming of aanrijding met een loslopende dier"
GIO_2 = [
    F("GIO", _GC, "dek_wa", "gedekt", "€ 6.450.000 bij letselschade - € 2.500.000 bij schade aan spullen", v="€ 6,45 mln letsel, € 2,5 mln zaken",
      veh="auto"),
    F("GIO", _GC, "dek_brand", "gedekt", _GBR, lv=VC, v="ja", veh="auto"),
    F("GIO", _GW, "dek_brand", "uitgesloten", "Schade door brand of natuur Niet verzekerd", lv=WA, veh="auto"),
    F("GIO", _GC, "dek_storm", "gedekt", _GBR, lv=VC, v="ja", veh="auto"),
    F("GIO", _GC, "dek_ruitbreuk", "gedekt", "Je bent verzekerd voor het breken of barsten van de autoruit", lv=VC, v="ja", veh="auto"),
    F("GIO", _GW, "dek_ruitbreuk", "uitgesloten", "Ruitschade Niet verzekerd", lv=WA, veh="auto"),
    F("GIO", _GC, "dek_volledig_casco", "gedekt", "Je bent verzekerd voor schade aan je eigen klassieker. Ook als de schade je eigen schuld is",
      lv=VC, v="ook eigen schuld", veh="auto"),
    F("GIO", _GC, "dek_eigen_gebrek", "uitgesloten",
      "Je krijgt geen vergoeding voor schade aan je eigen klassieker die ontstaat doordat je je klassieker niet goed hebt (laten) onderhouden",
      lv=VC, veh="auto"),
    F("GIO", _GC, "dek_rechtsbijstand", "aanvullende_clausule", "Je kunt je WA/Casco dekking uitbreiden met de dekking Rechtsbijstand motorrijtuigen",
      v="keuzedekking", veh="auto"),
    F("GIO", _GC, "dek_ongevallen_inzittenden", "aanvullende_clausule",
      "Je kunt je WA/Casco dekking uitbreiden met de dekking Ongevallen Inzittenden", v="keuze, € 15.000 / € 25.000", veh="auto"),
    F("GIO", _GC, "dek_schade_inzittenden", "aanvullende_clausule",
      "Schade Inzittenden (vergoedt de werkelijke schade van inzittenden tot maximaal € 1.000.000)", v="keuze, max. € 1 mln", veh="auto"),
    F("GIO", _GC, "waa_totaal_verlies", "gedekt", "Bij total loss kun je het wrak terugkrijgen", lv=VC, v="taxatiewaarde, wrak terug", veh="auto"),
    F("GIO", _GP, "dek_pechhulp", "aanvullende_clausule", "Optionele pechhulp voor € 65,- excl. btw per jaar", lv=WA,
      v="optioneel € 65 per jaar", veh="auto"),
    F("GIO", _GP, "dek_pechhulp", "gedekt", "Gratis Pechhulp t.w.v. € 65,- excl. btw per jaar", lv=VC, v="gratis bij allrisk", veh="auto"),
]

_NM = "https://verzekeringskaarten.nl/anwb/oldtimermotor.pdf"
_NV = "https://merk.anwb.nl/m/b6984737822f0133/original/polisvoorwaarden-anwb-oldtimerverzekering.pdf"
ANWB_2 = [
    F("ANWB", _N, "dek_brand", "gedekt", "Schade door brand, storm, hagel, overstroming en lawine is verzekerd", lv=VC, v="ja"),
    F("ANWB", _N, "dek_storm", "gedekt", "Schade door brand, storm, hagel, overstroming en lawine is verzekerd", lv=VC, v="ja"),
    F("ANWB", _N, "dek_ruitbreuk", "gedekt", "Ruitbreuk als gevolg van breken of barsten is verzekerd", lv=VC, v="ja", veh="auto"),
    F("ANWB", _N, "dek_volledig_casco", "gedekt", "Schade aan je oldtimer is verzekerd. Ook als de schade je eigen schuld is", lv=VC,
      v="ook eigen schuld"),
    F("ANWB", _NV, "dek_vandalisme", "gedekt", "slippen en botsen. - Vandalisme", lv=VC, v="ja"),
    F("ANWB", _N, "dek_rechtsbijstand", "aanvullende_clausule", "Verzekerd is het verhalen van schade door een ander aan jou, jouw oldtimer",
      v="verhaalsrechtsbijstand als keuze"),
    F("ANWB", _NM, "dek_schade_inzittenden", "aanvullende_clausule",
      "Verzekerd is zaak- en personenschade van de bestuurder en opzittende bij een verkeersongeval", v="keuzedekking", veh="motor"),
    F("ANWB", _N, "geb_zakelijk", "uitgesloten", "Of als de oldtimer zakelijk wordt gebruikt voor bijvoorbeeld: verhuur, betaald vervoer", v="nee"),
    F("ANWB", _N, "waa_totaal_verlies", "gedekt", "Bij totaal verlies je eigenaar mag blijven van de restanten", lv=VC, v="taxatiewaarde, restanten houden"),
]

_UGM = "https://verzekeringskaarten.nl/unigarant/oldtimermotor.pdf"
_UGV = "https://www.unigarant.nl/wp-content/uploads/2024/10/Voorwaarden-Unigarant-Oldtimerverzekering-OLT-UGC-10-24.pdf"
UNIGARANT_2 = [
    F("Unigarant", _UG, "dek_brand", "gedekt", "Schade door brand, storm, hagel, overstroming en lawine is verzekerd", lv=VC, v="ja"),
    F("Unigarant", _UG, "dek_storm", "gedekt", "Schade door brand, storm, hagel, overstroming en lawine is verzekerd", lv=VC, v="ja"),
    F("Unigarant", _UG, "dek_ruitbreuk", "gedekt", "Ruitbreuk als gevolg van breken of barsten is verzekerd", lv=VC, v="ja", veh="auto"),
    F("Unigarant", _UG, "dek_volledig_casco", "gedekt", "Schade aan uw oldtimer is verzekerd. Ook als de schade uw eigen schuld is", lv=VC,
      v="ook eigen schuld"),
    F("Unigarant", _UGV, "dek_vandalisme", "gedekt", "slippen en botsen. - Vandalisme", lv=VC, v="ja"),
    F("Unigarant", _UGV, "dek_eigen_gebrek", "uitgesloten", "zoals slijtage, reparatie-, constructie- of materiaalfouten", lv=VC),
    F("Unigarant", _UG, "dek_rechtsbijstand", "aanvullende_clausule", "Verzekerd is het verhalen van schade door een ander aan u, uw oldtimer",
      v="verhaalsrechtsbijstand als keuze"),
    F("Unigarant", _UGM, "dek_schade_inzittenden", "aanvullende_clausule",
      "Verzekerd is zaak- en personenschade van de bestuurder en opzittende bij een verkeersongeval", v="keuzedekking", veh="motor"),
    F("Unigarant", _UG, "geb_zakelijk", "uitgesloten", "Of als de oldtimer zakelijk wordt gebruikt voor bijvoorbeeld: verhuur, of betaald vervoer",
      v="nee"),
    F("Unigarant", _UG, "waa_totaal_verlies", "gedekt", "Bij totaal verlies u eigenaar mag blijven van de restanten", lv=VC,
      v="taxatiewaarde, restanten houden"),
]

_IBR = "Met Beperkt Casco of Volledig Casco is schade door bijvoorbeeld brand, hagel, bliksem of een overstroming"
_IRU = "Met Beperkt Casco of Volledig Casco is ruitschade alleen verzekerd als de reparatie of vervanging is uitgevoerd door een BOVAG"
INTERPOLIS_2 = [
    F("Interpolis", _I, "dek_wa", "gedekt", "Schade aan personen is verzekerd tot € 7.500.000. Schade aan zaken van anderen tot € 2.500.000",
      v="€ 7,5 mln personen, € 2,5 mln zaken"),
    F("Interpolis", _I, "dek_brand", "gedekt", _IBR, lv=BC, v="ja"), F("Interpolis", _I, "dek_brand", "gedekt", _IBR, lv=VC, v="ja"),
    F("Interpolis", _I, "dek_storm", "gedekt", _IBR, lv=BC, v="ja"), F("Interpolis", _I, "dek_storm", "gedekt", _IBR, lv=VC, v="ja"),
    F("Interpolis", _I, "dek_ruitbreuk", "voorwaardelijk", _IRU, lv=BC, v="alleen via BOVAG-hersteller"),
    F("Interpolis", _I, "dek_ruitbreuk", "voorwaardelijk", _IRU, lv=VC, v="alleen via BOVAG-hersteller"),
    F("Interpolis", _I, "dek_volledig_casco", "gedekt", "Met Volledig Casco is bijna iedere schade aan uw oldtimer verzekerd. Ook als de schade uw eigen schuld is",
      lv=VC, v="ook eigen schuld"),
    F("Interpolis", _I, "dek_rechtsbijstand", "aanvullende_clausule", "Met Rechtsbijstand Verkeer krijgt u juridische hulp bij het verhalen van schade",
      v="keuzedekking"),
    F("Interpolis", _I, "dek_schade_inzittenden", "aanvullende_clausule",
      "Met de Inzittenden- of Opzittendenverzekering zijn medische kosten, zorgkosten, smartengeld", v="keuzedekking"),
    F("Interpolis", _IP, "acc_stalling", "gedekt", "Voor auto's gelden geen beveiligingseisen", v="geen beveiligingseisen", veh="auto"),
    F("Interpolis", _IP, "acc_stalling", "voorwaardelijk", "Motoren zijn verzekerd tegen diefstal als ze zijn beveiligd met een ART 4-slot",
      v="ART 4-slot", veh="motor"),
    F("Interpolis", _IP, "acc_stalling", "voorwaardelijk", "bromfietsen als ze zijn beveiligd met een ART 3-slot", v="ART 3-slot", veh="bromfiets"),
    F("Interpolis", _IP, "acc_min_leeftijd_bestuurder", "voorwaardelijk",
      "Ben je jonger dan 27 jaar? Dan kun je een auto alleen als oldtimer verzekeren als deze 35 jaar of ouder is",
      v="onder 27 jaar: alleen auto's van 35+ jaar", veh="auto"),
    F("Interpolis", _I, "geb_zakelijk", "uitgesloten", "Schade is niet verzekerd als de oldtimer zakelijk is gekocht, zakelijk is gefinancierd",
      v="nee"),
    F("Interpolis", _IP, "waa_totaal_verlies", "gedekt", "Je krijgt de taxatiewaarde uitgekeerd als het taxatierapport niet ouder is dan 3 jaar",
      v="taxatiewaarde (rapport max. 3 jaar)"),
]

_GBR2 = "Schade door bijvoorbeeld brand, hagel, bliksem, een overstroming of een aanrijding met een dier is verzekerd"
GOUDSE_2 = [
    F("De Goudse", _GOB, "dek_wa", "gedekt", "bij letselschade € 6.450.000,-; - bij schade aan spullen € 2.500.000,-", v="€ 6,45 mln letsel, € 2,5 mln zaken"),
    F("De Goudse", _GOB, "dek_brand", "gedekt", _GBR2, lv=BC, v="ja"), F("De Goudse", _GOV, "dek_brand", "gedekt", _GBR2, lv=VC, v="ja"),
    F("De Goudse", _GOB, "dek_storm", "gedekt", "brand, hagel, bliksem, een overstroming of een aanrijding met een dier", lv=BC, v="hagel, natuur"),
    F("De Goudse", _GOV, "dek_storm", "gedekt", "brand, hagel, bliksem, een overstroming of een aanrijding met een dier", lv=VC, v="hagel, natuur"),
    F("De Goudse", _GOB, "dek_ruitbreuk", "gedekt", "Wij vergoeden schade aan een of meer ruiten van je klassieke auto", lv=BC, v="ja, hersteller naar keuze"),
    F("De Goudse", _GOV, "dek_ruitbreuk", "gedekt", "Wij vergoeden schade aan een of meer ruiten van je klassieke auto", lv=VC, v="ja, hersteller naar keuze"),
    F("De Goudse", _GOB, "dek_rechtsbijstand", "aanvullende_clausule",
      "Met deze verzekering dek je de kosten voor juridische ondersteuning door het onafhankelijke BrandMR", v="keuzedekking"),
    F("De Goudse", _GOB, "dek_ongevallen_inzittenden", "aanvullende_clausule",
      "Deze verzekering keert een bedrag uit bij blijvende invaliditeit of overlijden van inzittenden door een verkeersongeval", v="keuze, max. € 45.000"),
    F("De Goudse", _GOB, "acc_stalling", "voorwaardelijk", "Er kunnen eisen gelden voor de beveiliging van je klassieke auto",
      v="eisen naar merk, type en waarde"),
    F("De Goudse", _GOB, "waa_totaal_verlies", "gedekt", "Bij total loss kun je de restanten van je klassieke auto behouden", lv=BC,
      v="taxatiewaarde, restanten houden"),
]
ZEEUWSE_2 = [
    F("De Zeeuwse", _ZB, "dek_wa", "gedekt", "bij letselschade € 6.450.000,-; - bij schade aan spullen € 2.500.000,-", v="€ 6,45 mln letsel, € 2,5 mln zaken"),
    F("De Zeeuwse", _ZB, "dek_brand", "gedekt", _GBR2, lv=BC, v="ja"), F("De Zeeuwse", _ZV, "dek_brand", "gedekt", _GBR2, lv=VC, v="ja"),
    F("De Zeeuwse", _ZB, "dek_storm", "gedekt", "brand, hagel, bliksem, een overstroming of een aanrijding met een dier", lv=BC, v="hagel, natuur"),
    F("De Zeeuwse", _ZB, "dek_ruitbreuk", "gedekt", "Wij vergoeden schade aan een of meer ruiten van uw klassieke auto", lv=BC, v="ja, hersteller naar keuze"),
    F("De Zeeuwse", _ZB, "dek_rechtsbijstand", "aanvullende_clausule",
      "Met deze verzekering dekt u de kosten voor juridische ondersteuning door het onafhankelijke BrandMR", v="keuzedekking"),
    F("De Zeeuwse", _ZB, "dek_ongevallen_inzittenden", "aanvullende_clausule",
      "Deze verzekering keert een bedrag uit bij blijvende invaliditeit of overlijden van inzittenden door een verkeersongeval", v="keuzedekking"),
    F("De Zeeuwse", _ZB, "acc_stalling", "voorwaardelijk", "Hierbij kunnen eisen gelden aan de beveiliging van uw klassieke auto",
      v="eisen naar merk, type en waarde"),
    F("De Zeeuwse", _ZB, "waa_totaal_verlies", "gedekt", "Bij total loss kunt u het wrak terugkrijgen", lv=BC, v="taxatiewaarde, wrak terug"),
]

_ZLV = "https://www.zlm.nl/voorwaarden/voorwaarden_oldtimerverzekering.pdf"
_ZBR = "Schade door bijvoorbeeld brand, storm, hagel, bliksem, een overstroming of een aanrijding met een dier is verzekerd"
ZLM_2 = [
    F("ZLM", _Z, "dek_brand", "gedekt", _ZBR, lv=VC, v="ja"), F("ZLM", _Z, "dek_storm", "gedekt", _ZBR, lv=VC, v="ja"),
    F("ZLM", _Z, "dek_ruitbreuk", "voorwaardelijk", "Vergoeding van de reparatie via een bij ons aangesloten reparateur", lv=VC,
      v="via aangesloten reparateur"),
    F("ZLM", _Z, "dek_volledig_casco", "gedekt", "Alle schade aan uw oldtimer is verzekerd. Dit geldt ook als de schade uw eigen schuld is", lv=VC,
      v="ook eigen schuld"),
    F("ZLM", _ZLV, "dek_eigen_gebrek", "voorwaardelijk", "Wij vergoeden de schade ook als dit komt door slijtage of een eigen gebrek van uw oldtimer",
      lv=VC, v="gevolgschade wel, herstel gebrek niet"),
    F("ZLM", _ZLV, "dek_rechtsbijstand", "gedekt", "Onze hulp bij het verhalen van deze schade is meeverzekerd", v="verhaalsbijstand standaard"),
    F("ZLM", _Z, "dek_schade_inzittenden", "aanvullende_clausule",
      "Deze aanvullende verzekering vergoedt na een ongeval letselschade van de bestuurder en inzittenden", v="keuzedekking"),
    F("ZLM", _ZLV, "acc_stalling", "voorwaardelijk", "diefstal van uw oldtimer als deze niet aan de door ons gestelde beveiligingseisen voldoet",
      v="beveiligingseisen op polis"),
]

_NNC = "Schade aan jouw eigen auto door diefstal, ruitbreuk, brand, botsing met dieren, storm, hagel en joyriding"
NN_2 = [
    F("Nationale-Nederlanden", _NN, "dek_brand", "gedekt", _NNC, lv=VC, v="ja"),
    F("Nationale-Nederlanden", _NN, "dek_storm", "gedekt", _NNC, lv=VC, v="ja"),
    F("Nationale-Nederlanden", _NN, "dek_ruitbreuk", "gedekt", _NNC, lv=VC, v="ja"),
    F("Nationale-Nederlanden", _NN, "dek_volledig_casco", "gedekt", "Schade aan jouw eigen auto door een botsing met een ander voertuig", lv=VC,
      v="ook botsing"),
    F("Nationale-Nederlanden", _NN, "dek_rechtsbijstand", "aanvullende_clausule", "Met de Rechtsbijstandverzekering bieden wij je uitgebreide rechtshulp",
      v="keuzedekking"),
    F("Nationale-Nederlanden", _NN, "dek_ongevallen_inzittenden", "aanvullende_clausule",
      "Met de Ongevallenverzekering Inzittenden verzeker je passagiers die in jouw oldtimer zitten", v="keuzedekking"),
    F("Nationale-Nederlanden", _NN, "dek_schade_inzittenden", "aanvullende_clausule",
      "De Schadeverzekering Inzittenden dekt tot maximaal € 1.000.000,- aan materiële schade en letselschade", v="keuze, max. € 1 mln"),
]

_VV = "https://media.umbraco.io/vvaa/v2unctjy/verzekeringskaart-vvaa-oldtimerverzekering.pdf"
_VVV = "https://media.umbraco.io/vvaa/uvgi04jn/voorwaarden-vvaa-oldtimerverzekering.pdf"
_VVB = "Schade door bijvoorbeeld brand , hagel , bliksem , een overstroming of een aanrijding met een dier is verzekerd"
VVAA_2 = [
    F("VvAA", _VV, "dek_brand", "gedekt", _VVB, lv=BC, v="ja"), F("VvAA", _VV, "dek_brand", "gedekt", _VVB, lv=VC, v="ja"),
    F("VvAA", _VV, "dek_storm", "gedekt", _VVB, lv=BC, v="hagel, natuur"), F("VvAA", _VV, "dek_storm", "gedekt", _VVB, lv=VC, v="hagel, natuur"),
    F("VvAA", _VV, "dek_ruitbreuk", "voorwaardelijk", "Wij vergoeden de reparatie of vervanging van een ruit door een bij ons aangesloten garage",
      lv=BC, v="via aangesloten garage"),
    F("VvAA", _VV, "dek_ruitbreuk", "voorwaardelijk", "Wij vergoeden de reparatie of vervanging van een ruit door een bij ons aangesloten garage",
      lv=VC, v="via aangesloten garage"),
    F("VvAA", _VV, "dek_volledig_casco", "gedekt", "Alle schade aan uw oldtimer is verzekerd . Ook als de schade uw eigen schuld is", lv=VC,
      v="ook eigen schuld"),
    F("VvAA", _VV, "dek_diefstal", "gedekt", "Bij diefstal of total loss krijgt u de taxatiewaarde vergoed", lv=BC, v="taxatiewaarde"),
    F("VvAA", _VV, "dek_diefstal", "gedekt", "Bij diefstal of total loss krijgt u de taxatiewaarde vergoed", lv=VC, v="taxatiewaarde"),
    F("VvAA", _VV, "waa_taxatie", "gedekt", "Bij diefstal of total loss krijgt u de taxatiewaarde vergoed", lv=VC, v="taxatiewaarde"),
    F("VvAA", _VV, "waa_taxatie_geldigheid", "voorwaardelijk", "Een taxatierapport mag maximaal 3 jaar oud zijn", v="3 jaar"),
    F("VvAA", _VV, "waa_totaal_verlies", "gedekt", "Bij total loss kunt u het wrak terugkrijgen", lv=VC, v="taxatiewaarde, wrak terug"),
    F("VvAA", _VVV, "dek_transport", "gedekt", "een van buitenkomend onheil tijdens het vervoer van uw oldtimer door een transportondernemer",
      lv=VC, v="ja, door transportondernemer"),
    F("VvAA", _VV, "acc_stalling", "voorwaardelijk", "De oldtimer moet gestald zijn", v="gestald"),
    F("VvAA", _VV, "acc_dagelijks_gebruik", "uitgesloten", "moet u in het bezit zijn van een ander voertuig voor dagelijks gebruik",
      v="nee; ander voertuig verplicht"),
    F("VvAA", _VVV, "acc_min_leeftijd_bestuurder", "voorwaardelijk", "Alle overige schade als de bestuurder jonger is dan 24 jaar",
      v="24 jaar (jonger: € 200 eigen risico)"),
    F("VvAA", _VVV, "er_standaard", "voorwaardelijk", "Alle overige schade als de bestuurder ouder is dan 23 jaar", lv=VC, v="€ 130", n=130),
]

_AVW = "https://averoachmea.nl/-/media/files/zakelijk/voorwaarden-poz/voorwaarden-2025/voorwaarden-oldtimer-wa----old-bv-52-251.pdf"
_AVV = "https://www.averoachmea.nl/-/media/files/zakelijk/voorwaarden-poz/voorwaarden-2025/voorwaarden-oldtimer-wa-volledig-casco---old-bv-51-251.pdf"
_AVB = "U bent verzekerd voor schade aan uw oldtimer door brand, storm, natuur, diefstal en inbraak"
_AVC = "U bent verzekerd voor schade aan uw oldtimer door brand, storm, natuur, diefstal, inbraak, aanrijding en vandalisme"
AVERO_2 = [
    F("Avéro Achmea", _AV, "dek_brand", "gedekt", _AVB, lv=BC, v="ja"), F("Avéro Achmea", _AV, "dek_storm", "gedekt", _AVB, lv=BC, v="ja"),
    F("Avéro Achmea", _AVV, "dek_brand", "gedekt", _AVC, lv=VC, v="ja"), F("Avéro Achmea", _AVV, "dek_storm", "gedekt", _AVC, lv=VC, v="ja"),
    F("Avéro Achmea", _AVV, "dek_vandalisme", "gedekt", _AVC, lv=VC, v="ja"),
    F("Avéro Achmea", _AVV, "dek_volledig_casco", "gedekt", _AVC, lv=VC, v="ook aanrijding"),
    F("Avéro Achmea", _AVV, "dek_diefstal", "gedekt", _AVC, lv=VC, v="ja"),
    F("Avéro Achmea", _AV, "dek_eigen_gebrek", "voorwaardelijk",
      "Wel verzekerd: schade ontstaan door een oorzaak die in de oldtimer zelf zit (eigen gebrek) als het gaat om een verzekerde", lv=BC,
      v="gevolgschade wel, herstel gebrek niet"),
    F("Avéro Achmea", _AV, "geb_zakelijk", "uitgesloten", "De oldtimer is zakelijk gekocht", v="nee"),
    F("Avéro Achmea", _AV, "geb_circuit", "uitgesloten", "De oldtimer rijdt op een circuit. Bijvoorbeeld op een circuit als de Nürburgring",
      v="niet verzekerd"),
    F("Avéro Achmea", _AV, "acc_stalling", "voorwaardelijk", "Als er voor de oldtimer beveiligingseisen gelden, vindt u deze op uw verzekeringsbewijs",
      v="beveiligingseisen op polis"),
]

_VJV = "https://www.veenstradejong.nl/wp-content/uploads/2022/03/Voorwaarden-oldtimer-verzekering-Model-EVM-OT-2022-01-1.pdf"
VEENSTRA_2 = [
    F("Veenstra & de Jong", _VJ, "dek_wa", "gedekt", "bij letselschade: € 6.100.000; - bij schade aan spullen: € 2.500.000",
      v="€ 6,1 mln letsel, € 2,5 mln zaken", veh="auto"),
    F("Veenstra & de Jong", _VJ, "geb_zakelijk", "uitgesloten", "Of als je de oldtimer zakelijk gebruikt", v="nee", veh="auto"),
    F("Veenstra & de Jong", _VJV, "dek_transport", "gedekt",
      "U bent verzekerd voor schade door een oorzaak van buitenaf tijdens het vervoer van de oldtimer door een transportondernemer", lv=VC,
      v="ja, door transportondernemer", veh="auto"),
    F("Veenstra & de Jong", _VJV, "acc_min_leeftijd_bestuurder", "voorwaardelijk", "jonger dan 24 jaar. Er geldt een extra eigen risico van € 250",
      v="24 jaar (jonger: € 250 extra eigen risico)", veh="auto"),
]

# ---------------------------------------------------------------- motorpolissen met eigen documenten
_AMW = "https://verzekeringskaarten.nl/asr/oldtimerverzekering-motor-wa.pdf"
_AMA = "https://verzekeringskaarten.nl/asr/oldtimerverzekering-motor-wa-casco-allrisk.pdf"
_AMB = "https://verzekeringskaarten.nl/asr/oldtimerverzekering-motor-wa-casco-beperkt.pdf"
_UGM2 = "https://verzekeringskaarten.nl/unigarant/oldtimermotor.pdf"
MOTOR = [
    F("ASR", _AMW, "acc_min_voertuigleeftijd", "voorwaardelijk", "De oldtimer moet 30 jaar of ouder zijn", v="30 jaar", veh="motor"),
    F("ASR", _AMW, "geb_km_beperking", "voorwaardelijk", "je kunt kiezen of je maximaal 5.000 of maximaal 7.500 kilometer per jaar rijdt",
      v="5.000 of 7.500 km", veh="motor"),
    F("ASR", _AMW, "acc_dagelijks_gebruik", "uitgesloten", "De oldtimer is niet bedoeld voor dagelijks gebruik", v="nee", veh="motor"),
    F("ASR", _AMW, "dek_wa", "gedekt", "bij letselschade: € 6.450.000; - bij schade aan spullen: € 2.500.000", v="€ 6,45 mln letsel, € 2,5 mln zaken",
      veh="motor"),
    F("ASR", _AMW, "dek_pechhulp", "voorwaardelijk", "Je bent standaard verzekerd voor pech binnen Nederland. De dekking geldt alleen voor pech buiten de woonplaats",
      v="NL standaard (buiten woonplaats), Europa als keuze", veh="motor"),
    F("ASR", _AMW, "dek_diefstal", "uitgesloten", "Diefstal of total loss Niet verzekerd", lv=WA, veh="motor"),
    F("ASR", _AMA, "dek_diefstal", "gedekt", "Bij diefstal of total loss van de oldtimer krijg je de verzekerde taxatiewaarde", lv=VC, v="taxatiewaarde",
      veh="motor"),
    F("ASR", _AMB, "dek_diefstal", "gedekt", "Bij diefstal of total loss van de oldtimer krijg je de verzekerde taxatiewaarde", lv=BC, v="taxatiewaarde",
      veh="motor"),
    F("ASR", _AMA, "waa_taxatie", "gedekt", "Bij diefstal of total loss van de oldtimer krijg je de verzekerde taxatiewaarde", lv=VC, v="taxatiewaarde",
      veh="motor"),
    F("ASR", _AMA, "waa_taxatie_geldigheid", "voorwaardelijk", "het taxatierapport mag maximaal 3 jaar oud zijn", v="3 jaar", veh="motor"),
    F("ASR", _AMW, "er_standaard", "gedekt", "Eigen risico Niet van toepassing", lv=WA, v="geen", n=0, veh="motor"),
    F("ASR", _AMA, "er_standaard", "voorwaardelijk", "Je kiest zelf je eigen risico: € 0, € 150, € 250 of € 500", lv=VC, v="keuze € 0 – € 500",
      veh="motor"),
    F("ANWB", _NM, "acc_min_voertuigleeftijd", "voorwaardelijk", "Deze verzekering vergoedt schade door of aan je oldtimer van 20 jaar of ouder",
      v="20 jaar", veh="motor"),
    F("ANWB", _NM, "acc_dagelijks_gebruik", "uitgesloten", "Naast uw oldtimer moet je een auto of motor voor dagelijks gebruik hebben",
      v="nee; ander voertuig verplicht", veh="motor"),
    F("ANWB", _NM, "geb_km_beperking", "voorwaardelijk", "Je kunt kiezen voor de categorie t/m 5.000 of t/m 7.500 kilometer per jaar",
      v="5.000 of 7.500 km", veh="motor"),
    F("ANWB", _NM, "er_standaard", "voorwaardelijk", "Bij schade aan uw oldtimer bedraag het eigen risico € 150,-", lv=VC, v="€ 150", n=150,
      veh="motor"),
    F("Unigarant", _UGM2, "acc_min_voertuigleeftijd", "voorwaardelijk", "Deze verzekering vergoedt schade door of aan uw oldtimer van 20 jaar of ouder",
      v="20 jaar", veh="motor"),
    F("Unigarant", _UGM2, "acc_dagelijks_gebruik", "uitgesloten", "Naast uw oldtimer moet u een auto of motor voor dagelijks gebruik hebben",
      v="nee; ander voertuig verplicht", veh="motor"),
    F("Unigarant", _UGM2, "geb_km_beperking", "voorwaardelijk", "U kunt kiezen voor de categorie t/m 5.000 of t/m 7.500 kilometer per jaar",
      v="5.000 of 7.500 km", veh="motor"),
    F("Unigarant", _UGM2, "er_standaard", "voorwaardelijk", "Bij schade aan uw oldtimer bedraag het eigen risico € 150,-", lv=VC, v="€ 150", n=150,
      veh="motor"),
]

VETERA_3 = [
    F("Vetera", _VTR, "dek_storm", "gedekt", "ten gevolge van storm vallende of opgewaaide voorwerpen", lv=VC, v="ja (ook hagel, overstroming)",
      e="Polisvoorwaarden VTR 2.2, art. 3.4."),
    F("Vetera", _VTR, "dek_eigen_gebrek", "voorwaardelijk", "Ook als dat komt door een eigen gebrek van het motorrijtuig. Het eigen gebrek zelf is niet gedekt",
      lv=VC, v="gevolgschade wel, herstel gebrek niet", e="Polisvoorwaarden VTR 2.2, art. 3.4."),
]

# ================================================================ leesronde 3: circuit, buitenland
_GOP = "https://www.goudse.nl/-/media/files/goudse/voorwaarden/aanvullende-voorwaarden-klassieke-auto-pkav-2601.pdf"
_ZEP = "https://www.dezeeuwse.nl/-/media/de-zeeuwse-documenten/voorwaarden/aanvullende-voorwaarden-klassieke-auto-dz-pkav-2601.pdf"
_TVO = "https://www.tvm.nl/sites/default/files/2026-09/Oldtimerverzekering%20OTV01012027.pdf"
ROUND_3 = [
    F("ANWB", _NV, "geb_circuit", "uitgesloten", "Het meedoen aan wedstrijden, snelheidsritten of rijden op circuits inclusief de Nürburgring",
      v="niet verzekerd"),
    F("Unigarant", _UGV, "geb_circuit", "uitgesloten", "Het meedoen aan wedstrijden, snelheidsritten of rijden op circuits inclusief de Nürburgring",
      v="niet verzekerd"),
    F("De Goudse", _GOP, "geb_circuit", "uitgesloten", "die ontstaat tijdens een snelheidswedstrijd, snelheidsproef of het rijden op een circuit",
      v="niet verzekerd"),
    F("De Zeeuwse", _ZEP, "geb_circuit", "uitgesloten", "die ontstaat tijdens een snelheidswedstrijd, snelheidsproef of het rijden op een circuit",
      v="niet verzekerd"),
    F("TVM", _TVO, "geb_circuit", "uitgesloten", "tijdens het rijden op een circuit, bijvoorbeeld de Nürburgring", v="niet verzekerd"),
    F("Univé", _UV, "geb_circuit", "uitgesloten", "u buiten Nederland met uw oldtimer op een circuit rijdt", v="niet verzekerd (buiten NL)"),
    F("ZLM", _Z, "geb_circuit", "uitgesloten", "U bent ook niet verzekerd als u op een racecircuit rijdt", v="niet verzekerd"),
    F("De Goudse", _GOB, "geb_buitenland", "gedekt", "Je bent verzekerd in de landen die op je Internationale Verzekeringsbewijs staan vermeld",
      v="groene-kaartlanden"),
    F("De Zeeuwse", _ZW, "geb_buitenland", "gedekt", "Je bent verzekerd in de landen die op je Internationale Verzekeringsbewijs staan vermeld",
      v="groene-kaartlanden"),
    F("KNAC", _KC, "geb_buitenland", "gedekt", "U bent verzekerd in Europa, Israël, Marokko, Tunesië en", v="Europa, Israël, Marokko, Tunesië, Turkije"),
    F("TVM", _T, "geb_buitenland", "gedekt", "U bent verzekerd in de landen waar uw Internationale Motorrijtuigenverzekeringskaart geldig is",
      v="groene-kaartlanden"),
    F("ZLM", "https://www.zlm.nl/oldtimerverzekering/WA", "dek_wa", "gedekt",
      "Wij vergoeden materiële schade tot maximaal € 2.500.000,- per gebeurtenis. Personenschade vergoeden wij tot maximaal € 6.450.000,- per gebeurtenis",
      v="€ 2,5 mln zaken, € 6,45 mln personen"),
    F("VvAA", _VV, "geb_buitenland", "gedekt", "U bent niet verzekerd in de landen die op de groene kaart zijn doorgestreept", v="groene-kaartlanden"),
]
