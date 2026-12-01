"""Voorvergelijking: kernkenmerken die (in een Claude Code-sessie) uit de officiële documenten zijn gelezen.

Elke regel verwijst naar een document-URL en bevat een letterlijk citaat. De server neemt een regel alleen over
als het citaat letterlijk terug te vinden is in het document dat hij zelf van die URL heeft opgehaald
(services.prefill). Niets hier is verzonnen; ontbreekt een passage, dan staat het kenmerk er niet in.

Velden: p = aanbieder, veh = voertuig (None = hoofdproduct), seg = segment, url = document,
f = kenmerk, lv = dekkingsniveau (None = alle), st = status, v = korte waarde, n = bedrag, q = citaat, e = uitleg.
Gelezen: 1 december 2026.
"""

WA, BD, BC, VC = "wa", "wa_brand_diefstal", "wa_beperkt_casco", "wa_volledig_casco"


def F(p, url, f, st, q, v=None, lv=None, n=None, e=None, veh=None, seg="oldtimer"):
    return {"p": p, "url": url, "f": f, "st": st, "q": q, "v": v, "lv": lv, "n": n, "e": e, "veh": veh, "seg": seg}


# ---------------------------------------------------------------- Vetera
_V = "https://verzekeringskaarten.nl/vrieling/"
_VW, _VB, _VC = _V + "oldtimerverzekering-wa.pdf", _V + "oldtimerverzekering-branddiefstal.pdf", _V + "oldtimerverzekering.pdf"
_VA = "https://www.vetera-oldtimerverzekeringen.nl/oldtimerverzekering-auto/"
VETERA = [
    F("Vetera", _VW, "acc_min_voertuigleeftijd", "voorwaardelijk", "Wij beschouwen een auto als oldtimer wanneer die 25 jaar of ouder is",
      v="auto 25 jaar, motor/brommer 20 jaar"),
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
      v="verzamelpolis tot 7 auto's"),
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
    F("Univé", _U, "acc_dagelijks_gebruik", "uitgesloten", "Maar ook als u de oldtimer dagelijks gebruikt", v="nee"),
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
    F("Veenstra & de Jong", _VJ, "acc_min_voertuigleeftijd", "voorwaardelijk", "Het voertuig moet 15 jaar of ouder zijn", v="15 jaar"),
    F("Veenstra & de Jong", _VJ, "geb_km_beperking", "voorwaardelijk",
      "je kunt kiezen of je maximaal 5.000 of maximaal 8.000 kilometer per jaar rijdt", v="5.000 of 8.000 km"),
    F("Veenstra & de Jong", _VJ, "acc_dagelijks_gebruik", "uitgesloten", "De oldtimer is niet bedoeld voor dagelijks gebruik", v="nee"),
    F("Veenstra & de Jong", _VJ, "dek_pechhulp", "gedekt", "Deze dekking biedt hulp bij pech onderweg met je oldtimer",
      v="NL standaard, Europa als keuze"),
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
      "We vergoeden pechhulp, waaronder het slepen en vervoer van het motorrijtuig naar huis na pech of een ongeval", v="ja"),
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
      v="20 jaar (soms jonger)"),
    F("GIO", _GW, "acc_dagelijks_gebruik", "voorwaardelijk", "tarief dan geldt deze beperking niet",
      v="alleen met 20.000 km-tarief (auto)", e="Standaard niet bedoeld voor dagelijks gebruik; met het 20.000 km-tarief vervalt die beperking."),
    F("GIO", _GW, "geb_buitenland", "gedekt", "Je bent verzekerd in de landen die op je Internationale Motorrijtuigverzekeringskaart (de groene kaart) staan",
      v="groene-kaartlanden"),
    F("GIO", _GP, "geb_evenementen", "gedekt", "tijdens een deelnemen aan een rally of toertocht gedekt", v="rally's en toertochten (geen snelheid)"),
    F("GIO", _GC, "waa_taxatie", "gedekt", "klassieker is getaxeerd, dan ontvang je de taxatiewaarde", lv=VC, v="taxatiewaarde"),
    F("GIO", _GC, "waa_taxatie_geldigheid", "voorwaardelijk", "Een taxatierapport mag maximaal 36 maanden oud zijn", v="3 jaar"),
    F("GIO", _GW, "dek_diefstal", "uitgesloten", "Diefstal of total loss Niet verzekerd", lv=WA),
    F("GIO", _GC, "dek_diefstal", "gedekt", "Als jouw klassieker is gestolen of door een andere gedekt voorval total loss is", lv=VC,
      v="taxatiewaarde"),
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
      v="25 jaar (soms vanaf 10)"),
    F("Alpina", _AL, "geb_km_beperking", "voorwaardelijk", "Gebruik 5000 en 7500 kilometer per jaar mogelijk", v="5.000 of 7.500 km"),
    F("Alpina", _AL, "acc_dagelijks_gebruik", "uitgesloten",
      "Daarnaast moet er naast de oldtimer een andere auto aanwezig zijn die voor het dagelijks verkeer wordt ingezet", v="nee; andere auto verplicht"),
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
