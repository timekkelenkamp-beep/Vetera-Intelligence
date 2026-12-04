import { test, expect } from "@playwright/test";

test.describe.configure({ mode: "serial" });

// De rondleiding verschijnt bij het eerste gebruik; in de overige tests staat hij uit (eigen test hieronder).
test.beforeEach(async ({ context }) => {
  await context.addInitScript(() => { localStorage.setItem("vi-tour-adviseur", "1"); localStorage.setItem("vi-tour-teamleider", "1"); });
});

/** AI-acties zijn alleen beschikbaar in de teamleiderrol. */
async function asTeamleader(page: any) {
  await page.goto("/");
  await page.evaluate(() => { localStorage.setItem("vi-role", "teamleider"); sessionStorage.setItem("vi-team-ok", "1"); });
}

test("startpagina: lege installatie, rolkeuze en kort menu", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Nog geen concurrenten" })).toBeVisible();
  await expect(page.getByRole("tab", { name: "Adviseur" })).toHaveAttribute("aria-selected", "true");
  await page.getByRole("tab", { name: "Teamleider" }).click();
  await expect(page.getByRole("tab", { name: "Teamleider" })).toHaveAttribute("aria-selected", "true");
  for (const nav of ["Overzicht", "Vergelijken", "Concurrenten", "Premies"]) {
    await expect(page.getByRole("link", { name: nav })).toBeVisible();
  }
  await page.getByRole("button", { name: "Meer" }).click();
  for (const nav of ["Marktmonitor", "Verbeterradar", "Rapportages", "Bronnen & documenten", "Startpakket", "Instellingen"]) {
    await expect(page.getByRole("link", { name: nav })).toBeVisible();
  }
  await page.getByRole("tab", { name: "Adviseur" }).click();
  await page.goto("/dashboard");
  await expect(page.getByText("AI is niet gekoppeld")).toBeVisible();
});

test("startpakket toont stappen en vraagt bevestiging voor wissen", async ({ page }) => {
  await page.goto("/start");
  await expect(page.getByText("Concurrenten klaarzetten")).toBeVisible();
  await page.getByRole("button", { name: "Opnieuw beginnen" }).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog.getByRole("button", { name: "Wissen en ophalen" })).toBeDisabled();
  await dialog.getByRole("button", { name: "Annuleren" }).click();
});

test("concurrent en product toevoegen via de interface", async ({ page }) => {
  await page.goto("/concurrenten");
  await page.getByRole("button", { name: "Handmatig toevoegen" }).click();
  await page.getByLabel("Naam").fill("E2E Testverzekeraar");
  await page.getByRole("button", { name: "Opslaan" }).click();
  await expect(page.getByRole("heading", { name: "E2E Testverzekeraar" })).toBeVisible();
  await page.getByRole("tab", { name: /Producten/ }).click();
  await page.getByRole("button", { name: "Product toevoegen" }).click();
  await page.getByLabel("Productnaam").fill("E2E Oldtimerpolis");
  await page.getByRole("button", { name: "Opslaan" }).click();
  await expect(page.getByText("E2E Oldtimerpolis")).toBeVisible();
  await page.goto("/voorwaarden");
  await expect(page.getByRole("button", { name: /E2E Testverzekeraar · E2E Oldtimerpolis/ })).toBeVisible();
  await expect(page.getByText("Kernkenmerken")).toBeVisible();
  await expect(page.getByText("Dagelijks gebruik toegestaan")).toBeVisible();
});

test("premie vastleggen en vergelijken", async ({ page }) => {
  await page.goto("/premielab");
  await page.getByRole("button", { name: "Premie vastleggen" }).first().click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("Aanbieder").selectOption({ label: "E2E Testverzekeraar" });
  await dialog.getByLabel("Premiebedrag (€)").fill("240");
  await dialog.getByRole("button", { name: "Opslaan" }).click();
  await expect(page.getByText("€ 240,00").first()).toBeVisible();
});

test("Excel Import Studio herkent kolommen en valideert", async ({ page }) => {
  await page.goto("/premielab?tab=import");
  const csv = "Verzekeraar;Jaarpremie;Datum;Dekking\nE2E Testverzekeraar;125,50;01-03-2022;WA\nOnbekend BV;abc;01-03-2022;WA\n";
  await page.locator('input[type="file"]').setInputFiles({ name: "premies.csv", mimeType: "text/csv", buffer: Buffer.from(csv) });
  await expect(page.getByText("Kolommen koppelen")).toBeVisible();
  await page.getByRole("button", { name: /Controleren/ }).click();
  await expect(page.getByText("Importresultaat ter goedkeuring")).toBeVisible();
  await expect(page.getByText("geen geldig bedrag")).toBeVisible();
  await page.getByRole("button", { name: /Goedkeuren en 1 rijen importeren/ }).click();
  await expect(page.getByText("1 premies geïmporteerd")).toBeVisible();
});

test("AI-actie toont eerst wat er verstuurd wordt", async ({ page }) => {
  await asTeamleader(page);
  await page.goto("/onderzoek?q=Welke%20concurrenten%20bieden%20een%20collectiepolis");
  await page.getByRole("button", { name: "Analyseer met AI" }).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog.getByText("Wat wordt verstuurd")).toBeVisible();
  await expect(dialog.getByText("AI is niet beschikbaar")).toBeVisible();
  await expect(dialog.getByRole("button", { name: "Versturen en analyseren" })).toBeDisabled();
});

test("snelzoeken met Ctrl+K en adviestool", async ({ page }) => {
  await page.goto("/");
  await page.keyboard.press("Control+k");
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("Zoeken").fill("E2E Test");
  await expect(dialog.getByText("E2E Testverzekeraar").first()).toBeVisible();
  await dialog.getByLabel("Zoeken").fill("ik heb net een Kever gekocht");                     // gesprek starten via Ctrl+K
  await dialog.getByText(/Gesprek starten: Net gekocht/).first().click();
  await expect(page.getByRole("heading", { name: "Nieuw voertuig" })).toBeVisible();
  await page.getByRole("button", { name: "Grotere tekst" }).click();                         // grotere tekst
  await expect(page.locator("html")).toHaveClass(/tekst-groot/);
  await page.getByRole("button", { name: "Normale tekst" }).click();
  await page.goto("/advies");
  await expect(page.getByRole("heading", { name: "Adviestool" })).toBeVisible();
  await page.getByRole("button", { name: "Rally's en evenementen" }).click();
  await expect(page.getByText("Vragen om de klant te stellen")).toBeVisible();
  await expect(page.getByText("Gaat het om toertochten/regelmatigheidsritten")).toBeVisible();
});

test("positionering, wat-als en marktbericht tonen lege toestanden zonder fouten", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("/voorwaarden?view=positionering");
  await expect(page.getByText(/Nog geen producten te plaatsen|Geplaatst/).first()).toBeVisible();
  await page.goto("/voorwaarden?view=watals");
  await expect(page.getByText("Hypothetisch scenario")).toBeVisible();
  await page.goto("/marktmonitor");
  await expect(page.getByText("Eerdere marktberichten")).toBeVisible();
  expect(errors).toEqual([]);
});

test("opzoeken op naam vraagt eerst om bevestiging en werkt niet zonder AI-sleutel", async ({ page }) => {
  await asTeamleader(page);
  await page.goto("/concurrenten");
  await page.getByRole("button", { name: "Opzoeken op naam" }).click();
  await page.getByLabel("Naam van de aanbieder").fill("Testnaam Verzekeringen");
  await page.getByRole("button", { name: "Opzoeken", exact: true }).click();
  await expect(page.getByText("Wat wordt verstuurd")).toBeVisible();
  await expect(page.getByRole("button", { name: "Versturen en analyseren" })).toBeDisabled();
});

test("quiz, donkere modus en 'Past deze klant?' werken zonder fouten", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("/quiz");
  await expect(page.getByRole("heading", { name: "Ken je concurrent" })).toBeVisible();
  await expect(page.getByText(/Nog te weinig gegevens|Vraag 1 van/)).toBeVisible();
  await page.getByRole("button", { name: "Donkere modus" }).click();
  await expect(page.locator("html")).toHaveClass(/dark/);
  await page.getByRole("button", { name: "Lichte modus" }).click();
  await expect(page.locator("html")).not.toHaveClass(/dark/);
  await page.goto("/?mode=fit");
  await expect(page.getByText("Kilometers per jaar")).toBeVisible();
  expect(errors).toEqual([]);
});

test("snel beoordelen, klantadvies en back-ups tonen zonder fouten", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("/beoordelen");
  await expect(page.getByRole("heading", { name: "Snel beoordelen" })).toBeVisible();
  await expect(page.getByText(/Niets meer te beoordelen|De app leest/)).toBeVisible();
  await page.goto("/klantadvies?vehicle=auto&km=5000");
  await expect(page.getByText("Past Vetera bij deze klant?")).toBeVisible();
  await page.goto("/instellingen");
  expect(errors).toEqual([]);
});

test("marktinzicht (alle tabbladen) en prijscheck tonen zonder fouten", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("/marktinzicht");
  await expect(page.getByRole("heading", { name: "Marktinzicht" })).toBeVisible();
  for (const t of ["Marktstandaard", "Waarom verliezen we", "Marktontwikkeling", "Ontbrekende documenten", "Weging"]) {
    await page.getByRole("tab", { name: t }).click();
  }
  await expect(page.getByRole("button", { name: "Belangrijk" }).first()).toBeVisible();
  await page.goto("/prijscheck");
  await expect(page.getByRole("heading", { name: "Prijscheck" })).toBeVisible();
  expect(errors).toEqual([]);
});

test("gesprekscoach (alle fasen), oefenen en bezwaren-tab tonen zonder fouten", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("/gesprek");
  await expect(page.getByRole("heading", { name: "Waarvoor belt de klant?" })).toBeVisible();     // situatie eerst
  await page.getByRole("button", { name: /Net gekocht \/ nog geen verzekering/ }).click();
  await expect(page.getByRole("heading", { name: "Nieuw voertuig" })).toBeVisible();
  await expect(page.getByText(/Gefeliciteerd met uw aankoop/)).toBeVisible();                     // opening met agenda
  await page.getByRole("button", { name: "Meer", exact: true }).click();                                    // extra's achter één knop
  await page.getByRole("menuitem", { name: "Rode draad" }).click();
  await expect(page.getByText("Top 3 van de klant")).toBeVisible();
  await page.getByRole("button", { name: "Sluiten", exact: true }).click();
  await expect(page.getByLabel("Zeg nu")).toBeVisible();                                          // één zin om nu te zeggen
  await expect(page.getByLabel("Huidige verzekeraar")).toHaveCount(0);                          // compacte klantregel
  await page.getByRole("button", { name: "Wijzig" }).click();
  await expect(page.getByLabel("Huidige verzekeraar")).toBeVisible();
  await page.keyboard.press("?");                                                                // uitleg: kleuren, sneltoetsen, vangrails
  await expect(page.getByText("Wat de klant zegt of belangrijk vindt")).toBeVisible();
  await page.getByRole("button", { name: "Uitleg sluiten" }).click();
  await page.getByRole("button", { name: /Ontdekken/ }).click();
  await expect(page.getByRole("button", { name: "Overslaan N" })).toBeVisible();               // één vraag tegelijk
  await page.keyboard.press("1");
  await expect(page.getByText("Gehoord:")).toBeVisible();
  await page.reload();                                                                           // gesprek overleeft verversen
  await expect(page.getByText("Gehoord:")).toBeVisible();
  await page.getByRole("button", { name: "Alle vragen" }).click();
  await page.getByRole("button", { name: "opnieuw" }).click();
  await page.getByRole("button", { name: "Hulp bij pech" }).click();                              // top 3
  await expect(page.getByText(/Waarom is dat voor u belangrijk/).first()).toBeVisible();          // waarom-ladder
  await expect(page.getByText(/Voorkom later/).first()).toBeVisible();
  await expect(page.getByText(/Hoeveel kilometer rijdt u/).first()).toBeVisible();
  await expect(page.getByText(/Vertelt u eens: hoe ziet een rijseizoen/).first()).toBeVisible();     // open vraag eerst
  await page.getByRole("button", { name: "Meer dan 7.500" }).click();
  await expect(page.getByText(/laat hem de waarde zelf benoemen/)).toBeVisible();             // implicatie + nut
  await expect(page.getByText("“Als ik het goed begrijp: u rijdt meer dan 7.500 km per jaar en voor u telt vooral hulp bij pech. Klopt dat?”")).toBeVisible();
  await page.getByRole("button", { name: "Zo stel je goede vragen" }).click();
  await expect(page.getByText(/LSD: Luisteren, Samenvatten, Doorvragen/)).toBeVisible();
  await page.getByLabel("De klant zegt").fill("Ik moet het nog met mijn vrouw overleggen");
  await page.getByLabel("De klant zegt").press("Enter");
  await expect(page.getByText(/Iemand beslist mee/).first()).toBeVisible();                              // signaal → rode draad
  await expect(page.getByLabel("Naam klant")).toHaveCount(0);                                    // nooit klantgegevens
  await page.getByRole("button", { name: /Afsluiten/ }).click();
  await page.getByRole("button", { name: "Kiest Vetera" }).click();                             // afloop in één klik
  await expect(page.getByText(/Vastgelegd\. Bezwaar/)).toBeVisible();
  await page.goto("/oefenen");
  await expect(page.getByRole("heading", { name: "Oefenen" })).toBeVisible();
  await expect(page.getByRole("tab", { name: "Rollenspel (AI)" })).toHaveCount(0);   // adviseur: geen AI
  await page.getByRole("tab", { name: "Klant herkennen" }).click();
  await expect(page.getByText(/Welke reactie past het best|Wat is het doel van dit gesprek/)).toBeVisible();
  await page.goto("/marktinzicht?tab=bezwaren");
  await expect(page.getByText("Per gesprekssituatie")).toBeVisible();
  await expect(page.getByText("Het is goedkoper")).toBeVisible();
  expect(errors).toEqual([]);
});

test("vervolggesprek voorbereiden, oefenen en gericht starten", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("/gesprek");
  await page.getByRole("button", { name: "Vervolggesprek voorbereiden" }).click();
  await expect(page.getByRole("heading", { name: "Vervolggesprek voorbereiden" })).toBeVisible();
  await page.getByRole("button", { name: "Hulp bij pech" }).click();
  await page.getByRole("button", { name: "Het is goedkoper" }).click();
  await page.getByRole("button", { name: "Samen met iemand" }).click();
  await page.getByRole("button", { name: /Naar jouw plan/ }).click();
  await expect(page.getByText("Zo open je")).toBeVisible();
  await expect(page.getByText(/Vorige keer hoorde ik/)).toBeVisible();
  await expect(page.getByText("Als de klant weer zegt")).toBeVisible();
  await page.getByRole("button", { name: "Oefen dit gesprek" }).click();
  await expect(page.getByText(/1 van \d+/)).toBeVisible();
  await page.getByRole("button", { name: "Toon voorbeeld" }).click();
  await expect(page.getByText(/Fijn dat ik u weer spreek/)).toBeVisible();
  await page.getByRole("button", { name: /Volgende/ }).click();
  await expect(page.getByText(/2 van \d+/)).toBeVisible();
  await page.getByRole("button", { name: "Start het gesprek" }).first().click();
  await expect(page).toHaveURL(/\/gesprek\?.*s=terugbellen/);
  await page.getByRole("button", { name: /Ontdekken/ }).click();
  await expect(page.getByText(/^1 van \d+ bekend/)).toBeVisible();                              // voorbereide antwoorden staan klaar
  await expect(page.getByLabel("Naam klant")).toHaveCount(0);
  expect(errors).toEqual([]);
});

test("adviseur ziet geen AI en kan niets versturen; teamleider wel", async ({ page }) => {
  const aiCalls: string[] = [];
  page.on("request", (r) => { const u = new URL(r.url()); if (u.pathname.startsWith("/api/ai/") && u.pathname !== "/api/ai/status") aiCalls.push(u.pathname); });
  await page.goto("/");
  await page.evaluate(() => localStorage.setItem("vi-role", "adviseur"));
  await page.goto("/onderzoek?q=Welke%20concurrenten%20bieden%20een%20collectiepolis");
  await expect(page.getByRole("button", { name: "Analyseer met AI" })).toHaveCount(0);
  await expect(page.getByText("AI: alleen teamleider").first()).toBeVisible();
  await expect(page.getByRole("button", { name: "Meer" })).toHaveCount(0);                    // kort adviseursmenu
  await expect(page.getByRole("link", { name: /Onderzoek \(AI\)/ })).toHaveCount(0);
  await expect(page.getByRole("link", { name: "Opvolgen" })).toHaveCount(0);                // geen klantgegevens in de tool
  await expect(page.getByRole("link", { name: "Oefenen" })).toBeVisible();
  await expect(page.getByText("Naslag")).toBeVisible();                                      // 4 hoofditems + naslag
  await expect(page.getByRole("link", { name: "Quiz" })).toHaveCount(0);
  await page.goto("/concurrenten");
  await expect(page.getByRole("button", { name: "Ontdekken met AI" })).toHaveCount(0);
  await page.goto("/oefenen");
  await expect(page.getByRole("tab", { name: "Rollenspel (AI)" })).toHaveCount(0);
  await expect(page.getByRole("tab", { name: "Ken je concurrent" })).toBeVisible();          // quiz zit in Oefenen
  expect(aiCalls).toEqual([]);
  await page.evaluate(() => { localStorage.setItem("vi-role", "teamleider"); sessionStorage.setItem("vi-team-ok", "1"); });
  await page.goto("/oefenen?tab=rollenspel");
  await expect(page.getByRole("button", { name: /Start oefengesprek/ })).toBeDisabled();   // geen sleutel in test
  await page.goto("/");
  await expect(page.getByText("Vandaag in het kort")).toBeVisible();                         // teamleider-start
});

test("rondleiding bij eerste gebruik, voornaam en uitleg-knop", async ({ browser }) => {
  const ctx = await browser.newContext();
  const page = await ctx.newPage();
  await page.goto("/");
  const dialog = page.getByRole("dialog");
  await expect(dialog.getByText("Het gesprek in vijf stappen")).toBeVisible();
  await dialog.getByLabel("Je voornaam").fill("Sanne");
  await dialog.getByRole("button", { name: "Volgende" }).click();
  await expect(dialog.getByText("Vraag eerst, vertel daarna")).toBeVisible();
  await dialog.getByRole("button", { name: "Overslaan" }).click();
  await expect(dialog).toHaveCount(0);
  expect(await page.evaluate(() => localStorage.getItem("vi-name"))).toBe("Sanne");
  await page.reload();
  await expect(page.getByRole("dialog")).toHaveCount(0);                                     // maar één keer
  await page.getByRole("button", { name: "Uitleg en rondleiding" }).click();
  await expect(page.getByRole("dialog").getByText("Het gesprek in vijf stappen")).toBeVisible();
  await ctx.close();
});

test("voortgang, werklijst en teamleidercode", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("/");
  await page.evaluate(() => localStorage.setItem("vi-name", "Sanne"));
  await page.goto("/voortgang");
  await expect(page.getByText(/geen ranglijst/).first()).toBeVisible();
  await asTeamleader(page);
  await page.goto("/werklijst");
  await expect(page.getByText("Teamleidercode voor AI instellen")).toBeVisible();
  await page.goto("/instellingen");
  await page.getByLabel("Nieuwe code").fill("geheim123");
  await page.getByRole("button", { name: "Code instellen" }).click();
  await expect(page.getByText("Actief")).toBeVisible();
  expect(await page.evaluate(async () => (await (await fetch("/api/ai/roleplay", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ provider_id: 1, messages: [], dry_run: true }) })).status))).toBe(403);
  await page.getByLabel("Huidige code").fill("geheim123");
  await page.getByRole("button", { name: "Code verwijderen" }).click();
  await expect(page.getByText("Niet ingesteld")).toBeVisible();
  expect(errors).toEqual([]);
});
