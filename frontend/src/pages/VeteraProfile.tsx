import * as React from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Lock, Save, CheckCircle2 } from "lucide-react";
import { api } from "@/lib/api";
import { cn } from "@/lib/utils";
import { VehicleIcon } from "@/components/VehicleIcon";
import { Button, Card, Loading, Notice, PageHeader } from "@/components/ui/primitives";

type Choice = { label: string; status: string; value: string };
type Q = { key: string; level?: string; label: string; help?: string; kind: "number" | "choice" | "text"; unit?: string; choices?: Choice[];
  toFinding?: (v: string) => { status: string; value_text: string; value_number?: number } };

const YESNO = (yes: string, no = "nee"): Choice[] => [
  { label: "Ja", status: "gedekt", value: yes }, { label: "Nee", status: "uitgesloten", value: no }];

/** Vragen voor gegevens die niet (volledig) in de openbare Vetera-documenten staan. */
const QUESTIONS: Q[] = [
  { key: "geb_km_beperking", label: "Maximaal aantal kilometers per jaar", kind: "number", unit: "km",
    help: "Het hoogste aantal dat een klant kan kiezen. Staat niet in de openbare documenten.",
    toFinding: (v) => ({ status: "voorwaardelijk", value_text: `max. ${Number(v).toLocaleString("nl-NL")} km` }) },
  { key: "acc_min_leeftijd_bestuurder", label: "Minimale leeftijd van de bestuurder", kind: "number", unit: "jaar",
    toFinding: (v) => ({ status: "voorwaardelijk", value_text: `${v} jaar` }) },
  { key: "er_standaard", level: "wa_brand_diefstal", label: "Standaard eigen risico bij WA + brand/diefstal", kind: "number", unit: "€",
    toFinding: (v) => ({ status: Number(v) === 0 ? "gedekt" : "voorwaardelijk", value_text: Number(v) === 0 ? "geen" : `€ ${v}`, value_number: Number(v) }) },
  { key: "er_standaard", level: "wa_volledig_casco", label: "Standaard eigen risico bij WA + casco", kind: "number", unit: "€",
    toFinding: (v) => ({ status: Number(v) === 0 ? "gedekt" : "voorwaardelijk", value_text: Number(v) === 0 ? "geen" : `€ ${v}`, value_number: Number(v) }) },
  { key: "dek_pechhulp", label: "Pechhulp", kind: "choice", help: "In de openbare documenten staat alleen pechhulp in het buitenland bij casco.",
    choices: [
      { label: "Nederland én buitenland standaard", status: "gedekt", value: "NL en buitenland standaard" },
      { label: "Alleen buitenland", status: "voorwaardelijk", value: "alleen buitenland" },
      { label: "Bij te verzekeren", status: "aanvullende_clausule", value: "als aanvullende dekking" },
      { label: "Niet mogelijk", status: "uitgesloten", value: "niet mogelijk" }] },
  { key: "dek_volledig_casco", level: "wa_volledig_casco", label: "Schade door eigen schuld (aanrijding) gedekt bij casco?", kind: "choice",
    choices: YESNO("ook eigen schuld") },
  { key: "dek_vandalisme", level: "wa_volledig_casco", label: "Vandalisme gedekt bij casco?", kind: "choice", choices: YESNO("ja") },
  { key: "dek_transport", level: "wa_volledig_casco", label: "Schade tijdens transport (aanhanger, trailer, vervoerder)?", kind: "choice",
    choices: [{ label: "Ja", status: "gedekt", value: "ja" }, { label: "Onder voorwaarden", status: "voorwaardelijk", value: "onder voorwaarden" },
      { label: "Nee", status: "uitgesloten", value: "nee" }] },
  { key: "dek_rechtsbijstand", label: "Rechtsbijstand", kind: "choice",
    choices: [{ label: "Standaard meeverzekerd", status: "gedekt", value: "standaard" },
      { label: "Bij te verzekeren", status: "aanvullende_clausule", value: "keuzedekking" }, { label: "Niet mogelijk", status: "uitgesloten", value: "niet mogelijk" }] },
  { key: "col_meerdere_voertuigen", label: "Verzamelpolis (meerdere voertuigen op één polis)", kind: "text",
    help: "Bijvoorbeeld: tot 7 auto's, ook motoren",
    toFinding: (v) => ({ status: "gedekt", value_text: v }) },
  { key: "acc_stalling", label: "Stallingseisen", kind: "text", help: "Bijvoorbeeld: afgesloten ruimte bij waarde boven € 20.000",
    toFinding: (v) => ({ status: "voorwaardelijk", value_text: v }) },
];

const VEH: Record<string, string> = { auto: "Auto", motor: "Motor", bromfiets: "Bromfiets", meerdere: "Alle voertuigen" };

export default function VeteraProfile() {
  const qc = useQueryClient();
  const provs = useQuery({ queryKey: ["providers"], queryFn: () => api.get<any[]>("/providers") });
  const vet = provs.data?.find((p) => p.is_reference);
  const prods = useQuery({ queryKey: ["products", vet?.id], queryFn: () => api.get<any[]>("/products", { provider_id: vet!.id }), enabled: !!vet });
  const feats = useQuery({ queryKey: ["features"], queryFn: () => api.get<any[]>("/features") });
  const oldtimer = (prods.data || []).filter((p) => (p.segment || "oldtimer") === "oldtimer");
  const [scope, setScope] = React.useState<string>("alle");
  const targets = oldtimer.filter((p) => scope === "alle" || p.vehicle_category === scope);
  const first = targets[0];
  const finds = useQuery({ queryKey: ["findings", first?.id], queryFn: () => api.get<any[]>("/findings", { product_id: first!.id }), enabled: !!first });
  const prio = useQuery({ queryKey: ["vetera-priorities", scope], queryFn: () => api.get("/insights/vetera-priorities", { vehicle: scope === "alle" ? "auto" : scope }) });
  const gain = (key: string) => prio.data?.items?.find((x: any) => x.key === key)?.gain as number | undefined;
  const [answers, setAnswers] = React.useState<Record<string, string>>({});
  const [busy, setBusy] = React.useState(false);
  React.useEffect(() => setAnswers({}), [scope]);

  if (provs.isLoading || prods.isLoading || feats.isLoading) return <Loading />;
  if (!vet || !oldtimer.length) return <Notice tone="caution" title="Nog geen Vetera-product">Laad eerst het startpakket.</Notice>;
  const fid = (key: string) => feats.data!.find((f) => f.key === key)?.id;
  const current = (q: Q) => (finds.data || []).find((f) => f.feature_id === fid(q.key) && (f.coverage_level || "") === (q.level || "") && f.is_current !== false);
  const qid = (q: Q) => `${q.key}|${q.level || ""}`;
  const changed = QUESTIONS.filter((q) => (answers[qid(q)] ?? "") !== "");
  // Invulhulp: eerst de velden die de meeste vergelijkingen van 'onbekend' naar een uitkomst brengen
  const ordered = [...QUESTIONS].sort((a, b) => (gain(b.key) ?? -1) - (gain(a.key) ?? -1));
  const topQs = ordered.filter((q) => (gain(q.key) ?? 0) > 0).slice(0, 5);
  const topGain = [...new Set(topQs.map((q) => q.key))].reduce((n, k) => n + (gain(k) || 0), 0);
  const nComp = prio.data?.competitors || 0;

  const save = async () => {
    setBusy(true);
    try {
      for (const q of changed) {
        const a = answers[qid(q)];
        const body = q.kind === "choice"
          ? (() => { const c = q.choices!.find((x) => x.label === a)!; return { status: c.status, value_text: c.value }; })()
          : q.toFinding!(a);
        for (const p of targets) {
          await api.post("/findings", { product_id: p.id, feature_id: fid(q.key), coverage_level: q.level || null, ...body,
            explanation: "Ingevuld door Vetera (eigen productkennis); vergrendeld." });
        }
      }
      toast.success(`${changed.length} antwoord(en) opgeslagen voor ${targets.length} product(en)`);
      setAnswers({});
      ["findings", "talkcard", "teamlead", "overview", "matrix", "vetera-priorities", "worklist"].forEach((k) => qc.invalidateQueries({ queryKey: [k] }));
    } catch (e: any) { toast.error(e.message); } finally { setBusy(false); }
  };

  return (
    <div>
      <PageHeader module="vetera" title="Vetera-gegevens" subtitle="Vul aan wat niet in de openbare Vetera-documenten staat. Je antwoorden worden vergrendeld en gaan altijd voor; niets overschrijft ze."
        actions={<Button variant="primary" icon={<Save className="h-4 w-4" />} disabled={!changed.length} loading={busy} onClick={save}>Opslaan ({changed.length})</Button>} />
      <div className="mb-5 flex flex-wrap items-center gap-2">
        <span className="text-[13px] font-medium text-ink-muted">Geldt voor</span>
        {["alle", ...oldtimer.map((p) => p.vehicle_category)].map((v) => (
          <button key={v} onClick={() => setScope(v)} className={cn("h-8 rounded-[10px] px-3 text-[13px] font-semibold ring-1", scope === v ? "bg-ink text-white ring-ink" : "bg-white text-ink-soft ring-line hover:bg-surface")}>
            <span className="flex items-center gap-1.5">{v !== "alle" && <VehicleIcon kind={v} className="h-4 w-4" />}{v === "alle" ? "Alle voertuigen" : VEH[v]}</span>
          </button>
        ))}
      </div>
      {topQs.length > 0 && (
        <Notice tone="info" className="mb-4" title={`Begin bovenaan: deze ${topQs.length} vragen halen ${topGain}× ‘onbekend’ weg`}>
          Bij {nComp} concurrenten is dit al bekend, alleen van Vetera nog niet. Elke ingevulde vraag maakt die vergelijkingen compleet, in de gesprekscoach en bij Vergelijken.
        </Notice>
      )}
      <Card className="divide-y divide-line">
        {ordered.map((q) => {
          const cur = current(q);
          const val = answers[qid(q)] ?? "";
          return (
            <div key={qid(q)} className="grid grid-cols-1 gap-3 px-5 py-4 md:grid-cols-[1fr_380px]">
              <div>
                <div className="flex flex-wrap items-center gap-2 text-[14px] font-bold">{q.label}{q.level && <span className="text-[11.5px] font-medium text-ink-muted">({q.level === "wa_volledig_casco" ? "casco" : "WA + brand/diefstal"})</span>}
                  {!!gain(q.key) && !cur && <span className="rounded-full bg-[#e3f7f1] px-2 py-0.5 text-[11px] font-bold text-[#00775f]">haalt {gain(q.key)}× onbekend weg</span>}</div>
                {q.help && <div className="mt-0.5 text-[12.5px] text-ink-muted">{q.help}</div>}
                <div className="mt-1.5 flex items-center gap-1.5 text-[12px]">
                  {cur ? (<>{cur.locked ? <Lock className="h-3 w-3 text-positive" /> : <CheckCircle2 className="h-3 w-3 text-ink-faint" />}
                    <span className="text-ink-soft">Nu: <b>{cur.value_text || cur.status}</b></span>
                    <span className="text-ink-faint">· {cur.origin === "handmatig" ? "door jou ingevuld" : cur.origin === "voorvergelijking" ? "uit de documenten" : cur.origin}</span></>)
                    : <span className="text-ink-faint">Nu: onbekend</span>}
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {q.kind === "choice" ? q.choices!.map((c) => (
                  <button key={c.label} onClick={() => setAnswers((a) => ({ ...a, [qid(q)]: val === c.label ? "" : c.label }))}
                    className={cn("h-9 rounded-[10px] px-3 text-[13px] font-semibold ring-1", val === c.label ? "bg-[#00866f] text-white ring-[#00866f]" : "bg-white text-ink-soft ring-line hover:bg-surface")}>{c.label}</button>
                )) : (
                  <div className="flex w-full items-center gap-2">
                    {q.unit === "€" && <span className="text-ink-muted">€</span>}
                    <input aria-label={q.label} type={q.kind === "number" ? "number" : "text"} min={0} value={val} placeholder={q.kind === "number" ? "bijv. 7500" : "Typ je antwoord"}
                      onChange={(e) => setAnswers((a) => ({ ...a, [qid(q)]: e.target.value }))}
                      className="h-10 w-full rounded-[10px] border-0 bg-white px-3 text-[14px] ring-1 ring-line focus:outline-none focus:ring-2 focus:ring-[#00866f]" />
                    {q.unit && q.unit !== "€" && <span className="text-ink-muted">{q.unit}</span>}
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </Card>
      <p className="mt-4 text-[12px] text-ink-muted">Opgeslagen antwoorden zijn ‘handmatig’ en vergrendeld. Je kunt ze later per bevinding wijzigen of ontgrendelen bij Vergelijken → Alle details.</p>
    </div>
  );
}
