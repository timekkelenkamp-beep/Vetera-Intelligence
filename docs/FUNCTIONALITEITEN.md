# Gerealiseerde functionaliteit, testdekking en beperkingen

Stand: eerste oplevering (fase 1 t/m 7 gebouwd; fase 7 als toestemmingsarchitectuur zonder bron-specifieke connectors).

Legenda testdekking: **A** = geautomatiseerd getest (pytest / Playwright) · **H** = handmatig/visueel gecontroleerd
in de browser · **X** = afhankelijk van externe dienst, toestemming of bron (niet end-to-end getest).

## Fase 1 — Functionele basis

| Functie | Status | Test |
|---|---|---|
| FastAPI-backend, SQLite, SQLAlchemy, Alembic-migraties (incl. FTS5-index) | Gereed | A |
| Windows-installatie/start (`install.bat`, `start.bat`), server op 127.0.0.1:3000 | Gereed | H (scripts niet op Windows uitgevoerd in de bouwomgeving, zie beperkingen) |
| Alleen lokale toegang (host-/clientcontrole), beveiligingsheaders | Gereed | A |
| Apple-achtige interface, vaste zijbalk met 9 onderdelen, animaties | Gereed | H, A |
| Dashboard met echte tellingen, onboarding, lege toestanden | Gereed | A, H |
| Concurrentenbeheer: zoeken, filteren, sorteren, toevoegen, bewerken, samenvoegen, verwijderen | Gereed | A |
| Status *Te beoordelen*, startlijst uit de opdracht (ongeverifieerd gemarkeerd) | Gereed | A |
| Onderscheid verzekeraar / gevolmachtigde / tussenpersoon / distributeur; risicodragers; canonieke producten tegen dubbeltelling | Gereed | A |
| Logobeheer: kandidaten van officiële website (robots.txt), upload, SVG-sanering, transparante achtergrond (flood-fill vanaf de rand, zonder vervorming), goedkeuring, tekstweergave als fallback | Gereed | H (ophalen van echte websites: X) |
| Bronregister met alle gevraagde velden, toegangsstatus, zichtbaarheid | Gereed | A |
| Audittrail van wijzigingen | Gereed | A |

## Fase 2 — Documentanalyse

| Functie | Status | Test |
|---|---|---|
| PDF-upload (meerdere tegelijk), validatie type/grootte, duplicaatdetectie (SHA-256) | Gereed | A |
| Openbare PDF ophalen via URL (robots.txt, blokkade lokaal netwerk) | Gereed | A (blokkades), X (echte sites) |
| Tekst per pagina, extractiekwaliteit per pagina, optionele OCR (Tesseract) | Gereed | A (extractie), X (OCR) |
| Herkenning aanbieder, product, documenttype, datum, versie | Gereed (heuristisch, ter bevestiging) | A |
| Clausule-/artikelherkenning | Gereed (heuristisch) | A |
| Versiebeheer: oude versies blijven bewaard, automatische vergelijking, classificatie van wijzigingen | Gereed | A |
| Gestandaardiseerde rubrieken (42 kenmerken in 6 rubrieken), uitbreidbaar in Instellingen | Gereed | A |
| Lokale passagezoeker: alleen *menselijke beoordeling* of *niet gevonden*, nooit *uitgesloten* | Gereed | A |
| Bevindingen met document, pagina, artikel en citaat; citaatverificatie tegen brontekst | Gereed | A |
| Menselijke correctie/goedkeuring vergrendelt bevinding; historie blijft bewaard | Gereed | A |
| Voorwaardenvergelijker: kaarten, matrix, filters, zoeken, kolommen, sorteren, verschiluitleg | Gereed | A (API), H (UI) |
| Export voorwaardenvergelijking naar Excel en PDF | Gereed | A |
| Geïntegreerde PDF-viewer met paginanavigatie en gemarkeerde passage in de geëxtraheerde tekst | Gereed | H (gebruikt de ingebouwde PDF-viewer van Edge/Chrome) |
| Full-text zoeken door alle documenten | Gereed | A |

## Fase 3 — Premielab

| Functie | Status | Test |
|---|---|---|
| Rekenprofielen (5 voorbeeldprofielen, gemarkeerd), bewerken met bescherming tegen onvergelijkbaar maken | Gereed | A |
| Premiewaarnemingen met alle gevraagde velden en 6 waarnemingstypen; omrekening naar jaarpremie | Gereed | A |
| Nooit geschatte premies (bedrag verplicht, of type *niet beschikbaar*) | Gereed | A |
| Vergelijking per profiel en peildatum: absoluut/procentueel, totale jaarlast incl. lidmaatschap/kosten, vergelijkbaarheidswaarschuwingen | Gereed | A |
| Historie per gelijkwaardige reeks, uitsplitsing naar dekking, categorie, waarde, kilometers | Gereed | A (API), H (grafieken) |
| Melding bij relevant premieverschil t.o.v. Vetera | Gereed | A |
| Excel Import Studio: XLSX/XLS/CSV, werkbladkeuze, kopregeldetectie, automatische kolomherkenning, handmatige koppeling, typecontrole, verplichte velden, duplicaten (binnen bestand en t.o.v. database), goedkeuringsstap, sjablonen, terugdraaien, origineel bestand lokaal bewaard, standaard historisch | Gereed | A |

## Fase 4 — AI Intelligence

| Functie | Status | Test |
|---|---|---|
| Claude-integratie (officiële SDK), modelkeuze, effort, maandbudget en limiet per verzoek, gebruiksregistratie | Gereed | A (blokkades/budget), X (echte API) |
| Preview vóór verzending: wat, waarheen, geraamde kosten; niet-publieke data uitgesloten | Gereed | A |
| Onderzoeksassistent met gestructureerd antwoord (7 onderdelen) en bronvalidatie | Gereed | A (validatielogica met gesimuleerd model), X |
| AI-voorwaardenanalyse van documenten met citaatverificatie en beschermingsregels | Gereed | A (gesimuleerd model), X |
| Verkoopargumenten: lokaal (zonder AI) en met AI; feit / klantvoordeel / verkoopargument; ook concurrentvoordelen | Gereed | A (lokaal), X (AI) |
| Verbeterradar: lokale signalering, AI-voorstellen, innovatiehypotheses, 14 velden, werkproces, dossiers | Gereed | A (lokaal), X (AI) |
| Wijzigingsanalyse van documentversies met AI | Gereed | X |
| Scores per aspect met aanpasbare wegingen, scenario's, minimale datadekking, transparante methode | Gereed | A |

## Fase 5 — Marktmonitor

| Functie | Status | Test |
|---|---|---|
| Broncontrole: robots.txt, ETag/Last-Modified, vertraging per host, max. 50 MB | Gereed | A (gesimuleerde webserver) |
| Nieuwe documentversies automatisch importeren en vergelijken; productpagina-wijzigingen (zichtbare tekst); nieuwe PDF-links ontdekken | Gereed | A |
| Wekelijkse Windows-taak (`StartWhenAvailable`), gemiste controle tonen en inhalen | Gereed | A (detectie), H/X (Taakplanner op Windows) |
| Meldingen: markeren, archiveren, filteren, alles gelezen | Gereed | A (API), H |
| Concurrentieontdekking via AI-webonderzoek (status *Te beoordelen*) | Gereed | X |

## Fase 6 — Rapportage en afwerking

| Functie | Status | Test |
|---|---|---|
| 7 rapporttypen als PDF en Excel, printweergave in de browser | Gereed | A |
| Managementsamenvatting, tabellen, grafiek (premie), bronnen, beperkingen | Gereed | A, H |
| Datakwaliteitsscherm (duplicaten, koppelingen, verouderde/onvergelijkbare premies, tegenstrijdige bronnen, extractie, niet-onderbouwde AI) | Gereed | A |
| Back-up (ZIP), herstel met veiligheidsback-up en integriteitscontrole, verwijderen per categorie | Gereed | A |

## Fase 7 — Automatische proefberekeningen (optioneel)

Gebouwd als **architectuur en beheerinterface**: register van calculators met gebruiksvoorwaarden,
toestemmingsstatus (onderbouwing verplicht bij *toegestaan*), controlelogboek en een handmatige workflow die
het resultaat als *vastgelegde proefberekening* opslaat (getoonde premie ≠ uitgebrachte offerte).

**Er zijn bewust geen bron-specifieke connectors meegeleverd.** Of geautomatiseerd gebruik van een specifieke
calculator is toegestaan, moet per bron worden vastgesteld (gebruiksvoorwaarden of schriftelijke toestemming).
De knop *Automatisch* weigert en logt dit zolang er geen toegestane, gebouwde connector is.

## Uitbreiding — inzichten en vormgeving

| Functie | Status | Test |
|---|---|---|
| Kleurrijkere, rustige vormgeving: gekleurde module-iconen, vaste kleur per aanbieder, matrix als heatmap, kleurverloop op het dashboard | Gereed | H |
| Positioneringskaart (premie × voorwaardenscore, kwadranten t.o.v. mediaan; producten zonder data apart vermeld) | Gereed | A |
| Adviestool: klantvragen → passende producten met onderbouwing; onbekend blijft onbekend | Gereed | A, H |
| Wat-als-simulator: hypothetische voorwaarden/premie, effect op scores en ranglijst; niets wordt opgeslagen | Gereed | A |
| Concurrentiekaart per aanbieder (prijsniveau, sterke/zwakke punten, tegenargumenten, gespreksvragen), afdrukbaar | Gereed | A, H |
| Tijdlijn per aanbieder (documenten, wijzigingen, premies, bevindingen, status) met filters | Gereed | A, H |
| Marktbericht: automatisch na elke broncontrole, ook als rapport (PDF/Excel) | Gereed | A |
| Automatisch onderzoek per aanbieder: AI-webonderzoek beperkt tot het officiële domein, server haalt pagina's en PDF's op (robots.txt), premie-indicaties alleen als het bedrag letterlijk op de pagina staat, gebruiker kiest wat wordt geïmporteerd, daarna optioneel AI-analyse van alle nieuwe documenten | Gereed | A (gesimuleerde AI en website), X (echte websites) |
| Opzoeken op naam: naam invullen → officiële website opzoeken → website doorzoeken → importeren → logo → optioneel AI-analyse, als achtergrondtaak met voortgang | Gereed | A (gesimuleerde AI), X (echte websites) |
| Lange acties (onderzoek, importeren, analyseren) als achtergrondtaak, zodat de hostingdienst geen time-out (502) geeft | Gereed | A |
| Vergelijken per dekkingsniveau (WA, WA + brand/diefstal, beperkt casco, volledig casco): bevindingen per niveau of voor alle dekkingen, per product welke niveaus worden aangeboden en onder welke naam, AI-analyse per niveau, scores volgens de dekking van het rekenprofiel | Gereed | A, H |
| Overzicht als startpunt van de vergelijker: kernkenmerken (zelf te kiezen) als symbolen, per concurrent 'ruimer/beperkter dan Vetera' en prijsniveau, onbekende kenmerken geteld in plaats van getoond; kortere AI-antwoorden met details inklapbaar | Gereed | A, H |
| Snelzoeken (Ctrl+K / ⌘K) over aanbieders, producten, documenten, clausules en volledige tekst | Gereed | A |

---

## Bekende beperkingen en openstaande punten

1. **Concurrentiegegevens zijn niet vooraf gevuld.** De startlijst uit de opdracht is opgenomen maar niet
   geverifieerd; of deze partijen relevante producten aanbieden, moet worden vastgesteld (handmatig of via AI-
   webonderzoek). Er zijn geen officiële logo's meegeleverd; deze worden per aanbieder opgehaald en goedgekeurd.
2. **Vetera-product en -voorwaarden** moeten zelf worden vastgelegd op basis van de actuele, openbare publicaties.
3. **Windows-scripts** zijn geschreven en gecontroleerd op syntaxis, maar konden in de Linux-bouwomgeving niet op
   Windows zelf worden uitgevoerd. De Python- en Node-onderdelen zijn platformonafhankelijk getest.
4. **Clausule- en documentherkenning is heuristisch.** Afwijkende opmaak kan tot minder herkende artikelen leiden;
   de tekst blijft per pagina doorzoekbaar en citeerbaar.
5. **OCR** vereist een lokale Tesseract-/Poppler-installatie en is niet in de standaardinstallatie opgenomen.
6. **AI-functies** zijn getest met een gesimuleerd model (validatie, blokkades, budget). Echte antwoorden vereisen
   een API-sleutel en internet; kwaliteit en kosten hangen af van model en hoeveelheid data.
7. **Kostenramingen** gebruiken de publieke lijstprijzen per model en een vaste USD→EUR-factor; de werkelijke
   factuur kan afwijken.
8. **Wijzigingsclassificatie** (dekkingsuitbreiding, nieuwe uitsluiting, …) is indicatief op basis van
   tekstpatronen en wordt als zodanig getoond; inhoudelijke beoordeling blijft nodig.
9. De PDF-viewer gebruikt de ingebouwde viewer van de browser (Edge/Chrome); de gemarkeerde passage staat in het
   tekstpaneel ernaast.
10. De applicatie is ontworpen voor één gebruiker op één computer; er is geen gebruikersbeheer.


## Rollen: adviseur en teamleider
Bovenaan kies je **Adviseur** of **Teamleider**; de keuze wordt per browser onthouden.

- **Adviseur – gesprekshulp**: kies de concurrent die de klant noemt (en eventueel de dekking). Je ziet in één
  oogopslag waar Vetera beter is, waar de concurrent beter is en wat anders geregeld is, met de bron per punt, plus
  kant-en-klare antwoorden op “bij X is het beter/goedkoper”. Met één klik leg je vast dat een klant een concurrent
  noemde (en waarom); er worden geen klantgegevens opgeslagen.
- **Teamleider – marktbeeld**: waar verliezen en winnen we, voor- en nadelen per concurrent, prijspositie, hoe vaak
  concurrenten in gesprekken genoemd worden, gewijzigde voorwaarden, hoeveel bevindingen door een mens zijn
  gecontroleerd en aanbevolen acties.

## Segmenten: oldtimer, youngtimer, sportauto
Elk product heeft een segment. De adviseur ziet alleen Nederlandse oldtimerpolissen. De teamleider kiest op de
startpagina en bij Vergelijken ook Youngtimer of Sportauto en ziet buitenlandse polissen (bijv. Hagerty, VK), steeds
vergeleken met de Vetera-oldtimerpolis.

## Startpakket
Onder Meer → Startpakket: Vetera en de vaste concurrenten worden klaargezet en hun actuele voorwaarden,
verzekeringskaarten en productpagina's worden van de eigen websites opgehaald: ASR, KNAC, Howden (ook youngtimer- en
sportwagensite), Univé, Veenstra & de Jong, Kuiper, TVM, GIO, ANWB, Unigarant, Nationale-Nederlanden, Interpolis
(via Rabobank), De Goudse, De Zeeuwse, ZLM, VvAA, Alpina, Avéro Achmea, Porsche Verzekeringen en Hagerty (VK).
Partijen die gezocht maar niet opgenomen zijn, staan met reden op de pagina (bijv. Footman James: robots.txt).
Stap 3 laat AI de korte documenten lezen (eerst een kostenraming). ‘Opnieuw beginnen’ wist alles na een back-up.


## Voorvergelijking
De belangrijkste kenmerken (leeftijd, kilometers, dagelijks gebruik, buitenland, evenementen/circuit, taxatie,
diefstal, pechhulp, eigen risico, verzamelpolis) zijn vooraf uit de officiële verzekeringskaarten, voorwaarden en
productpagina's gelezen, met letterlijk citaat. Na het ophalen van de documenten neemt de server ze automatisch
over, maar alleen als het citaat letterlijk in het eigen opgehaalde document staat. Zo is de vergelijking direct
gevuld zonder AI-kosten. Alles staat op ‘te beoordelen’ (label ‘Voorvergelijking’); handmatige invoer en
AI-bevindingen worden nooit vervangen. Opnieuw toepassen: Startpakket → API `POST /api/startpack/prefill`.


## Auto, motor en bromfiets
Bovenaan de startpagina's, bij Vergelijken en bij Wat ontbreekt kies je het voertuig. Elke aanbieder heeft per
voertuigsoort een eigen product (alleen als de aanbieder dat voertuig volgens de eigen documenten verzekert).
Algemene regels gelden voor alle voertuigen; voertuigspecifieke regels (bijv. Vetera: auto vanaf 25, motor vanaf
20 jaar) alleen voor dat voertuig. Bij ‘Alle dekkingen’ wordt een WA-regel niet tegen een casco-regel afgezet.

## Vetera-gegevens (Meer → Vetera-gegevens)
Korte vragenlijst voor wat niet in de openbare Vetera-documenten staat (kilometers, eigen risico, pechhulp, eigen
schuld, vandalisme, transport, rechtsbijstand, verzamelpolis, stalling). Antwoorden zijn handmatig en vergrendeld.

## Wat ontbreekt (Meer → Wat ontbreekt)
Overzicht per aanbieder en kenmerk. Klik op een leeg vakje: de gratis passagezoeker toont kandidaatpassages uit de
opgeslagen documenten; jij kiest, kort het citaat zo nodig in en legt vast. Bovenaan staan meldingen van adviseurs.

## Gesprekskaart: ‘Klopt niet?’
Bij elk punt kan de adviseur melden dat het niet klopt (komt bij Wat ontbreekt). Offertes en klantgegevens worden
bewust nergens in deze tool vastgelegd (het vastleggen van offertes is verwijderd).

## Kenmerken opgeschoond
13 overlappende of (bijna) nooit gepubliceerde kenmerken staan op inactief (migratie 0009); er blijven 29 over.
Duidelijkere namen: ‘Overwaarde of indexatie’, ‘Eigen schuld (aanrijding) gedekt’, ‘WA-bedragen’. Minimale
voertuigleeftijd is nu een kernkenmerk.

## Adviseur: Past deze klant? en spiekbrief
- **Past deze klant?** (Overzicht → Past deze klant?): bouwjaar, kilometers, leeftijd bestuurder en dagelijks
  gebruik worden getoetst aan de vastgelegde voorwaarden. Uitkomst per aanbieder: past, let op, nog onbekend of
  past niet. Onbekend blijft onbekend; de verzekeraar beslist over acceptatie.
- **Spiekbrief** (knop op de gesprekskaart, `/spiek/:id`): één A4 per concurrent om te printen of op de telefoon.
- **Scorebord** op de gesprekskaart: ‘Vetera 2 – 1 ASR’ met optelanimatie (respecteert ‘minder beweging’).
- **Direct antwoord in Ctrl+K**: ‘dekt KNAC circuit?’ geeft meteen de vastgelegde regeling met citaat, zonder AI.

## Teamleider: verkoopargumenten, prijsbeeld, wijzigingen, quiz
- **Verkoopargumenten**: kant-en-klare zinnen waar Vetera bij minstens twee Nederlandse concurrenten aantoonbaar
  ruimer is, met kopieerknop.
- **Mogelijk gewijzigde voorwaarden**: haalt de broncontrole een nieuwe documentversie op, dan controleert de app
  of de citaten van de actuele bevindingen er nog letterlijk in staan. Zo niet: melding ‘Mogelijk gewijzigd:
  {aanbieder} – {kenmerk}’. De bevinding zelf wordt nooit automatisch aangepast.
- **Quiz ‘Ken je concurrent’** (Meer → Quiz): acht vragen uit de vastgelegde voorwaarden, afleiders van andere
  aanbieders die duidelijk anders zijn (andere status of andere getallen). Uitslag met alleen een voornaam;
  scorebord voor de teamleider (laatste 90 dagen).

## Donkere modus
Knop rechtsboven (maan/zon). Standaard volgt de app de systeeminstelling; de keuze wordt per browser onthouden.

## Snel beoordelen (Meer → Snel beoordelen)
Eén bevinding tegelijk met de passage in zijn verband (citaat gemarkeerd). Toetsen: **G** klopt, **X** klopt niet,
**C** corrigeren, **S** overslaan. Dezelfde regel bij meerdere producten van één aanbieder (bijv. auto en motor) is
één kaart. Twijfelgevallen komen eerst:
- tegenstrijdig tussen dekkingsniveaus (bij een ruimere dekking minder dan bij een smallere; alleen dekkingskenmerken);
- citaat niet letterlijk teruggevonden;
- ‘Klopt niet’ gemeld door een adviseur;
- nieuwere documentversie waarin het citaat niet meer staat.
De app signaleert alleen; niets wordt automatisch aangepast. Goedgekeurde punten krijgen op de gesprekskaart een
groen ‘gecontroleerd’.

## Klantadvies (Overzicht → Past deze klant? → concurrent kiezen)
Profiel plus de concurrent die de klant noemt geeft één overzicht: past Vetera, past de concurrent, waarom Vetera
voor déze klant, waar de concurrent sterker is, wat te zeggen en welke andere aanbieders passen. ‘Samenvatting
afdrukken’ opent een A4 (`/klantadvies`) met datum en voorbehoud.

## Sneltoetsen op de gesprekskaart
Begin te typen om een concurrent te zoeken, **Enter** opent de eerste, **1/2/3** kiest auto/motor/bromfiets,
**Esc** gaat terug.

## Wat werkt in gesprekken
Na ‘Klant noemde …’ kiest de adviseur het gebruikte argument en de afloop (behouden/verloren). De teamleider ziet
per argument het percentage behouden klanten (laatste 180 dagen).

## Gatenjacht
Adviseurs vullen lege vakjes via Wat ontbreekt met hun voornaam. Alleen met een citaat dat letterlijk in het
document staat; het voorstel komt bovenaan in Snel beoordelen. Punten: 1 zolang het wacht, 3 na goedkeuring.

## Tijdlijn per concurrent
Concurrenten → aanbieder → Tijdlijn toont nu ook ‘mogelijk gewijzigd’-meldingen en correcties/afwijzingen.

## Automatische back-ups
Wekelijks en vóór elke update van het startpakket (de laatste 6 automatische blijven bewaard; handmatige altijd).
Herstellen kan per back-up bij Instellingen → Gegevens (bevestigen met HERSTELLEN; eerst een veiligheidsback-up).
Uitzetten: `VETERA_AUTO_BACKUP=false`.

## Weging en klanttypes
- Elk kenmerk heeft een gewicht: belangrijk (3), normaal (2) of detail (1). De teamleider past dit aan in
  Marktinzicht → Weging. Het scorebord op de gesprekskaart telt gewogen punten ("gewogen punten · X beter, Y slechter").
- Op de gesprekskaart kies je een klanttype (Toerrijder, Rally- en circuitrijder, Verzamelaar, Youngtimer vaak rijden,
  Hoge waarde). Dat verschuift de gewichten; wat voor dat type niet telt, blijft zichtbaar maar weegt niet mee.
- Elk verschil heeft een uitleg ‘Wat betekent dit?’ in klanttaal (algemene uitleg van het begrip, geen bewering over
  een verzekeraar).
- Betrouwbaarheidsbalk: hoeveel kenmerken van beide kanten bekend zijn en hoeveel door een mens zijn gecontroleerd.
- Is bij een getal (bijv. kilometers) alleen de concurrent bekend, dan wijst de kaart naar Vetera-gegevens.

## Marktinzicht (teamleider, Meer → Marktinzicht)
- **Per klanttype**: per type bij hoeveel concurrenten Vetera (gewogen) sterker is, met de sterke en zwakke punten.
  Klik een concurrent voor de gesprekskaart met dat klanttype.
- **Marktstandaard**: wat de meeste Nederlandse aanbieders doen (bij getallen de mediaan), met Vetera boven, op of
  onder de markt. Pas vanaf 3 bekende aanbieders. ‘Onder de markt’ is een aandachtspunt, geen productbesluit.
- **Waarom verliezen we**: verloren gesprekken per concurrent met de genoemde reden, gelegd naast wat de voorwaarden
  aantoonbaar laten zien (bijv. ‘vooral prijs, inhoudelijk niet beter’).
- **Marktontwikkeling**: wijzigingen in kenmerken door nieuwe documentversies (geen menselijke correcties).
- **Ontbrekende documenten**: per aanbieder welke verzekeringskaart of polisvoorwaarden ontbreken, met links naar
  website en uploaden.

## Prijscheck (Meer → Prijscheck)
- Eens per half jaar per voorbeeldprofiel de jaarpremie overnemen uit de openbare rekenmodule van elke aanbieder.
  Vastgelegd als ‘proefberekening’. Altijd handmatig: de app vraagt nooit zelf offertes op en schat nooit.
- Aanbieders die langer dan zes maanden niet zijn nagerekend, zijn gemarkeerd. Via ‘Prijs vs dekking’ ga je naar de
  positioneringsgrafiek.

## Gesprekscoach (menu → Gesprekscoach, of ‘Gesprekscoach’ op de gesprekskaart)
Het salesgesprek in vijf stappen. Kies eerst bij welke verzekeraar de klant nu zit.
- **De klant zegt…** (balk bovenaan, werkt in elke stap): typ wat de klant zegt, bijv. ‘bij ASR is het goedkoper’ of
  ‘daar is diefstal beter geregeld’. De coach herkent het bezwaar (en de concurrent) en toont het antwoord.
- **1. Opening**: openingszin, de sterkste punten tegenover deze concurrent en het ene punt waar je eerlijk moet zijn.
- **2. Ontdekken**: vragen over de situatie van de klant (km, circuit, stalling, waarde, pech …). Vragen waar Vetera
  ruimer is staan bovenaan (‘kans’); waar de concurrent ruimer is staat ‘let op’. Je klikt het antwoord aan: de coach
  kiest dan zelf het klanttype, en wat niet speelt, valt weg als argument.
- **3. Vergelijken**: wat je vertelt (sterk voor déze klant) en wat je eerlijk benoemt, met bronnen. Daaronder:
  - **Prijsbezwaar omrekenen**: jaarpremies invullen (alleen voor de berekening; niets wordt opgeslagen) → verschil per maand en
    week, wat het eigen risico bij één schade scheelt, en wat de klant voor het verschil krijgt. Er wordt niets geschat.
  - **Schadeverhalen**: herkenbare voorbeelden (diefstal uit de carport, motor loopt vast, total loss, clubdag op het
    circuit …) met per onderdeel hoe Vetera en de concurrent het regelen. Altijd gelabeld als voorbeeld.
- **4. Bezwaren (bezwarenbank)**: vaste bezwaren (goedkoper, dekking beter, al jaren klant, gedoe, nadenken, club,
  ‘Vetera ken ik niet’) en per kenmerk ‘daar is … beter’. Elk antwoord in vier stappen: erkennen, vragen,
  onderbouwen, voorstel. Per kenmerk is het antwoord altijd eerlijk:
  - Vetera ruimer → feit met bron;
  - gelijk → ‘geen reden om te kiezen’;
  - concurrent ruimer → erkennen, ‘speelt dit voor u?’ en een tegenwicht;
  - onbekend → ‘ik zoek het uit’, met de knop **Uitzoeken** (melding aan de teamleider).
  Antwoorden die de teamleider heeft vastgezet staan bovenaan. Heb je een antwoord dat werkte, dan stel je het met
  **Mijn antwoord werkte: voorstellen** voor.
- **5. Afsluiten**: voorstellen voor de volgende stap, een **vervolgmail** (naam van de klant blijft lokaal en gaat
  niet naar AI; optioneel ‘Vriendelijker (AI)’ met preview), een live **tooncontrole** (geen garanties, geen ‘alles
  gedekt’, niet afgeven op concurrenten, ‘de polisvoorwaarden zijn leidend’), en **Hoe liep het af?**: bezwaar,
  argument en afloop vastleggen, zonder persoonsgegevens.

## Spiekbrief per concurrent
De spiekbrief (printbaar) bevat nu ook de drie beste vragen, de sterkste punten, het eerlijke punt, de meest gehoorde
bezwaren met antwoord (of het vastgezette antwoord) en een schadeverhaal.

## Oefenen (Meer → Oefenen)
- **Bezwarenquiz** (zonder AI): ‘de klant zegt …’, kies de beste reactie. Met feitenvragen (is Vetera ruimer, gelijk,
  de concurrent ruimer of onbekend?) en gespreksvragen (geen druk, niet afgeven, niet ‘alles gedekt’). Eigen ranglijst.
- **Rollenspel (AI)**: de AI speelt een klant die bij de gekozen concurrent zit (optioneel met klanttype) en brengt
  bezwaren in die passen bij de echte verschillen. Eerst preview met kostenraming. ‘Afronden + feedback’ geeft wat goed
  ging, wat je miste (met bron) en welke beweringen niet onderbouwd waren.

## Teamleider: Marktinzicht → Bezwaren
Per bezwaar hoe vaak het gebruikt is en hoe vaak de klant daarna bleef of koos. Voorstellen van adviseurs vastzetten of
afwijzen, of zelf een antwoord vastzetten (de tooncontrole weigert garanties en absolute claims).

## AI alleen voor de teamleider
In de rol **Adviseur** staat alle AI uit, om tokens te sparen:
- AI-knoppen zijn vervangen door ‘AI: alleen teamleider’, ‘Onderzoek (AI)’ staat niet in het menu, en bij Oefenen
  is alleen de bezwarenquiz beschikbaar (het rollenspel niet). In de Gesprekscoach is ‘Vriendelijker (AI)’ weg; de
  vervolgmail werkt gewoon zonder AI.
- Ook aanroepen die toch worden geprobeerd (bijv. met Enter) worden in de app tegengehouden, inclusief de preview.
- Alles zonder AI blijft werken: gesprekskaart, gesprekscoach, zoeken, verkoopkaart (lokaal), quiz.
De rol wordt per browser gekozen; de harde grens op de kosten blijft het maandbudget en de limiet per verzoek in
Instellingen.

## Eén gespreksscherm en vraagtechniek (adviseur)
- **Startpagina = gesprekscoach.** Begint met ‘Waarvoor belt de klant?’ (zie *Het gesprek leiden*). ‘Past deze klant?’ staat
  ernaast. ‘Volledige vergelijking’ bij Vergelijken toont de gesprekskaart van de gekozen concurrent.
- **Vraagtechniek (SPIN + LSD).** Per vraag: open situatievraag, doorvraag, implicatievraag (wat als het misgaat?) en nutvraag
  (hoe belangrijk is een oplossing?). De implicatie- en nutvraag verschijnen zodra het antwoord voor de klant telt.
  ‘Kernvragen voor dit gesprek’ zijn de vragen waar het verschil met de concurrent zit; de rest staat per blok (Gebruik, Het voertuig,
  Zekerheid). Na antwoorden maakt de coach de samenvatting: ‘Als ik het goed begrijp: … Klopt dat?’. Alle vragen gaan over de
  situatie van de klant en bevatten geen beweringen over verzekeraars (getest).
- **Sneltoetsen:** 1–5 stappen, B bezwaren, / ‘De klant zegt’.
- **Telefoonstand:** opent de coach in een smal venster zonder menu (`/gesprek?…&tel=1`).
- **Klantvergelijking (A4):** bijlage bij de vervolgmail in klanttaal; alleen punten met een door een mens vastgezette of
  gecontroleerde bron, of een letterlijk geverifieerd citaat, aan beide kanten; eerlijk waar de ander ruimer is.
- **Mijn voortgang:** eigen gesprekken, afloop, oefenscores en bijdragen; geen ranglijst.
- **Menu per rol:** de adviseur ziet een kort menu zonder ‘Meer’. Rondleiding bij het eerste gebruik per rol (opnieuw via ‘?’ in de
  bovenbalk); ‘?’ naast elke paginatitel met uitleg. Bron-hover toont het citaat.

## Teamleider: werklijst, deze week, invulhulp en teamleidercode
- **Werklijst** (`/werklijst`, ook op de startpagina): voorstellen van adviseurs, ‘Uitzoeken’-vragen, bezwaarantwoorden,
  onbekende Vetera-gegevens, te controleren bevindingen, ontbrekende documenten, teamleidercode.
- **Deze week:** gesprekken, behouden, vaakst gehoorde bezwaren, gewijzigde voorwaarden, nieuwe voorstellen.
- **Invulhulp Vetera-gegevens:** vragen gesorteerd op hoeveel vergelijkingen ze van ‘onbekend’ naar een uitkomst brengen.
- **Teamleidercode voor AI** (Instellingen → AI): de server weigert dan elke AI-aanroep (ook previews en
  `/startpack/analyze`) zonder header `X-AI-Code`. Opgeslagen als gezouten PBKDF2-hash; wijzigen/verwijderen vraagt de oude
  code en wordt gelogd. De lokale gesprekskaart (`use_ai: false`) blijft werken.
- **Snelheid gemeten** op echte data (19 concurrenten): alle gespreks- en teamleider-endpoints 5–175 ms; geen extra cache nodig.

## Het gesprek leiden: situatie, koopstijl, top 3 en bezwaren vóór zijn
- **Geen klant- of offertegegevens.** Opvolgen (terugbellijst) en het vastleggen van offertes zijn verwijderd (migratie 0015
  verwijdert de tabel `followups`). Er is geen veld meer voor de naam van de klant; in de vervolgmail blijft `{naam}` staan en
  vult de adviseur die pas in het mailprogramma in. Vastgelegd wordt alleen: situatie, koopstijl, concurrent (of geen),
  bezwaar, argument en afloop. Bestaande premie-observaties van het type ‘handmatige offerte’ zijn niet verwijderd; het
  Premielab (rekenprofielen van de teamleider) blijft bestaan.
- **Situatie eerst** (`services/conversation.py`, `SITUATIONS`): net gekocht / nog geen verzekering, verzekerd elders,
  Vetera-klant wil weg (behoud), tweede voertuig of wijziging, premievraag/indexatie, na schade of afwijzing, geërfd of
  gevoelig, terugbellen na ‘ik denk erover na’, via club/dealer, oriëntatie, ontevreden klant/klacht. Per situatie: doel,
  opening met agenda (‘Mag ik eerst een paar vragen stellen… Is dat goed?’), kernvragen, te voorkomen bezwaren,
  proefafsluiting, afsluitvragen en ‘niet doen’. Toets 1–9 kiest een situatie; of typ hoe de klant begint (‘net gekocht’,
  ‘geërfd’) en de coach herkent de situatie.
- **Zonder concurrent = vergelijken met de markt.** Is er (nog) geen verzekeraar, dan vergelijkt elke stap met wat de meeste
  Nederlandse aanbieders doen (alleen kenmerken die bij minstens 3 aanbieders bekend zijn; ‘meestal’ alleen bij ≥ 50%,
  anders ‘het vaakst’). De huidige verzekeraar is een optionele keuze in het gesprek. In de API: provider-id 0.
- **Situatieprofiel in lagen:** het voertuig, het gebruik, stalling en risico, ervaring, wensen, het besluit. Nieuwe vragen:
  aankoop, staat (rijklaar/restauratie), schadeverleden, ervaring met de verzekeraar, wat zou teleurstellen, wie beslist,
  wanneer, looptijd/opzegging, hoe kiest u. Vragen die niet bij de situatie passen, vallen weg. Een voortgangsbalk en de
  rode draad tonen wat bekend is en wat je nog moet vragen. De samenvatting gebruikt alle lagen en de top 3.
- **Top 3 van de klant:** premie, waarde bij total loss, pechhulp, vrij rijden, schade aan eigen voertuig, diefstal/stalling,
  evenementen, alles op één polis, persoonlijk contact. Met de waarom-ladder (hooguit twee keer ‘waarom’) en de prijsladder
  (‘per maand of bij schade?’). De top 3 bepaalt de volgorde in Vergelijken, de afsluiting (‘U zei dat … het belangrijkst
  is’), de klantvergelijking en de vervolgmail.
- **Bezwaren vóór zijn:** per bezwaar (prijs, nadenken, gedoe, vertrouwen, club, al jaren klant, dekking) een vraag die je
  vroeg stelt; ‘Voorkom later …: vraag nu …’ per fase, gerangschikt naar wat het team het vaakst hoort, aangevuld met signalen
  uit de antwoorden en uit ‘De klant zegt…’ (bijv. ‘partner’ → beslisvraag). Eerlijke punten die voor de top 3 tellen, noem je
  zelf vroeg (verwachtingen managen).
- **Koopstijl en klant:** analyticus, prijsjager, liefhebber/verteller, haastige beslisser, twijfelaar, kenner/clubman, trouwe
  klant elders; elk met signaal, aanpak, voorbeeldzin en ‘niet doen’. Klantprofielen: jonge liefhebber, restaurateur, motor,
  brommer/Solex, ervaren eigenaar, import/zeldzaam. Herkende signalen stellen de koopstijl automatisch voor.
- **Rode draad** (zijpaneel): top 3, voortgang per laag met de eerstvolgende vraag, bezwaren om vóór te zijn (afvinken),
  signalen, eerlijke punten en de proefafsluiting.
- **Vangrails per situatie:** gevoelige situaties (schade, erfenis, klacht) krijgen geen afsluitdruk en een strengere toetscontrole
  (‘vandaag’, ‘korting’, ‘aanbieding’ worden gemeld); bij behoud geen oordeel over de keuze van de klant; acceptatie nooit beloven
  (‘dat check ik’). Een klacht is geen verkoopgesprek.
- **Gespreksplan** (knop ‘Gespreksplan’, `/spiek/:id?s=…`, id 0 = markt): opening, agenda, bezwaren vóór zijn, top 3, aanpak per
  koopstijl, afsluiten en ‘niet doen’ op één A4, boven de spiekbrief.
- **Leren wat werkt:** `Mention.situation` en `Mention.style`; Marktinzicht → Bezwaren toont per situatie en per koopstijl hoe
  vaak de klant koos en het vaakst gehoorde bezwaar. Bezwaarantwoorden kunnen voor één situatie worden vastgezet.
- **Oefenen:** nieuwe quiz ‘Klant herkennen’ (koopstijl en doel per situatie, zonder AI). Het AI-rollenspel (alleen teamleider)
  speelt een klant in een gekozen situatie en koopstijl en beoordeelt in de feedback ook de valkuilen van die situatie.
- **Tests:** `tests/test_conversation.py` (catalogus, lagen per situatie, marktmodus voor alle routes, plan, signalen,
  samenvatting, terugverwijzen naar de top 3, vastleggen zonder concurrent, scripts per situatie, gevoelige toetscontrole,
  stijlquiz) en de e2e-test van de coach.

## Rustiger gespreksscherm
- **Klantregel**: situatie, verzekeraar, voertuig, koopstijl, klant, klanttype en top 3 als korte labels op één regel.
  ‘Wijzig’ toont de keuzelijsten. Een voorstel uit een antwoord (bijv. ‘Koopstijl Prijsjager?’) neem je over met één klik.
  ‘De klant zegt’ blijft altijd zichtbaar.
- **Zeg nu**: een vaste balk met één zin om nu te zeggen:
  - bij Opening de openingszin;
  - bij Vergelijken de drie sterkste punten voor deze klant en één eerlijk punt (‘Volgende punt’);
  - bij Afsluiten de afsluitzinnen.
  
  Na het laatste punt stelt de balk de volgende stap voor.
- **Eén vraag tegelijk** (standaard bij Ontdekken). De coach kiest steeds de volgende stap:
  1. eerst de kernvragen;
  2. na twee antwoorden de top 3;
  3. op tijd een vraag om een bezwaar vóór te zijn;
  4. dan samenvatten en de proefafsluiting;
  5. daarna de overige vragen, te beginnen bij de lagen waar nog niets over bekend is.
  
  Sneltoetsen: 1–9 kiest een antwoord, Enter gaat verder, N slaat over. Klik op een antwoord onder ‘Gehoord’ om het te wijzigen.
  ‘Alle vragen’ toont het oude overzicht; die keuze wordt onthouden.
- **Rode draad** toont kort wat nu moet, de top 3, het eerstvolgende bezwaar om vóór te zijn en de signalen. ‘Meer’ toont het
  situatieprofiel, alle bezwaren en de eerlijke punten.
- **Vergelijken** toont per kant de drie belangrijkste punten (‘Alle n tonen’) en één schadeverhaal (‘Meer schadeverhalen’).
- **Afloop in één klik**: Kiest Vetera / Elders / Nog open legt meteen vast met het laatst besproken bezwaar, de situatie en de
  koopstijl. Via ‘Aanpassen’ kies je een ander bezwaar of argument. Een gewijzigde afloop werkt de vastlegging bij.
- **Gesprek overleeft verversen**: antwoorden en afgevinkte punten blijven bewaard. Dat gebeurt alleen in dit browsertabblad
  (sessionStorage) en gaat nooit naar de server. Het verdwijnt bij ‘Nieuw gesprek’, bij het sluiten van het tabblad en na 2 uur.
- **Sneltoetsen**:
  - ←/→ of 1–5: stap;
  - B: bezwaren;
  - /: ‘De klant zegt’;
  - S: samenvatting kopiëren;
  - ?: overzicht van alle sneltoetsen.

## Overzichtelijker en vaste kleuren
- **Vaste kleurbetekenis** in de hele gesprekscoach:
  - groen = Vetera ruimer;
  - rood = elders ruimer;
  - blauw = anders geregeld;
  - grijs = gelijk of nog onbekend;
  - paars = wat de klant zegt of belangrijk vindt (top 3).

  Er worden geen andere kleuren gebruikt. De legenda staat onder **?** (of het vraagteken-icoon). Daar staan ook de sneltoetsen
  en de vangrails, die vroeger onderaan het scherm stonden.
- **Vaste tekstschaal**: klein (12), tekst (13,5), kop (15), spreektekst (16), titel.
- **Minder labels**: per vraag één korte regel (bijv. ‘hoort bij deze situatie · kans voor Vetera’); de uitleg verschijnt als je
  erop wijst. Vraagtechniek en bezwaarstappen zijn neutraal genummerd in plaats van gekleurd.
- **Vergelijken als tabel**: per kenmerk Vetera naast de ander, de ruimere kant licht gekleurd met een vinkje.
  - Per regel staat één bronicoon (klik toont de bronnen van beide kanten) en een knop ‘Wat zeg ik?’.
  - Bovenaan een scorebalk: Vetera ruimer / elders ruimer / gelijk of anders / onbekend. Er staat ook hoe het zit op wat deze klant
    belangrijk vindt.
  - ‘Prijs omrekenen’ is ingeklapt. Het staat open als prijs in de top 3 staat.
- **Stappenbalk** met vinkjes bij bezochte stappen en een voortgangslijn.
- **‘Zeg nu’** zet de kern vet, bijvoorbeeld wat Vetera dekt.
- **Opening** is één kaart: hoe je het gesprek leidt, de koopstijl, en ‘Weet vooraf’ (sterk punt, eerlijk punt, wat je niet doet).
- **Afsluiten** heeft twee kolommen: links de afloop en de klantvergelijking, rechts de vervolgmail. De mail verschijnt pas na ‘Mail maken’.
- **Rode draad** zonder dubbele ‘Nu’: alleen de top 3, het bezwaar om vóór te zijn en de signalen.
- **Laden en leeg**: rustige grijze balken tijdens het laden en een korte grijze uitleg als er niets is. De volgende vraag of zin
  schuift zacht in; dat staat uit bij ‘minder beweging’ in het systeem.

## Menu, Vandaag, Ctrl+K en grotere tekst
- **Adviseursmenu**: vier hoofdonderdelen (Gesprek, Oefenen, Concurrenten, Mijn voortgang) en daaronder klein ‘Naslag’
  (Vergelijken, Wat ontbreekt). De quiz ‘Ken je concurrent’ zit nu als tabblad in Oefenen.
- **Teamleider ‘Vandaag’** bovenaan de startpagina:
  - Nakijken: het totaal en de drie grootste punten uit de werklijst.
  - Veranderd bij concurrenten: nieuwe voorwaarden deze week en wat er veranderde.
  - Team deze week: aantal gesprekken, hoe vaak de klant voor Vetera koos, en het vaakst gehoorde bezwaar.
- **Gesprek starten via Ctrl+K**: typ hoe de klant begint (bijv. ‘ik heb net een Kever gekocht’) of een situatie
  (‘overstap’, of ‘gesprek’ voor alle situaties). Het gesprek begint leeg.
- **Grotere tekst**: knop ‘Aa’ in de bovenbalk (per browser onthouden).
- **Vaste kleuren** (zie ‘Overzichtelijker en vaste kleuren’) ook op de startpagina, de spiekbrief en Marktinzicht:
  groen = Vetera ruimer, rood = elders ruimer, blauw = anders geregeld, grijs = onbekend, paars = wat de klant zegt.
- **Opruimen klantoffertes**: premies die adviseurs vroeger uit klantoffertes vastlegden, worden bij de eerste start na deze
  update eenmalig verwijderd. Vooraf maakt de server een back-up (`vetera_voor_opruimen_…zip`, zichtbaar bij Back-ups) en
  elke verwijderde rij wordt gelogd. Premies uit het Premielab en uit Excel-imports blijven staan.

## Rust en eenvoud (minder prikkels)
- Gespreksscherm in één smalle kolom; de rode draad, telefoonstand, gespreksplan en uitleg zitten achter de knop ‘⋯’.
- Startscherm: alleen de situaties (uitleg bij aanwijzen), geen extra regels.
- Opening: alleen de agenda en de prijsvraag-tip; koopstijl, profiel en ‘weet vooraf’ onder ‘Meer over deze klant’.
- Ontdekken: één grote open vraag met antwoorden; doorvragen op verzoek. Vraagtechniek alleen bij ‘Alle vragen’.
- Vergelijken: alleen ‘Vetera ruimer X · ander ruimer Y’ en de belangrijkste rijen; prijs omrekenen, schadeverhaal en
  volledige vergelijking als knoppen.
- Afsluiten: uitkomst in één klik; klantvergelijking en vervolgmail als knoppen.
- Signalen uit ‘De klant zegt’ verschijnen kort als melding (en blijven in de rode draad).
- Menu-iconen in één kleur, paginakoppen zonder gekleurde tegel.

## Teamleidercode en vervolggesprek voorbereiden
- De teamleiderrol vraagt een code (vast ingesteld, alleen als hash opgeslagen; te wijzigen in Instellingen). De code geldt
  per tabblad en ook voor AI. Na 5 foute pogingen volgt 5 minuten pauze.
- ‘Vervolggesprek voorbereiden’ (startscherm Gesprek, `/voorbereiden`): vul in wat je al weet (situatie, verzekeraar, top 3,
  bezwaar van vorige keer, bekende antwoorden). Je krijgt een plan (opening, wat je nog vraagt, sterkste punten, bezwaar,
  afsluiting), kunt het kaart voor kaart oefenen en start daarna gericht: de coach vraagt alleen wat nog open is.
  Alles staat alleen in de link van het tabblad (te bewaren of te printen), zonder naam en niets op de server.
