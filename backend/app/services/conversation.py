"""Het gesprek leiden: situatie (waarom belt de klant?), koopstijl, levensfase, wat de klant het belangrijkst vindt,
en bezwaren vóór zijn met de juiste vraag op het juiste moment.

Vangrails (zoals in sales.py):
- Alle teksten hier gaan over de situatie van de klant en over gesprekstechniek; geen beweringen over verzekeraars.
  Inhoudelijke uitspraken komen altijd uit de vastgelegde bevindingen (via sales._ctx).
- Acceptatie (bouwjaar, kilometers, leeftijd, staat van het voertuig) nooit beloven: altijd 'dat check ik'.
- Gevoelige situaties: geen verkoopdruk; strengere toetscontrole.
- Er worden geen klantgegevens opgeslagen; alleen de anonieme afloop (situatie, koopstijl, bezwaar, uitkomst).
"""
from __future__ import annotations

import random
from collections import Counter
from datetime import datetime, timedelta

from sqlalchemy import select
from sqlalchemy.orm import Session

from ..models import Mention
from .common import normalize_text

# ---------------------------------------------------------------- 1. situaties: waarom belt de klant?
SITUATIONS: dict[str, dict] = {
    "nieuw": {
        "hint": "Nog geen verzekeraar: vergelijkt met wat de meeste verzekeraars doen",
        "label": "Net gekocht / nog geen verzekering", "short": "Nieuw voertuig", "competitor": "geen",
        "goal": "Snel en goed regelen: de klant moet zorgeloos kunnen rijden, met een verzekering die past bij het voertuig.",
        "opening": "Gefeliciteerd met uw aankoop! Mag ik eerst een paar vragen stellen over het voertuig en hoe u het gaat "
                   "gebruiken? Dan vertel ik wat daarbij past, en als iets niet past zeg ik dat ook eerlijk. Is dat goed?",
        "focus": ["aankoop", "staat", "waarde", "stalling", "km", "wanneer"],
        "prevent": ["prijs", "vertrouwen", "nadenken"],
        "trial_close": "Als dit zo geregeld is, kunt u daar dan mee de weg op?",
        "closing": ["Zal ik de aanvraag nu met u invullen, zodat het geregeld is voordat u gaat rijden?",
                    "Wat heeft u nog nodig om de verzekering vandaag te laten ingaan?"],
        "donts": ["Geen druk met ‘vandaag nog’; help wel als de klant zelf haast heeft.",
                  "Acceptatie (bouwjaar, staat, taxatie) niet beloven: zeg ‘dat check ik voor u’."],
    },
    "overstap": {
        "hint": "Huidige verzekeraar kies je in het gesprek (mag leeg blijven)",
        "label": "Verzekerd elders, oriënteert zich", "short": "Overstapper", "competitor": "optioneel",
        "goal": "Begrijpen wat de klant nu heeft en mist, en eerlijk laten zien waar het verschil zit.",
        "opening": "Fijn dat u even belt. Mag ik eerst vragen hoe u het voertuig gebruikt en wat u nu geregeld heeft? Dan "
                   "laat ik eerlijk zien waar het verschil zit, en waar niet. Is dat goed?",
        "focus": ["ervaring_verzekeraar", "looptijd", "km", "pech", "waarde", "kiezen"],
        "prevent": ["loyaliteit", "gedoe", "prijs"],
        "trial_close": "Als het verschil voor u zo uitpakt, zou overstappen dan iets voor u zijn?",
        "closing": ["Zal ik de vergelijking mailen en de aanvraag klaarzetten, zodat u per de einddatum kunt overstappen?",
                    "Wat heeft u nog nodig om een besluit te nemen?"],
        "donts": ["Niet afgeven op de huidige verzekeraar; blijf bij de voorwaarden."],
    },
    "behoud": {
        "hint": "Bestaande klant; de andere offerte kies je in het gesprek",
        "label": "Vetera-klant wil weg", "short": "Behoud", "competitor": "optioneel",
        "goal": "Begrijpen waarom de klant twijfelt, eerlijk vergelijken en laten zien wat de klant zou inleveren.",
        "opening": "Fijn dat u het eerst met ons bespreekt. Mag ik vragen wat u aan het denken heeft gezet? Dan kijken we "
                   "samen of de huidige polis nog bij u past.",
        "focus": ["ervaring_verzekeraar", "km", "waarde", "eigen_risico", "teleurstelling"],
        "prevent": ["prijs", "dekking"],
        "trial_close": "Als we dit punt voor u kunnen oplossen, blijft u dan bij ons?",
        "closing": ["Zal ik de polis aanpassen op wat u nu nodig heeft, zodat het weer past?",
                    "Zal ik op een rij zetten wat u bij de andere offerte zou inleveren, zodat u het rustig kunt vergelijken?"],
        "donts": ["Geen negatieve uitspraken over de ander; laat de voorwaarden spreken.",
                  "Is de ander op het punt dat de klant belangrijk vindt echt ruimer: zeg dat eerlijk."],
    },
    "uitbreiding": {
        "hint": "Bestaande klant: alles overzichtelijk regelen",
        "label": "Tweede voertuig of wijziging", "short": "Uitbreiding", "competitor": "geen",
        "goal": "De hele collectie overzichtelijk regelen, passend bij hoe elk voertuig gebruikt wordt.",
        "opening": "Leuk, een uitbreiding! Mag ik eerst vragen naar de voertuigen die u heeft en hoe u ze gebruikt? Dan kijken "
                   "we hoe het het overzichtelijkst geregeld is.",
        "focus": ["meerdere", "aankoop", "waarde", "stalling", "km"],
        "prevent": ["prijs", "gedoe"],
        "trial_close": "Als alles zo op één plek geregeld is, is dat dan wat u zoekt?",
        "closing": ["Zal ik het nieuwe voertuig er meteen bij zetten?"],
        "donts": ["Niet automatisch alles op één polis zetten: vraag eerst of de klant dat wil."],
    },
    "premie": {
        "hint": "Bestaande klant: past de polis nog?",
        "label": "Vraag over premie of indexatie", "short": "Premievraag", "competitor": "geen",
        "goal": "Uitleggen waar de premie uit bestaat en samen kijken of de polis nog past (waarde, eigen risico, gebruik).",
        "opening": "Goed dat u het vraagt. Mag ik eerst kijken of de polis nog bij uw situatie past? Soms is er iets veranderd "
                   "aan de waarde of het gebruik.",
        "focus": ["waarde", "eigen_risico", "km", "teleurstelling"],
        "prevent": ["prijs"],
        "trial_close": "Als we de polis zo laten aansluiten, is het dan voor u in orde?",
        "closing": ["Zal ik de polis aanpassen op de waarde en het gebruik van nu?"],
        "donts": ["Geen premie of korting noemen die niet vaststaat."],
    },
    "schade": {
        "hint": "Eerst luisteren; geen verkoopdruk",
        "label": "Na een schade of afwijzing elders", "short": "Na schade", "competitor": "optioneel", "sensitive": True,
        "goal": "Eerst luisteren en erkennen. Pas als de klant er klaar voor is: kijken wat er nodig is om het in de toekomst "
                "goed geregeld te hebben.",
        "opening": "Wat vervelend dat u dat heeft meegemaakt. Wilt u vertellen wat er gebeurd is? Daarna kijken we rustig "
                   "wat voor u belangrijk is.",
        "focus": ["schade_verleden", "teleurstelling", "waarde", "schuld", "stalling"],
        "prevent": ["vertrouwen", "nadenken"],
        "trial_close": "Als dit zo geregeld is, geeft u dat dan het vertrouwen dat u zoekt?",
        "closing": ["Zal ik het rustig op een rij zetten en u de voorwaarden sturen, zodat u alles kunt nalezen?"],
        "donts": ["Geen oordeel over de vorige verzekeraar of de afwijzing.",
                  "Niets beloven over toekomstige schades: de polisvoorwaarden zijn leidend."],
    },
    "gevoelig": {
        "hint": "Rust en duidelijkheid; geen verkoopdruk",
        "label": "Geërfd voertuig of andere gevoelige situatie", "short": "Gevoelig", "competitor": "geen", "sensitive": True,
        "goal": "Rust en duidelijkheid. Geen verkoopdruk; de klant bepaalt het tempo.",
        "opening": "Gecondoleerd. Neem gerust de tijd. Zal ik eerst uitleggen wat er nu geregeld moet worden, en daarna kijken "
                   "wat u met het voertuig wilt?",
        "focus": ["aankoop", "staat", "waarde", "stalling", "wanneer"],
        "prevent": ["nadenken"],
        "trial_close": None,
        "closing": ["Zal ik het voor u op papier zetten, zodat u het rustig kunt bekijken?",
                    "Wanneer schikt het u om er nog eens over te praten?"],
        "donts": ["Geen afsluitdruk, geen ‘vandaag’, geen korting of aanbieding.",
                  "Niet aandringen op een besluit over het voertuig."],
    },
    "terugbellen": {
        "hint": "Het echte bezwaar boven tafel krijgen",
        "label": "Terugbellen na ‘ik denk erover na’", "short": "Terugbellen", "competitor": "optioneel",
        "goal": "Het echte bezwaar boven tafel krijgen en de klant helpen een besluit te nemen.",
        "opening": "Ik bel even terug zoals afgesproken. Heeft u er nog eens naar kunnen kijken? Waar twijfelt u nog over?",
        "focus": ["beslisser", "wanneer", "teleurstelling", "kiezen"],
        "prevent": ["nadenken", "prijs"],
        "trial_close": "Als we dat punt kunnen ophelderen, kunt u dan een besluit nemen?",
        "closing": ["Zal ik de aanvraag klaarzetten, zodat u alleen nog hoeft te bevestigen?",
                    "Wat is er nog nodig om een besluit te nemen?"],
        "donts": ["Niet opnieuw het hele verhaal vertellen; vraag naar de twijfel."],
    },
    "club": {
        "hint": "Clubadvies erkennen, verschil feitelijk maken",
        "label": "Via club, dealer of doorverwijzing", "short": "Via club", "competitor": "optioneel",
        "goal": "Erkennen wat de club adviseert en het verschil feitelijk maken.",
        "opening": "Fijn dat u via de club bij ons komt. Mag ik vragen wat de club u heeft verteld, en hoe u het voertuig "
                   "gebruikt? Dan laat ik eerlijk zien wat bij u past.",
        "focus": ["kiezen", "evenementen", "circuit", "transport", "waarde"],
        "prevent": ["club", "loyaliteit"],
        "trial_close": "Als dit ook past bij wat de club belangrijk vindt, zou het dan iets voor u zijn?",
        "closing": ["Zal ik de voorwaarden naast elkaar zetten, zodat u ze ook aan de club kunt laten zien?"],
        "donts": ["Niet afgeven op de club of de clubafspraak."],
    },
    "orientatie": {
        "hint": "Eerst de situatie, dan pas een offerte",
        "label": "Weet het nog niet / algemene oriëntatie", "short": "Oriëntatie", "competitor": "optioneel",
        "goal": "De situatie helder krijgen en laten zien wat belangrijk is bij het verzekeren van een klassieker.",
        "opening": "Leuk dat u zich oriënteert. Mag ik eerst een paar vragen stellen over het voertuig en hoe u het gebruikt? "
                   "Dan weet u straks waar u op moet letten, bij ons of elders.",
        "focus": ["aankoop", "km", "waarde", "stalling", "kiezen", "wanneer"],
        "prevent": ["nadenken", "vertrouwen", "prijs"],
        "trial_close": "Als het zo geregeld kan worden, zou het dan iets voor u zijn?",
        "closing": ["Zal ik de belangrijkste punten mailen, zodat u rustig kunt vergelijken?"],
        "donts": ["Niet te snel naar een offerte: eerst de situatie."],
    },
    "klacht": {
        "hint": "Geen verkoopgesprek: luisteren en oplossen",
        "label": "Ontevreden klant of klacht", "short": "Klacht", "competitor": "geen", "sensitive": True, "sales": False,
        "goal": "Geen verkoopgesprek: luisteren, erkennen, het probleem oplossen of doorzetten naar wie het kan oplossen.",
        "opening": "Wat vervelend dat het zo gelopen is. Wilt u vertellen wat er is gebeurd? Dan kijk ik wat ik voor u kan doen.",
        "focus": ["teleurstelling", "ervaring_verzekeraar"],
        "prevent": [],
        "trial_close": None,
        "closing": ["Ik zet dit nu door en zorg dat u binnen de afgesproken tijd antwoord krijgt. Is dat goed?"],
        "donts": ["Niet gaan verkopen.", "Niets toezeggen wat u niet zelf kunt waarmaken."],
    },
}

# ---------------------------------------------------------------- 2. koopstijlen
STYLES: dict[str, dict] = {
    "analyticus": {"label": "Analyticus", "signal": "‘Waar staat dat precies?’",
                   "words": ["waar staat", "precies", "voorwaarden", "artikel", "zwart op wit", "details", "kleine lettertjes"],
                   "how": ["Noem feiten met de bron en de pagina.", "Stuur de klantvergelijking en de polisvoorwaarden mee.",
                           "Geef de klant tijd om te lezen; geen haast."],
                   "do": "Ik laat u de passage uit de voorwaarden zien en stuur het overzicht mee, zodat u het zelf kunt nalezen.",
                   "dont": "Vaag blijven of ‘vertrouw me maar’ zeggen.", "focus_phase": "vergelijken"},
    "prijsjager": {"label": "Prijsjager", "signal": "Eerste vraag: ‘Wat kost het?’",
                   "words": ["wat kost", "goedkoop", "goedkoper", "prijs", "premie", "korting", "duur"],
                   "how": ["Noem de prijs niet te vroeg, maar ontwijk hem ook niet: ‘Daar kom ik zo op, eerst wil ik zeker "
                           "weten dat het klopt voor uw situatie.’", "Reken per maand en met het eigen risico bij een schade.",
                           "Maak daarna de waarde concreet: wat krijgt de klant ervoor?"],
                   "do": "Het verschil is een paar euro per maand; daarvoor krijgt u bij een schade dit terug. Zal ik het u laten zien?",
                   "dont": "Meteen korting beloven of de prijs vermijden.", "focus_phase": "vergelijken"},
    "liefhebber": {"label": "Liefhebber / verteller", "signal": "Begint over de auto en het verhaal erachter",
                   "words": ["restauratie", "gerestaureerd", "mijn vader", "jaren aan gewerkt", "prachtig", "trots", "verhaal"],
                   "how": ["Laat het verhaal vertellen en vraag door: dat is de waarde voor deze klant.",
                           "Taxatie, waarde en stalling centraal; emotie mag.", "Vat het verhaal samen in de woorden van de klant."],
                   "do": "Wat een mooi verhaal. Juist daarom wilt u dat de waarde goed vastligt; zal ik laten zien hoe dat geregeld is?",
                   "dont": "Het verhaal afkappen om naar de premie te gaan.", "focus_phase": "ontdekken"},
    "haastig": {"label": "Haastige beslisser", "signal": "Korte antwoorden, ‘kom maar to the point’",
                "words": ["kort", "snel", "geen tijd", "to the point", "even snel", "haast"],
                "how": ["Hooguit drie punten, de belangrijkste eerst.", "Stel alleen de kernvragen.", "Vraag snel om de volgende stap."],
                "do": "Kort: drie punten die voor u tellen. Zal ik het daarna meteen voor u regelen?",
                "dont": "Lange uitleg of alle vragen afwerken.", "focus_phase": "afsluiten"},
    "twijfelaar": {"label": "Twijfelaar", "signal": "‘Ik weet het niet zo goed…’",
                   "words": ["weet niet", "twijfel", "lastig", "moeilijk", "misschien", "eigenlijk"],
                   "how": ["Rust en zekerheid: verklein de keuze tot twee opties.", "Vat vaak samen en vraag of het klopt.",
                           "Bied een concrete volgende stap zonder druk, bijvoorbeeld terugbellen op een afgesproken moment."],
                   "do": "Zullen we het klein maken: dit zijn de twee punten die voor u het verschil maken. Welke weegt het zwaarst?",
                   "dont": "Meer opties of druk geven.", "focus_phase": "ontdekken"},
    "kenner": {"label": "Kenner / clubman", "signal": "Gebruikt vakjargon, weet veel van het voertuig",
               "words": ["taxateur", "fiva", "matching numbers", "concours", "regelmatigheid", "rally", "club"],
               "how": ["Niet bluffen: wat u niet weet, zoekt u uit.", "Vraag naar zijn kennis; laat hem de expert zijn over het voertuig.",
                       "Wees precies over de voorwaarden."],
               "do": "U weet hier duidelijk veel van. Ik vertel u precies wat in de voorwaarden staat, en wat ik niet weet zoek ik uit.",
               "dont": "Doen alsof u alles weet.", "focus_phase": "vergelijken"},
    "trouw": {"label": "Trouwe klant elders", "signal": "‘Ik zit er al jaren’",
              "words": ["al jaren", "tevreden", "altijd al", "nooit problemen", "lang klant"],
              "how": ["Waardering uitspreken voor die tevredenheid.", "Vragen wat goed gaat én wat beter mag.",
                      "Geen kritiek op de huidige verzekeraar; bied een rustige vergelijking voor de verlenging."],
              "do": "Fijn dat u tevreden bent. Mag ik vragen wat er goed gaat, en of er iets is dat beter mag?",
              "dont": "Afgeven op de huidige verzekeraar.", "focus_phase": "ontdekken"},
}

# ---------------------------------------------------------------- 3. levensfase en soort klant (aanvulling op klanttypes)
PROFILES: dict[str, dict] = {
    "starter": {"label": "Jonge liefhebber", "hint": "Eerste klassieker, beperkt budget",
                "features": ["acc_min_leeftijd_bestuurder", "er_standaard", "geb_km_beperking"],
                "tips": ["Check de minimumleeftijd van de bestuurder in de voorwaarden; niet beloven.",
                         "Leg uit wat eigen risico en premie met elkaar te maken hebben."]},
    "restaurateur": {"label": "Restaurateur / project", "hint": "Voertuig in opbouw of net gerestaureerd",
                     "features": ["waa_taxatie", "waa_indexatie", "acc_stalling", "dek_brand"],
                     "tips": ["Vraag of het voertuig rijklaar is; een voertuig in opbouw vraagt mogelijk iets anders: check het.",
                              "De waarde stijgt door de restauratie: bespreek hertaxatie of indexatie."], "persona": "waarde"},
    "motor": {"label": "Motorrijder", "hint": "Klassieke motor", "vehicle": "motor",
              "features": ["dek_pechhulp", "geb_buitenland", "dek_diefstal", "dek_transport"],
              "tips": ["Vraag naar toertochten en buitenlandritten.", "Diefstal en stalling wegen bij motoren zwaar."]},
    "brommer": {"label": "Brommer / Solex", "hint": "Lage waarde, prijsbewust", "vehicle": "bromfiets",
                "features": ["er_standaard", "dek_diefstal", "acc_stalling"],
                "tips": ["Houd het eenvoudig en kort.", "Eigen risico weegt zwaar ten opzichte van de waarde."]},
    "senior": {"label": "Ervaren eigenaar", "hint": "Heeft het voertuig al tientallen jaren",
               "features": ["dek_pechhulp", "waa_taxatie", "dek_volledig_casco"],
               "tips": ["Rust, duidelijkheid en een vaste contactpersoon wegen zwaar.",
                        "Stuur de belangrijkste punten op papier na."]},
    "zeldzaam": {"label": "Import of zeldzaam model", "hint": "Onderdelen en waarde lastig te vervangen",
                 "features": ["waa_taxatie", "waa_totaal_verlies", "dek_transport", "dek_eigen_gebrek"],
                 "tips": ["Taxatie en waarde bij total loss zijn de kern.", "Vraag naar onderdelen en specialistische reparatie."],
                 "persona": "waarde"},
}

# ---------------------------------------------------------------- 4. wat vindt de klant het belangrijkst? (top 3)
PRIORITIES: dict[str, dict] = {
    "premie": {"label": "Een scherpe premie", "features": ["er_standaard"],
               "ladder": "Wat bedoelt u met een scherpe premie: wat u per maand betaalt, of wat u bij een schade zelf betaalt?"},
    "waarde": {"label": "De waarde vergoed bij total loss", "features": ["waa_taxatie", "waa_totaal_verlies", "waa_indexatie"],
               "ladder": "Wat zou u terug willen krijgen als het voertuig verloren gaat, en waarom dat bedrag?"},
    "pech": {"label": "Hulp bij pech", "features": ["dek_pechhulp"],
             "ladder": "Waar rijdt u het meest, en wat zou u nodig hebben als u daar stil komt te staan?"},
    "vrij": {"label": "Vrij rijden zonder beperkingen", "features": ["geb_km_beperking", "acc_dagelijks_gebruik", "geb_buitenland"],
             "ladder": "Aan welke beperking heeft u zich weleens gestoord: kilometers, gebruik of landen?"},
    "schade": {"label": "Schade aan eigen voertuig vergoed", "features": ["dek_volledig_casco", "dek_eigen_gebrek", "dek_vandalisme"],
               "ladder": "Aan wat voor schade denkt u dan vooral: een aanrijding, een mechanisch gebrek of vandalisme?"},
    "diefstal": {"label": "Diefstal en stalling goed geregeld", "features": ["dek_diefstal", "acc_stalling"],
                 "ladder": "Waarom houdt diefstal u bezig: de plek waar het staat, of het model?"},
    "evenementen": {"label": "Clubritten en evenementen", "features": ["geb_evenementen", "geb_circuit", "dek_transport"],
                    "ladder": "Welke ritten of evenementen staan er dit jaar op uw lijstje?"},
    "collectie": {"label": "Alles op één polis", "features": ["col_meerdere_voertuigen"],
                  "ladder": "Wat kost het u nu aan tijd of geld om alles los te regelen?"},
    "service": {"label": "Persoonlijk contact en snelle afhandeling", "features": [],
                "ladder": "Wat heeft u eerder bij een verzekeraar gemist in het contact?",
                "note": "Noem alleen wat u zeker weet over hoe Vetera werkt; hier zijn geen vastgelegde vergelijkingsgegevens voor."},
}
WHY = "Waarom is dat voor u belangrijk?"

# ---------------------------------------------------------------- 5. bezwaren voorkomen met een vraag vooraf
PREVENT: dict[str, dict] = {
    "prijs": {"q": "Waar let u op bij de premie: wat u per maand betaalt, het eigen risico, of wat u bij een schade terugkrijgt?",
              "why": "Als de klant zelf de onderdelen van ‘prijs’ benoemt, wordt het later geen vaag bezwaar.", "phase": "ontdekken"},
    "nadenken": {"q": "Beslist u dit alleen, of overlegt u nog met iemand? En wat heeft u nodig om deze week te kunnen kiezen?",
                 "why": "Wie mee beslist en wat er nodig is, weet u dan vóór de afsluiting.", "phase": "ontdekken"},
    "gedoe": {"q": "Weet u wanneer uw huidige polis afloopt of opgezegd kan worden?",
              "why": "Dan kunt u het regelen aanbieden, voordat ‘overstappen is gedoe’ valt.", "phase": "ontdekken"},
    "vertrouwen": {"q": "Hoe kiest u normaal een verzekeraar: via een club, via bekenden, of op ervaring?",
                   "why": "U hoort wat vertrouwen voor deze klant betekent en kunt daar feitelijk op ingaan.", "phase": "opening"},
    "club": {"q": "Zit u bij een club? Wat vindt u van wat de club adviseert?",
             "why": "De clubafspraak komt dan op tafel als onderwerp, niet als bezwaar aan het eind.", "phase": "ontdekken"},
    "loyaliteit": {"q": "Wat bevalt u aan de huidige verzekering, en wat zou beter mogen?",
                   "why": "Tevredenheid erkennen én het verbeterpunt horen, voordat ‘ik zit er al jaren’ komt.", "phase": "ontdekken"},
    "dekking": {"q": "Welke onderdelen van de dekking zijn voor u het belangrijkst?",
                "why": "Dan vergelijkt u op wat de klant belangrijk vindt, niet op alles.", "phase": "ontdekken"},
}

# ---------------------------------------------------------------- 6. lagen van het situatieprofiel
LAYERS = {"voertuig": "Het voertuig", "gebruik": "Het gebruik", "stalling": "Stalling en risico",
          "ervaring": "Ervaring", "wensen": "Wensen", "besluit": "Het besluit"}

# Extra intakevragen zonder vergelijkingskenmerk: ze sturen situatie, prioriteiten en bezwaar-preventie.
EXTRA_QUESTIONS: list[dict] = [
    {"key": "aankoop", "layer": "voertuig", "features": [], "skip_situations": ["klacht"],
     "q": "Hoe lang heeft u het voertuig al?",
     "open": "Vertelt u eens over het voertuig: hoe bent u eraan gekomen?",
     "probe": "Wat sprak u er zo in aan?",
     "implication": "Wat zou het voor u betekenen als er in de eerste maanden iets mee gebeurt?",
     "payoff": "Hoe belangrijk is het dat het vanaf de eerste rit goed geregeld is?",
     "options": [{"value": "net", "label": "Net gekocht / nog niet", "relevant": True, "situation": "nieuw",
                  "summary": "u heeft het voertuig net gekocht"},
                 {"value": "jaren", "label": "Al jaren", "relevant": True, "summary": "u heeft het voertuig al jaren"},
                 {"value": "erfenis", "label": "Geërfd", "relevant": True, "situation": "gevoelig",
                  "summary": "het voertuig is geërfd"}]},
    {"key": "staat", "layer": "voertuig", "features": [], "skip_situations": ["klacht"],
     "q": "Is het voertuig rijklaar, of wordt er nog aan gewerkt?",
     "open": "Hoe is het voertuig er nu aan toe?",
     "probe": "Wat is er de laatste tijd aan gedaan?",
     "implication": "Wat als de waarde door het werk flink stijgt, maar dat niet in de polis staat?",
     "payoff": "Hoe belangrijk is het dat de verzekering meegroeit met het werk dat u erin steekt?",
     "options": [{"value": "rijklaar", "label": "Rijklaar", "relevant": True, "summary": "het voertuig is rijklaar"},
                 {"value": "restauratie", "label": "In restauratie / project", "relevant": True, "profile": "restaurateur",
                  "summary": "er wordt nog aan het voertuig gewerkt",
                  "note": "Check of en hoe een voertuig in opbouw verzekerd kan worden; niet beloven."}]},
    {"key": "schade_verleden", "layer": "ervaring", "features": [], "skip_situations": ["klacht"],
     "q": "Heeft u de afgelopen jaren een schade gehad, met dit of een ander voertuig?",
     "open": "Hoe zijn uw ervaringen met schades tot nu toe?",
     "probe": "Hoe is dat toen afgehandeld?",
     "implication": "Wat heeft u toen gemist, of wat zou u een volgende keer anders willen?",
     "payoff": "Hoe belangrijk is het dat dat dit keer beter geregeld is?",
     "options": [{"value": "ja", "label": "Ja", "relevant": True, "summary": "u heeft eerder een schade gehad",
                  "note": "Schadeverleden kan meetellen bij acceptatie: check het, beloof niets."},
                 {"value": "nee", "label": "Nee", "relevant": True, "summary": "u heeft geen schades gehad"}]},
    {"key": "ervaring_verzekeraar", "layer": "ervaring", "features": [], "skip_situations": ["nieuw", "gevoelig"],
     "q": "Wat ging er goed of minder goed bij uw (vorige) verzekering?",
     "open": "Hoe bevalt uw huidige verzekering?",
     "probe": "Wat zou u anders willen?",
     "implication": "Wat zou het betekenen als dat punt bij een schade tegenvalt?",
     "payoff": "Hoe belangrijk is het dat juist dat punt goed geregeld is?",
     "options": [{"value": "tevreden", "label": "Tevreden", "relevant": True, "prevents": "loyaliteit", "style": "trouw",
                  "summary": "u bent tevreden over uw huidige verzekering"},
                 {"value": "prijs", "label": "Te duur", "relevant": True, "prevents": "prijs", "priority": "premie",
                  "summary": "u vindt uw huidige premie hoog"},
                 {"value": "dekking", "label": "Dekking mist iets", "relevant": True, "prevents": "dekking",
                  "summary": "u mist iets in uw huidige dekking"},
                 {"value": "service", "label": "Contact / service", "relevant": True, "priority": "service",
                  "summary": "het contact met uw verzekeraar kan beter"}]},
    {"key": "teleurstelling", "layer": "wensen", "features": [],
     "q": "Wat zou voor u een teleurstelling zijn bij een schade?",
     "open": "Stel dat er iets gebeurt: wat verwacht u dan van uw verzekering?",
     "probe": "Wat zou u in dat geval het meest teleurstellen?",
     "implication": "Wat zou dat financieel of praktisch voor u betekenen?",
     "payoff": "Hoe belangrijk is het dat juist dát goed geregeld is?",
     "options": [{"value": "waarde", "label": "Te weinig terugkrijgen", "relevant": True, "priority": "waarde",
                  "summary": "u wilt bij schade de waarde terugkrijgen"},
                 {"value": "eigen_risico", "label": "Veel zelf betalen", "relevant": True, "priority": "premie",
                  "summary": "u wilt bij schade weinig zelf betalen"},
                 {"value": "afhandeling", "label": "Lang wachten / gedoe", "relevant": True, "priority": "service",
                  "summary": "u wilt een vlotte afhandeling"},
                 {"value": "pech", "label": "Stil staan zonder hulp", "relevant": True, "priority": "pech",
                  "summary": "u wilt hulp als u stil komt te staan"}]},
    {"key": "beslisser", "layer": "besluit", "features": [], "skip_situations": ["klacht"],
     "q": "Beslist u dit alleen, of overlegt u nog met iemand?",
     "open": "Hoe gaat u straks een keuze maken?",
     "probe": "Met wie bespreekt u het, en waar let die op?",
     "implication": "Wat als die persoon een vraag heeft die we nu niet beantwoorden?",
     "payoff": "Zou het helpen als ik het overzicht zo maak dat u het samen kunt bekijken?",
     "options": [{"value": "alleen", "label": "Alleen", "relevant": True, "summary": "u beslist zelf"},
                 {"value": "samen", "label": "Samen met iemand", "relevant": True, "prevents": "nadenken",
                  "summary": "u beslist samen met iemand"}]},
    {"key": "wanneer", "layer": "besluit", "features": [], "skip_situations": ["klacht"],
     "q": "Wanneer moet het geregeld zijn?",
     "open": "Wat is voor u een goed moment om het geregeld te hebben?",
     "probe": "Is er een datum waarop het uiterlijk moet?",
     "implication": "Wat als het op die datum nog niet rond is?",
     "payoff": "Hoe prettig is het als het ruim op tijd geregeld is?",
     "options": [{"value": "direct", "label": "Zo snel mogelijk", "relevant": True, "style": "haastig",
                  "summary": "het moet snel geregeld zijn"},
                 {"value": "verlenging", "label": "Bij de verlenging", "relevant": True, "prevents": "gedoe",
                  "summary": "het gaat om de verlenging"},
                 {"value": "orientatie", "label": "Nog geen haast", "relevant": True, "prevents": "nadenken",
                  "summary": "u oriënteert zich nog"}]},
    {"key": "looptijd", "layer": "besluit", "features": [], "skip_situations": ["nieuw", "gevoelig", "uitbreiding", "klacht"],
     "q": "Weet u wanneer uw huidige polis afloopt of opgezegd kan worden?",
     "open": "Hoe is uw huidige polis geregeld qua looptijd?",
     "probe": "Heeft u daar recent nog naar gekeken?",
     "implication": "Wat als u te laat bent met opzeggen en nog een jaar vastzit?",
     "payoff": "Zou het helpen als we samen de juiste datum vastleggen?",
     "options": [{"value": "ja", "label": "Ja", "relevant": True, "prevents": "gedoe", "summary": "u weet wanneer de polis afloopt"},
                 {"value": "nee", "label": "Weet ik niet", "relevant": True, "prevents": "gedoe",
                  "summary": "de einddatum van de polis is nog niet bekend"}]},
    {"key": "kiezen", "layer": "besluit", "features": [], "skip_situations": ["klacht", "gevoelig"],
     "q": "Hoe kiest u normaal een verzekeraar: via een club, via bekenden, door te vergelijken of op ervaring?",
     "open": "Waar let u op als u een verzekeraar kiest?",
     "probe": "Wat gaf de vorige keer de doorslag?",
     "implication": "Wat als u kiest op één punt en een ander punt later tegenvalt?",
     "payoff": "Zou een overzicht naast elkaar u helpen om te kiezen?",
     "options": [{"value": "club", "label": "Via een club", "relevant": True, "prevents": "club", "situation": "club",
                  "summary": "u kiest graag via de club"},
                 {"value": "bekenden", "label": "Via bekenden", "relevant": True, "prevents": "vertrouwen",
                  "summary": "u gaat af op ervaringen van bekenden"},
                 {"value": "vergelijken", "label": "Zelf vergelijken", "relevant": True, "style": "analyticus",
                  "summary": "u vergelijkt graag zelf"},
                 {"value": "ervaring", "label": "Op eigen ervaring", "relevant": True, "prevents": "loyaliteit",
                  "summary": "u kiest op eigen ervaring"}]},
]

# laag per bestaande ontdekvraag (uit sales.DISCOVERY)
LAYER_OF = {"km": "gebruik", "dagelijks": "gebruik", "circuit": "gebruik", "evenementen": "gebruik", "buitenland": "gebruik",
            "bestuurders": "gebruik", "transport": "gebruik", "stalling": "stalling", "waarde": "voertuig", "meerdere": "voertuig",
            "pech": "ervaring", "gebrek": "ervaring", "schuld": "wensen", "eigen_risico": "wensen"}


# ---------------------------------------------------------------- signalen herkennen in wat de klant zegt
SITUATION_WORDS = {
    "nieuw": ["net gekocht", "gekocht", "nieuwe auto", "nieuwe motor", "nog niet verzekerd", "nog geen verzekering", "opgehaald"],
    "gevoelig": ["geerfd", "erfenis", "overleden", "overlijden", "nalatenschap", "van mijn vader geweest", "van mijn moeder geweest"],
    "schade": ["schade gehad", "afgewezen", "geweigerd", "uitkering", "niet uitgekeerd", "ongeluk"],
    "behoud": ["opzeggen bij jullie", "weg bij vetera", "andere offerte", "elders goedkoper", "overstappen van vetera"],
    "uitbreiding": ["tweede", "nog een", "erbij", "verzameling", "collectie"],
    "premie": ["premie omhoog", "duurder geworden", "indexatie", "verhoging"],
    "club": ["club", "vereniging", "dealer", "doorverwezen", "aangeraden"],
    "klacht": ["klacht", "ontevreden", "boos", "slecht geholpen"],
}
FLAG_WORDS = {
    "samen": (["partner", "vrouw", "man", "zoon", "dochter", "overleggen"], "Iemand beslist mee: stel de beslisvraag en "
              "maak het overzicht zo dat ze het samen kunnen bekijken.", "nadenken"),
    "deadline": (["volgende week", "morgen", "deze week", "ophalen", "zaterdag", "verloopt"], "Er is een datum: vraag wanneer "
                 "het uiterlijk geregeld moet zijn.", None),
    "prijs_vroeg": (["wat kost", "hoeveel kost", "premie is"], "Prijs komt vroeg: ‘Daar kom ik zo op; eerst wil ik zeker weten "
                    "dat het klopt voor uw situatie.’", "prijs"),
}


def _has(nq: str, words: list[str]) -> bool:
    return any(f" {normalize_text(w)}" in nq for w in words)


def signals(text: str) -> dict:
    nq = f" {normalize_text(text)} "
    sit = next((k for k, ws in SITUATION_WORDS.items() if _has(nq, ws)), None)
    style = next((k for k, s in STYLES.items() if _has(nq, s["words"])), None)
    flags = [{"key": k, "text": t, "prevent": pv} for k, (ws, t, pv) in FLAG_WORDS.items() if _has(nq, ws)]
    return {"situation": sit, "situation_label": SITUATIONS[sit]["label"] if sit else None,
            "style": style, "style_label": STYLES[style]["label"] if style else None, "flags": flags}


# ---------------------------------------------------------------- catalogus en gespreksplan
def _objection_label(k: str) -> str:
    from .sales import OBJECTIONS
    return OBJECTIONS[k]["label"] if k in OBJECTIONS else k


def catalog() -> dict:
    return {
        "situations": [{"key": k, "label": s["label"], "short": s["short"], "competitor": s["competitor"], "goal": s["goal"], "hint": s["hint"],
                        "sensitive": bool(s.get("sensitive")), "sales": s.get("sales", True)} for k, s in SITUATIONS.items()],
        "styles": [{"key": k, "label": s["label"], "signal": s["signal"]} for k, s in STYLES.items()],
        "profiles": [{"key": k, "label": p["label"], "hint": p["hint"], "vehicle": p.get("vehicle"), "persona": p.get("persona"),
                      "tips": p["tips"]} for k, p in PROFILES.items()],
        "prevent": {k: dict(v, label=_objection_label(k)) for k, v in PREVENT.items()},
        "priorities": [{"key": k, "label": p["label"], "ladder": p["ladder"], "note": p.get("note")} for k, p in PRIORITIES.items()],
        "layers": LAYERS, "why": WHY,
    }


def _heard(db: Session, situation: str | None, provider_id: int | None) -> Counter:
    since = datetime.now() - timedelta(days=365)
    q = select(Mention.objection).where(Mention.created_at >= since, Mention.objection.is_not(None))
    if provider_id:
        q = q.where(Mention.provider_id == provider_id)
    elif situation:
        q = q.where(Mention.situation == situation)
    return Counter(k for k in db.scalars(q) if k in PREVENT)


def prevent_list(db: Session, situation: str | None, provider_id: int | None = None, extra: list[str] | None = None) -> list[dict]:
    """Welke bezwaren voorkomen we in dit gesprek, met welke vraag? Situatie + wat het team vaak hoort + signalen."""
    heard = _heard(db, situation, provider_id)
    keys = list(dict.fromkeys((extra or []) + (SITUATIONS.get(situation or "", {}).get("prevent") or ["prijs", "nadenken"])
                              + [k for k, _ in heard.most_common()]))
    from .sales import OBJECTIONS
    return [{"key": k, "label": OBJECTIONS[k]["label"], "q": PREVENT[k]["q"], "why": PREVENT[k]["why"],
             "phase": PREVENT[k]["phase"], "heard": heard.get(k, 0)} for k in keys if k in PREVENT][:4]


def plan(db: Session, situation: str | None, style: str | None = None, profile: str | None = None,
         provider_id: int | None = None, vehicle: str | None = "auto", persona: str | None = None,
         priorities: str | None = None) -> dict:
    """Gespreksplan voor deze situatie, koopstijl en klant: doel, agenda, eerste vragen, bezwaren vóór zijn,
    eerlijke punten die u zelf vroeg noemt, en de afsluiting."""
    from .sales import _ctx, _priority_features
    sit = SITUATIONS.get(situation or "") or SITUATIONS["orientatie"]
    st, pr = STYLES.get(style or ""), PROFILES.get(profile or "")
    try:
        C = _ctx(db, provider_id, vehicle, None, persona or (pr or {}).get("persona"))
        verd, cname, market = C.verd, C.name, C.market
    except ValueError:
        verd, cname, market = {}, None, not provider_id
    ps, pfeat = _priority_features(priorities)
    focus = pfeat + ((pr or {}).get("features") or [])
    # verwachtingen managen: wat bij Vetera niet (zo goed) past én voor deze klant telt, noem je zelf
    early = [x for x in verd.values() if x["verdict"] == "concurrent" and x["key"] in focus][:2]
    agenda = ["Situatie en voertuig", "Wat u belangrijk vindt", "Wat daarbij past (en wat niet)", "Uw vragen", "Volgende stap"]
    if not sit.get("sales", True):
        agenda = ["Luisteren wat er is gebeurd", "Samenvatten en erkennen", "Wat ik nu kan doen", "Afspraak over het vervolg"]
    return {
        "situation": {"key": situation or "orientatie", "label": sit["label"], "goal": sit["goal"],
                      "sensitive": bool(sit.get("sensitive")), "sales": sit.get("sales", True)},
        "competitor": cname, "market": market,
        "opening": sit["opening"], "agenda": agenda,
        "focus_questions": sit["focus"], "prevent": prevent_list(db, situation, provider_id),
        "early_honest": [{"feature": x["feature"], "vetera": x["vetera"], "other": x["other"],
                          "say": f"Eerlijk is eerlijk: op {x['feature'].lower()} is het bij {cname} {x['other']}, bij Vetera "
                                 f"{x['vetera']}. Ik noem het nu, zodat u het kunt meewegen."} for x in early],
        "trial_close": sit.get("trial_close"), "closing": sit["closing"], "donts": sit["donts"],
        "style": {"key": style, "label": st["label"], "how": st["how"], "do": st["do"], "dont": st["dont"],
                  "focus_phase": st["focus_phase"]} if st else None,
        "profile": {"key": profile, "label": pr["label"], "tips": pr["tips"], "vehicle": pr.get("vehicle")} if pr else None,
        "priorities": [{"key": p["key"], "label": p["label"], "ladder": p["ladder"], "note": p.get("note")} for p in ps],
    }


# ---------------------------------------------------------------- oefenen: stijl en situatie herkennen
def style_quiz(n: int = 4, seed: int | None = None) -> list[dict]:
    rnd = random.Random(seed)
    out = []
    keys = list(STYLES)
    for k in rnd.sample(keys, min(n, len(keys))):
        s = STYLES[k]
        others = rnd.sample([x for x in keys if x != k], 3)
        opts = [s["do"]] + [STYLES[o]["do"] for o in others]
        rnd.shuffle(opts)
        out.append({"kind": "stijl", "says": f"De klant: {s['signal']}", "q": "Welke reactie past het best bij deze klant?",
                    "options": opts, "answer": opts.index(s["do"]),
                    "explain": f"{s['label']}: " + " ".join(s["how"][:2]) + f" Niet: {s['dont'].lower()}"})
    sits = [k for k in SITUATIONS if SITUATIONS[k].get("sales", True)]
    for k in rnd.sample(sits, min(max(1, n // 2), len(sits))):
        s = SITUATIONS[k]
        others = rnd.sample([x for x in SITUATIONS if x != k], 3)
        opts = [s["goal"]] + [SITUATIONS[o]["goal"] for o in others]
        rnd.shuffle(opts)
        out.append({"kind": "situatie", "says": f"Situatie: {s['label'].lower()}.", "q": "Wat is het doel van dit gesprek?",
                    "options": opts, "answer": opts.index(s["goal"]),
                    "explain": f"Open zo: “{s['opening']}” Let op: {s['donts'][0].lower()}"})
    rnd.shuffle(out)
    return out


# ---------------------------------------------------------------- leren: wat werkt per situatie en koopstijl
def situation_stats(db: Session, days: int = 180) -> dict:
    since = datetime.now() - timedelta(days=days)
    ms = db.scalars(select(Mention).where(Mention.created_at >= since)).all()

    def agg(attr: str, labels: dict) -> list[dict]:
        rows = {}
        for m in ms:
            k = getattr(m, attr)
            if not k or k not in labels:
                continue
            r = rows.setdefault(k, {"key": k, "label": labels[k]["label"], "used": 0, "kept": 0, "lost": 0, "objections": Counter()})
            r["used"] += 1
            r["kept"] += m.outcome == "behouden"
            r["lost"] += m.outcome == "verloren"
            if m.objection:
                r["objections"][m.objection] += 1
        from .sales import _label
        out = []
        for r in rows.values():
            n = r["kept"] + r["lost"]
            out.append({**{k: v for k, v in r.items() if k != "objections"}, "rate": round(100 * r["kept"] / n) if n else None,
                        "top_objection": _label(db, r["objections"].most_common(1)[0][0]) if r["objections"] else None})
        return sorted(out, key=lambda r: -r["used"])

    return {"situations": agg("situation", SITUATIONS), "styles": agg("style", STYLES), "days": days}
