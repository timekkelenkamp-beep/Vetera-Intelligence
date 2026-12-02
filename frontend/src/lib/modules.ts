import { LayoutGrid, Building2, Columns3, Calculator, Radar, Lightbulb, FileBarChart, FolderOpen, Settings, Compass, Rocket, Search, Gauge, BadgeCheck, MessageSquareWarning, Trophy, ListChecks, PieChart, Euro, MessagesSquare, GraduationCap, PhoneCall, TrendingUp, ClipboardList, type LucideIcon } from "lucide-react";

// Elk onderdeel heeft een eigen, heldere kleur.
export type ModuleKey = "overzicht" | "dashboard" | "concurrenten" | "voorwaarden" | "advies" | "premielab" | "marktmonitor" | "verbeterradar" | "rapportages" | "bronnen" | "instellingen" | "startpakket" | "onderzoek" | "vetera" | "ontbreekt" | "quiz" | "beoordelen" | "marktinzicht" | "prijscheck" | "gesprek" | "oefenen" | "opvolgen" | "voortgang" | "werklijst";
export const MODULES: Record<ModuleKey, { label: string; to: string; icon: LucideIcon; color: string; end?: boolean; hint?: string }> = {
  overzicht: { label: "Overzicht", to: "/", icon: LayoutGrid, color: "#00a383", end: true, hint: "Gesprekshulp of marktbeeld" },
  gesprek: { label: "Gesprekscoach", to: "/gesprek", icon: MessagesSquare, color: "#7b5cf0", hint: "Vragen, bezwaren, afsluiten" },
  voorwaarden: { label: "Vergelijken", to: "/voorwaarden", icon: Columns3, color: "#2a78d6", hint: "Vetera naast de markt" },
  concurrenten: { label: "Concurrenten", to: "/concurrenten", icon: Building2, color: "#7b5cf0", hint: "Alle aanbieders" },
  premielab: { label: "Premies", to: "/premielab", icon: Calculator, color: "#f2994a", hint: "Prijzen en Excel-import" },
  marktmonitor: { label: "Marktmonitor", to: "/marktmonitor", icon: Radar, color: "#e8544e" },
  verbeterradar: { label: "Verbeterradar", to: "/verbeterradar", icon: Lightbulb, color: "#e0a800" },
  advies: { label: "Adviestool", to: "/advies", icon: Compass, color: "#e8476a" },
  rapportages: { label: "Rapportages", to: "/rapportages", icon: FileBarChart, color: "#a14fd6" },
  onderzoek: { label: "Onderzoek (AI)", to: "/onderzoek", icon: Search, color: "#1aa3b8" },
  bronnen: { label: "Bronnen & documenten", to: "/bronnen", icon: FolderOpen, color: "#5856d6" },
  dashboard: { label: "Cijfers", to: "/dashboard", icon: Gauge, color: "#1f6f5f" },
  startpakket: { label: "Startpakket", to: "/start", icon: Rocket, color: "#00866f" },
  vetera: { label: "Vetera-gegevens", to: "/vetera", icon: BadgeCheck, color: "#00a383" },
  ontbreekt: { label: "Wat ontbreekt", to: "/ontbreekt", icon: MessageSquareWarning, color: "#e8544e" },
  beoordelen: { label: "Snel beoordelen", to: "/beoordelen", icon: ListChecks, color: "#7b5cf0", hint: "Klopt wat de app las?" },
  marktinzicht: { label: "Marktinzicht", to: "/marktinzicht", icon: PieChart, color: "#2a78d6", hint: "Klanttypes, marktstandaard, verliezen" },
  prijscheck: { label: "Prijscheck", to: "/prijscheck", icon: Euro, color: "#f2994a", hint: "Halfjaarlijks naast de dekking" },
  oefenen: { label: "Oefenen", to: "/oefenen", icon: GraduationCap, color: "#e8476a", hint: "Bezwarenquiz en rollenspel" },
  quiz: { label: "Quiz", to: "/quiz", icon: Trophy, color: "#e0a800", hint: "Ken je concurrent" },
  opvolgen: { label: "Opvolgen", to: "/opvolgen", icon: PhoneCall, color: "#00866f", hint: "Terugbellen zonder klantgegevens" },
  voortgang: { label: "Mijn voortgang", to: "/voortgang", icon: TrendingUp, color: "#2a78d6", hint: "Alleen voor jezelf" },
  werklijst: { label: "Werklijst", to: "/werklijst", icon: ClipboardList, color: "#e8544e", hint: "Wat moet er nog gebeuren?" },
  instellingen: { label: "Instellingen", to: "/instellingen", icon: Settings, color: "#8e8e93" },
};
export const NAV_MAIN: ModuleKey[] = ["overzicht", "werklijst", "gesprek", "voorwaarden", "concurrenten", "premielab"];
export const NAV_MORE: ModuleKey[] = ["marktinzicht", "opvolgen", "voortgang", "vetera", "beoordelen", "prijscheck", "ontbreekt", "oefenen", "quiz", "marktmonitor", "verbeterradar", "advies", "rapportages", "onderzoek", "bronnen", "dashboard", "startpakket", "instellingen"];
export const NAV_ORDER: ModuleKey[] = [...NAV_MAIN, ...NAV_MORE];

export function tileStyle(color: string) {
  return { background: `linear-gradient(160deg, color-mix(in srgb, ${color} 78%, white) 0%, ${color} 100%)` };
}

/** Onderdelen die alleen met AI werken: niet in het menu van de adviseur (tokens sparen). */
export const AI_ONLY: ModuleKey[] = ["onderzoek"];

/** Menu van de adviseur: kort, zonder 'Meer'. Overzicht ís de gesprekscoach. */
export const NAV_ADVISOR: ModuleKey[] = ["overzicht", "opvolgen", "voorwaarden", "concurrenten", "oefenen", "quiz", "ontbreekt", "voortgang"];

/** Korte uitleg per scherm (het ‘?’ naast de titel). */
export const MODULE_HELP: Partial<Record<ModuleKey, string>> = {
  overzicht: "Adviseur: het gesprek in vijf stappen. Kies de verzekeraar van de klant, stel de vragen en gebruik de onderbouwde antwoorden. Teamleider: het marktbeeld en wat er nog moet gebeuren.",
  gesprek: "Opening → Ontdekken → Vergelijken → Bezwaren → Afsluiten. Sneltoetsen: 1–5 fasen, B bezwaren, / ‘De klant zegt’.",
  voorwaarden: "Vetera naast de markt, per kenmerk. Klik op een cel voor de bron en het citaat.",
  concurrenten: "Alle aanbieders met hun producten, documenten en tijdlijn.",
  opvolgen: "Terugbelafspraken met alleen een eigen referentie (bijv. offertenummer). Geen naam, telefoon of e-mail van de klant.",
  voortgang: "Jouw eigen gesprekken, oefenscores en bijdragen. Alleen voor jezelf; er is geen ranglijst.",
  werklijst: "Alles wat nog aandacht vraagt, belangrijkste eerst. Klik op een regel om er direct mee aan de slag te gaan.",
  oefenen: "Oefen bezwaren met echte vergelijkingsdata. Het rollenspel met AI staat alleen in de teamleiderrol aan.",
  quiz: "Ken je concurrent: korte vragen over de vastgelegde verschillen.",
  ontbreekt: "Welke gegevens nog onbekend zijn. Vond je een passage? Stel hem voor met citaat (gatenjacht).",
  vetera: "Vul aan wat niet in de openbare Vetera-documenten staat. Bovenaan staat wat het meeste ‘onbekend’ weghaalt.",
  beoordelen: "Controleer wat de app in documenten las. Pas na controle zegt de coach het zonder ‘volgens onze gegevens’.",
  marktinzicht: "Klanttypes, marktstandaard, verliesanalyse, bezwaren en ontbrekende documenten.",
  premielab: "Premies uit rekenprofielen en offertes; alleen vergelijkbare premies worden naast elkaar gezet.",
  prijscheck: "Halfjaarlijks: prijs naast dekking per rekenprofiel.",
  instellingen: "AI, teamleidercode, broncontrole en back-ups.",
};
