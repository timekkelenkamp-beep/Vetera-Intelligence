# Vetera Intelligence — notities voor verdere ontwikkeling

Lokaal concurrentie-intelligenceplatform (Nederlandstalig). Backend: Python/FastAPI/SQLAlchemy/Alembic/SQLite in
`backend/`. Frontend: React/TS/Vite/Tailwind/Radix in `frontend/`, gebouwd naar `frontend/dist` en geserveerd door
de backend op http://127.0.0.1:3000.

## Commando's
- Backend-tests: `cd backend && .venv/bin/python -m pytest -q` (Windows: `.venv\Scripts\python`)
- Typecheck/build frontend: `cd frontend && npm run build`
- E2E: `cd frontend && npx playwright test --trace off` (start zelf een backend op poort 3100 met tijdelijke data)
- Migratie maken: `cd backend && .venv/bin/alembic revision --autogenerate -m "..."` (env.py gebruikt render_as_batch)

## Harde regels (niet versoepelen)
- Nooit fictieve premies/voorwaarden in productiedata; seed bevat alleen rubrieken, voorbeeld-rekenprofielen
  (`is_example`) en een lege Vetera-referentie. Synthetische data alleen in tests (tijdelijke datamap).
  Enige uitzondering: de voorvergelijking (`services/prefill_data.py`, toegepast door `services/prefill.py`), met
  per regel een officiële document-URL en een letterlijk citaat. De server neemt een regel alleen over als het
  citaat letterlijk in het zelf opgehaalde document staat (`verify_quote`), overschrijft nooit bestaande bevindingen
  en zet alles op `te_beoordelen` (origin `voorvergelijking`). Nieuwe regels altijd eerst toetsen tegen echte
  opgehaalde documenten; nooit iets toevoegen zonder citaat.
- Ontbrekende passage ≠ niet verzekerd. AI-'uitgesloten' zonder geverifieerd citaat → `menselijke_beoordeling`.
- `Finding.locked` (menselijke invoer/goedkeuring) nooit overschrijven; nieuwe bevindingen = nieuwe rij, oude
  `is_current=False` + `superseded_by_id`.
- Niet-publieke data (`visibility="niet_publiek"`) niet naar AI zonder instelling `ai_allow_nonpublic` én
  `consent_nonpublic` per verzoek. Elke AI-taak ondersteunt `dry_run` (preview).
- Geen Vetera 2.0-product; ideeën alleen in de Verbeterradar (innovatiehypothese gelabeld).
- Webverzoeken via `services/monitor.py` (`validate_external_url`, robots.txt, vertraging). Geen CAPTCHA-omzeiling,
  geen proxies, geen geautomatiseerde offerteaanvragen. Calculator-connectors alleen per bron mét vastgelegde toestemming.
- Wijzigingen loggen met `services.common.audit` / `apply_updates`.

## Structuur
- `app/services/crawl.py`: websiteverkenning zonder AI (sitemap, productpagina's, voorwaardenpagina's,
  verzekeringskaarten.nl, indeling per voertuig/dekking). `startpack.py`: vaste concurrentenlijst, opnieuw beginnen
  (altijd eerst back-up), alles ophalen, AI-vergelijking met kostenraming. Online draait het startpakket eenmalig
  automatisch na een update (`STARTPACK_VERSION`, uit te zetten met `VETERA_AUTO_STARTPACK=false`).
- `app/services/roles.py`: gesprekskaart (adviseur), vermeldingen en marktbeeld (teamleider), `fit` (Past deze
  klant?), `answer` (Ctrl+K), `arguments`, `offer_stats`, `quiz` (afleiders via `_distinct`). Na een nieuwe
  documentversie roept de monitor `prefill.recheck_after_new_version` aan (alleen meldingen, nooit wijzigen).
  Ook `client_advice`, `update_mention`/`argument_stats`, `propose_gap`/`hunt_board` (gatenjacht: alleen met
  geverifieerd citaat, origin `adviseur`, `contributor`). `services/review.py`: Snel beoordelen + twijfeldetectie.
  Back-ups: `routers/system.make_backup(kind)`, `auto_backup_if_due` (wekelijks, `VETERA_AUTO_BACKUP`). Rolkeuze in de
  frontend via `lib/role.ts` (localStorage), startpagina `pages/Home.tsx`.
- `app/services/weighing.py`: gewichten per kenmerk (`Feature.weight` 1–3, migratie 0012), klanttypes (`PERSONAS`,
  0 = telt niet mee) en `IMPACT` (klanttaal). `compare_pair` geeft `score` (gewogen), `reliability` en per punt
  `weight`/`impact`/`hint`. `services/market.py`: klanttypes-ranglijst, marktstandaard (≥3 bekend), verliesanalyse,
  ontbrekende documenten, trends en `price_check` (frontend `pages/MarketInsight.tsx`, `pages/PriceCheck.tsx`).
- `app/services/sales.py` (router `routers/sales.py`, `/api/sales`): Gesprekscoach. `DISCOVERY` (ontdekvragen →
  relevant/klanttype), `OBJECTIONS` + `objection()` (erkennen/vragen/onderbouwen/voorstel; per kenmerk via `_verdicts`:
  vetera/concurrent/anders/gelijk/onbekend), `match_objection`, `price_context`, `SCENARIOS`, `cheat_sheet`, `closing`,
  `tone_check`, `record` (`Mention.objection`), `objection_stats` + `ObjectionScript` (voorstel → goedgekeurd),
  `practice_quiz` (`QuizResult.kind="bezwaren"`); migratie 0013. AI: `ai_tasks.roleplay` en `followup_mail` (dry_run).
  Vangrail: onbekend nooit als 'niet verzekerd'; ongecontroleerde bron → `careful`; klantnaam niet opslaan/niet naar AI.
  Frontend `pages/SalesCoach.tsx`, `pages/Practice.tsx`, tab Bezwaren in `MarketInsight.tsx`.
  Vraagtechniek: `SPIN` (open/probe/implication/payoff/summary/block), `TECHNIQUE`, `summarize`; `my_progress` (geen ranglijst),
  `client_sheet` (alleen vastgezette/gecontroleerde/geverifieerde gegevens); migratie 0014. Adviseur-start (`Home.tsx`) rendert
  `SalesCoach embedded`; `?tel=1` = telefoonstand (App.tsx, zonder menu); `/klantvergelijking` is printweergave.
  Nooit klant- of offertegegevens opslaan: geen opvolglijst, geen offertes vastleggen, geen klantnaamveld (migratie 0015).
- `app/services/conversation.py`: het gesprek leiden. `SITUATIONS` (doel, opening/agenda, focus, prevent, trial_close,
  closing, donts, sensitive, sales), `STYLES`, `PROFILES`, `PRIORITIES` (top 3 → kenmerken), `PREVENT`, `EXTRA_QUESTIONS`
  in `LAYERS`, `signals`, `plan`, `style_quiz`, `situation_stats`. Marktmodus in `sales._ctx`/`Ctx` (geen concurrent →
  `market.market_standard`); routes met `{provider_id}` accepteren 0. `Mention.provider_id` mag leeg zijn (dan situatie verplicht);
  `Mention.situation/style`, `ObjectionScript.situation`. Router: `/sales/meta`, `/plan`, `/signals`, `/situation-stats`, `/compare/{pid}`.
  Frontend `SalesCoach.tsx`: klantregel + ‘Wijzig’, `SayNow`-balk, `nextStep` (één vraag tegelijk; `vi-alle-vragen`), afloop in één klik
  (PATCH `/insights/mentions/{id}`). Lopend gesprek alleen in sessionStorage `vi-gesprek` (2 uur, nooit naar de server).
  Kleuren alleen via `COL` (groen Vetera / rood elders / blauw anders / grijs gelijk-onbekend / paars klant; legenda `LEGEND` in
  `HelpPanel`, toets ?). Tekstschaal 12/13,5/15/16. Vergelijken = `CompareTable` (scorebalk via `compare.same/unknown`), bronnen via `Sources`.
  Rust: één kolom (max 860px), extra's achter `MoreMenu` (‘⋯’, rode draad als paneel), `CoreQuestion calm` in focusmodus,
  `CompareTable` zonder balk/tellers, Afsluiten één kolom. Niet weer volstoppen: nieuwe info achter een knop.
  `COL`/`LEGEND` staan in `lib/colors.ts` (ook gebruikt door Home, Spiekbrief, MarketInsight). Adviseursmenu `NAV_ADVISOR` (4) +
  `NAV_ADVISOR_REF` (naslag); quiz als tab in Oefenen. Teamleider-start `TodayCard`. Ctrl+K start een gesprek (`/sales/signals`,
  `?nieuw=1` wist het lopende gesprek). Grotere tekst: `useTextSize` (`vi-tekst`, `html.tekst-groot` zoom).
- Teamleidercode: `ai_guard.ensure_default_code` zet eenmalig (marker `team_code_default_v1`) een vaste code als hash
  (`DEFAULT_CODE`; uit met `VETERA_TEAM_CODE_DEFAULT=false`, zo in tests/e2e). `/settings/team-code-check` met pauze na 5 fouten.
  Frontend: rol teamleider alleen met sessionStorage `vi-team-ok` (`unlockTeamlead`), dialoog in `Topbar`.
- `pages/Prepare.tsx` (`/voorbereiden`): vervolggesprek voorbereiden + oefenen; staat alleen in de URL (`s,c,v,st,pf,top,ob,a`),
  ‘Start het gesprek’ zet antwoorden in sessionStorage `vi-gesprek`. Bezwaarlabels via `/sales/meta.objections`.
- `app/services/cleanup.py`: eenmalig bij start premies uit klantoffertes verwijderen (vaste bronomschrijving; eerst
  `make_backup("voor_opruimen")`, audit per rij). Premielab/Excel blijven staan.
- `app/services/teamlead.py`: `worklist`, `weekly`, `vetera_priorities` (invulhulp). `app/services/ai_guard.py`: teamleidercode
  (`ai_code_hash`, nooit teruggeven in `/settings`); dependency op de ai-router en `/startpack/analyze`. Nieuwe AI-routes buiten
  de ai-router altijd `dependencies=[Depends(require_ai_code)]` geven. Frontend stuurt `X-AI-Code` uit sessionStorage
  (`lib/api.ts`), `AiCodeDialog` in `components/Tour.tsx` vraagt de code bij een 403. Rondleiding: `Tour` (localStorage
  `vi-tour-<rol>`; e2e zet die vooraf), voornaam `useMyName` (`vi-name`). Menu per rol: `NAV_ADVISOR`; uitleg `MODULE_HELP`.
- `app/services/`: documents (PDF, clausules, citaatverificatie, diff), premiums (vergelijkbaarheid), excel_import,
  analysis (matrix, scores, lokale verkoopargumenten/radar), ai_client + ai_tasks (Claude, structured outputs,
  bronvalidatie), monitor, logos, quality, reports.
- `frontend/src/components/AiAction.tsx`: twee-staps AI (preview → bevestigen). Gebruik dit voor elke nieuwe AI-actie.
  AI alleen in de teamleiderrol: `useAiAction` geeft `allowed`; toon de knop als `x.allowed ? <Button…/> : <AiOff />`.
  `lib/api.ts` (`aiBlocked`) weigert `/ai/*` en `/startpack/analyze` vanuit de adviseursrol; AI-only menu-items in
  `modules.AI_ONLY`.
- Donkere modus: `lib/theme.ts` + `html.dark` in `index.css` (tokens als CSS-variabelen; lichte vlakken via
  `var(--mix-base)` i.p.v. `white` in color-mix).
- Kleuren grafieken: `frontend/src/lib/chart.ts` (gevalideerd palet; kleur volgt entiteit).

## Online (Render)
- `Dockerfile` + `render.yaml`; online modus = `VETERA_ALLOW_REMOTE_ACCESS=true`. Dan staat alles onder `/api`
  (behalve `auth.PUBLIC_API`) achter de wachtwoordcookie (`app/auth.py`) en faalt de app dicht zonder wachtwoord.
- Broncontrole standaard `monitor_mode=handmatig`; alleen bij `automatisch` + interval voert de server (`VETERA_AUTO_MONITOR=true`, uurlijkse check in `main.lifespan`) of de Windows-taak hem uit.
