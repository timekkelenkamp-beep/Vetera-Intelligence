import { LayoutGrid, Building2, Columns3, Calculator, Radar, Lightbulb, FileBarChart, FolderOpen, Settings, Compass, Rocket, Search, Gauge, BadgeCheck, MessageSquareWarning, Trophy, ListChecks, PieChart, Euro, MessagesSquare, GraduationCap, type LucideIcon } from "lucide-react";

// Elk onderdeel heeft een eigen, heldere kleur.
export type ModuleKey = "overzicht" | "dashboard" | "concurrenten" | "voorwaarden" | "advies" | "premielab" | "marktmonitor" | "verbeterradar" | "rapportages" | "bronnen" | "instellingen" | "startpakket" | "onderzoek" | "vetera" | "ontbreekt" | "quiz" | "beoordelen" | "marktinzicht" | "prijscheck" | "gesprek" | "oefenen";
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
  instellingen: { label: "Instellingen", to: "/instellingen", icon: Settings, color: "#8e8e93" },
};
export const NAV_MAIN: ModuleKey[] = ["overzicht", "gesprek", "voorwaarden", "concurrenten", "premielab"];
export const NAV_MORE: ModuleKey[] = ["marktinzicht", "vetera", "beoordelen", "prijscheck", "ontbreekt", "oefenen", "quiz", "marktmonitor", "verbeterradar", "advies", "rapportages", "onderzoek", "bronnen", "dashboard", "startpakket", "instellingen"];
export const NAV_ORDER: ModuleKey[] = [...NAV_MAIN, ...NAV_MORE];

export function tileStyle(color: string) {
  return { background: `linear-gradient(160deg, color-mix(in srgb, ${color} 78%, white) 0%, ${color} 100%)` };
}

/** Onderdelen die alleen met AI werken: niet in het menu van de adviseur (tokens sparen). */
export const AI_ONLY: ModuleKey[] = ["onderzoek"];
