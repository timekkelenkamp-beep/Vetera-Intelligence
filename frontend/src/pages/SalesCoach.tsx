import * as React from "react";
import { useSearchParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { toast } from "sonner";
import { MessageCircle, Search, ShieldCheck, Lightbulb, Scale, Flag, Copy, Sparkles, Check, AlertTriangle, Printer, ArrowRight, HelpCircle, Calculator, BookOpen } from "lucide-react";
import { api } from "@/lib/api";
import { cn } from "@/lib/utils";
import { SourceRef } from "@/components/common";
import { VehicleIcon, VEHICLE_LABEL } from "@/components/VehicleIcon";
import { useAiAction } from "@/components/AiAction";
import { Button, Card, EmptyState, Loading, PageHeader, Segmented } from "@/components/ui/primitives";

type Answers = Record<string, string>;
const PHASES = [
  { key: "opening", label: "Opening", icon: MessageCircle },
  { key: "ontdekken", label: "Ontdekken", icon: Search },
  { key: "vergelijken", label: "Vergelijken", icon: Scale },
  { key: "bezwaren", label: "Bezwaren", icon: ShieldCheck },
  { key: "afsluiten", label: "Afsluiten", icon: Flag },
];
const VERDICT: Record<string, { label: string; color: string }> = {
  vetera: { label: "Vetera ruimer", color: "#00775f" }, concurrent: { label: "concurrent ruimer", color: "#c0332b" },
  gelijk: { label: "gelijk", color: "#6f6c88" }, anders: { label: "anders geregeld", color: "#2a78d6" }, onbekend: { label: "onbekend", color: "#9a6300" },
};
const tint = (c: string, p = 12) => ({ background: `color-mix(in srgb, ${c} ${p}%, var(--mix-base))`, color: `color-mix(in srgb, ${c}, var(--mix-ink) var(--lift))` });

/** Gesprekscoach: het hele salesgesprek in vijf stappen, met eerlijke, onderbouwde antwoorden. */
export default function SalesCoach() {
  const [params, setParams] = useSearchParams();
  const pid = Number(params.get("c")) || null;
  const vehicle = params.get("v") || "auto";
  const phase = params.get("fase") || "opening";
  const set = (patch: Record<string, string | null>) => {
    const p = new URLSearchParams(params);
    Object.entries(patch).forEach(([k, v]) => (v ? p.set(k, v) : p.delete(k)));
    setParams(p, { replace: true });
  };
  const [answers, setAnswers] = React.useState<Answers>({});
  const [objKey, setObjKey] = React.useState<string | null>(null);
  const [used, setUsed] = React.useState<string[]>([]);
  React.useEffect(() => { setObjKey(null); setUsed([]); }, [pid]);

  const disc = useQuery({ queryKey: ["sales-discovery", pid, vehicle], queryFn: () => api.get("/sales/discovery", { provider_id: pid || undefined, vehicle }), placeholderData: (p) => p });
  const provs = useQuery({ queryKey: ["providers", "competitors", "oldtimer", vehicle], queryFn: () => api.get<any[]>("/insights/competitors", { segment: "oldtimer", vehicle }) });
  const personas = useQuery({ queryKey: ["personas-list"], queryFn: () => api.get<any[]>("/insights/personas/list"), staleTime: Infinity });

  // Wat de klant antwoordde, bepaalt klanttype, wat telt en wat wegvalt.
  const derived = React.useMemo(() => {
    const skip = new Set<string>(), rel = new Set<string>();
    let persona = "";
    for (const q of disc.data?.questions || []) {
      const o = q.options.find((x: any) => x.value === answers[q.key]);
      if (!o) continue;
      q.features.forEach((f: string) => (o.relevant ? rel : skip).add(f));
      if (o.persona) persona = o.persona;
    }
    return { skip: [...skip].join(","), relevant: [...rel].join(","), persona: params.get("k") || persona };
  }, [answers, disc.data, params]);
  const ctx = { pid: pid!, vehicle, persona: derived.persona, skip: derived.skip, relevant: derived.relevant };
  const prov = provs.data?.find((p) => p.id === pid);

  const openObjection = (k: string) => { setObjKey(k); setUsed((u) => (u.includes(k) ? u : [...u, k])); set({ fase: "bezwaren" }); };

  return (
    <div className="mx-auto max-w-[1100px]">
      <PageHeader module="gesprek" title="Gesprekscoach" subtitle="Vraag eerst, vertel daarna. Elk antwoord komt uit de vastgelegde voorwaarden; is iets onbekend, dan zoek je het uit."
        actions={pid ? <Button variant="secondary" icon={<Printer className="h-4 w-4" />} onClick={() => window.open(`/spiek/${pid}?v=${vehicle}${derived.persona ? `&k=${derived.persona}` : ""}`, "_blank")}>Spiekbrief</Button> : undefined} />

      <Card className="mb-4 p-4">
        <div className="flex flex-wrap items-center gap-3">
          <select aria-label="Concurrent" value={pid || ""} onChange={(e) => set({ c: e.target.value || null })}
            className="h-10 min-w-[220px] rounded-[12px] border-0 bg-surface px-3 text-[14px] font-semibold ring-1 ring-line">
            <option value="">Welke verzekeraar heeft de klant nu?</option>
            {(provs.data || []).map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
          </select>
          <Segmented value={vehicle} onChange={(v) => set({ v: v === "auto" ? null : v })} options={["auto", "motor", "bromfiets"].map((v) => ({ value: v, label: <><VehicleIcon kind={v} className="h-4 w-4" />{VEHICLE_LABEL[v]}</> }))} />
          <div className="flex flex-wrap gap-1.5">
            {(personas.data || []).map((p) => (
              <button key={p.key} title={p.hint} onClick={() => set({ k: params.get("k") === p.key ? null : p.key })}
                className={cn("rounded-full px-3 py-1 text-[12.5px] font-semibold ring-1", derived.persona === p.key ? "bg-[#2a78d6] text-white ring-[#2a78d6]" : "bg-white text-ink-muted ring-line hover:text-ink")}>
                {p.label}{derived.persona === p.key && !params.get("k") ? " · uit antwoorden" : ""}
              </button>
            ))}
          </div>
        </div>
        <SaysBar pid={pid} onMatch={(r) => { if (r.provider_id && r.provider_id !== pid) set({ c: String(r.provider_id), fase: "bezwaren" }); if (r.keys[0]) openObjection(r.keys[0]); }} />
      </Card>

      <nav className="mb-5 grid grid-cols-5 gap-1 rounded-[16px] bg-surface p-1" aria-label="Fasen van het gesprek">
        {PHASES.map((p, i) => (
          <button key={p.key} onClick={() => set({ fase: p.key })} aria-current={phase === p.key ? "step" : undefined}
            className={cn("flex items-center justify-center gap-2 rounded-[12px] px-2 py-2.5 text-[13px] font-bold transition-colors", phase === p.key ? "bg-white text-ink shadow-soft" : "text-ink-muted hover:text-ink")}>
            <span className={cn("flex h-5 w-5 items-center justify-center rounded-full text-[11px]", phase === p.key ? "bg-[#00866f] text-white" : "bg-white text-ink-faint")}>{i + 1}</span>
            <span className="hidden sm:inline">{p.label}</span>
          </button>
        ))}
      </nav>

      {!pid ? (
        phase === "ontdekken" && disc.data ? <Discover data={disc.data} answers={answers} setAnswers={setAnswers} /> :
        <Card><EmptyState icon={<MessageCircle className="h-6 w-6" />} title="Kies eerst de verzekeraar van de klant" description="Dan past de coach de vragen, bezwaren en voorbeelden aan op die concurrent. Ontdekvragen kunnen ook zonder." /></Card>
      ) : (
        <>
          {phase === "opening" && <Opening ctx={ctx} name={prov?.name} next={() => set({ fase: "ontdekken" })} />}
          {phase === "ontdekken" && disc.data && <Discover data={disc.data} answers={answers} setAnswers={setAnswers} onObjection={openObjection} />}
          {phase === "vergelijken" && <Compare ctx={ctx} onObjection={openObjection} />}
          {phase === "bezwaren" && <Objections ctx={ctx} selected={objKey} onSelect={openObjection} />}
          {phase === "afsluiten" && <Close ctx={ctx} used={used} />}
        </>
      )}
      <p className="mt-6 flex items-center gap-1.5 text-[12px] text-ink-muted"><ShieldCheck className="h-3.5 w-3.5" /> Vangrails: alleen beweringen met bron · onbekend = uitzoeken, nooit ‘niet verzekerd’ · eerlijk zijn waar een concurrent ruimer is · de polisvoorwaarden zijn leidend.</p>
    </div>
  );
}

function SaysBar({ pid, onMatch }: { pid: number | null; onMatch: (r: any) => void }) {
  const [q, setQ] = React.useState("");
  const go = async () => {
    if (q.trim().length < 3) return;
    try {
      const r = await api.get("/sales/match", { q, provider_id: pid || undefined });
      if (!r.keys.length && !r.provider_id) { toast("Geen bezwaar herkend. Kies er een bij Bezwaren."); return; }
      if (!r.provider_id) { toast("Kies eerst de verzekeraar van de klant."); return; }
      onMatch(r); setQ("");
    } catch (e: any) { toast.error(e.message); }
  };
  return (
    <div className="mt-3 flex gap-2">
      <div className="relative flex-1">
        <MessageCircle className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#7b5cf0]" />
        <input value={q} onChange={(e) => setQ(e.target.value)} onKeyDown={(e) => e.key === "Enter" && go()} aria-label="De klant zegt"
          placeholder="De klant zegt… bijv. ‘bij ASR is het goedkoper’ of ‘daar is diefstal beter geregeld’"
          className="h-11 w-full rounded-[12px] border-0 bg-[color-mix(in_srgb,#7b5cf0_7%,var(--mix-base))] pl-9 pr-3 text-[14px] ring-1 ring-[#d9d0fb] focus:outline-none focus:ring-2 focus:ring-[#7b5cf0]" />
      </div>
      <Button variant="primary" onClick={go}>Antwoord</Button>
    </div>
  );
}

function Opening({ ctx, name, next }: { ctx: any; name?: string; next: () => void }) {
  const { data } = useQuery({ queryKey: ["sales-cheat", ctx.pid, ctx.vehicle, ctx.persona], queryFn: () => api.get(`/sales/cheat/${ctx.pid}`, { vehicle: ctx.vehicle, persona: ctx.persona || undefined }) });
  if (!data) return <Loading />;
  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-[1.3fr_1fr]">
      <Card className="p-5">
        <div className="mb-2 text-[12px] font-bold uppercase tracking-wide text-ink-faint">Zo kun je openen</div>
        <p className="text-[16px] leading-relaxed">“Fijn dat u belt. U bent nu verzekerd bij {name}, begrijp ik. Mag ik eerst een paar vragen stellen over hoe u het voertuig gebruikt? Dan kan ik eerlijk laten zien waar het verschil zit, en waar niet.”</p>
        <div className="mt-4 rounded-[12px] bg-surface p-3 text-[13px] text-ink-soft"><b>Waarom zo?</b> Wie eerst vraagt, weet welke verschillen voor deze klant tellen. Dan vertel je alleen wat raakt, en voorkom je een opsomming.</div>
        <Button className="mt-4" variant="primary" onClick={next}>Naar de vragen <ArrowRight className="h-4 w-4" /></Button>
      </Card>
      <Card className="p-5">
        <div className="mb-2 text-[12px] font-bold uppercase tracking-wide text-ink-faint">In je achterhoofd</div>
        <div className="space-y-2 text-[13.5px]">
          {data.strengths.map((s: any) => <div key={s.feature} className="flex gap-2"><Check className="mt-0.5 h-4 w-4 shrink-0 text-[#00866f]" /><span><b>{s.feature}:</b> Vetera {s.vetera}; {name} {s.other}</span></div>)}
          {!data.strengths.length && <p className="text-ink-muted">Nog geen aantoonbaar voordeel van Vetera vastgelegd tegenover {name}.</p>}
          {data.honest && <div className="flex gap-2 rounded-[10px] p-2" style={tint("#c0332b", 8)}><AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" /><span><b>Eerlijk punt:</b> {data.honest.feature}: bij {name} {data.honest.other}, bij Vetera {data.honest.vetera}.</span></div>}
        </div>
      </Card>
    </div>
  );
}

function Discover({ data, answers, setAnswers, onObjection }: { data: any; answers: Answers; setAnswers: (a: Answers) => void; onObjection?: (k: string) => void }) {
  const done = Object.keys(answers).length;
  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between text-[13px] text-ink-muted">
        <span>{data.note}</span>
        <span className="tabular">{done} van {data.questions.length} beantwoord{done ? <button className="ml-2 font-semibold text-accent hover:underline" onClick={() => setAnswers({})}>opnieuw</button> : null}</span>
      </div>
      {data.questions.map((q: any) => {
        const a = answers[q.key];
        const opt = q.options.find((o: any) => o.value === a);
        const tag = q.tag === "kans" ? { t: "kans", c: "#00775f" } : q.tag === "risico" ? { t: "let op", c: "#c0332b" } : null;
        return (
          <Card key={q.key} className={cn("p-4 transition-opacity", opt && opt.relevant === false && "opacity-60")}>
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  {tag && <span className="shrink-0 whitespace-nowrap rounded-full px-2 py-0.5 text-[11px] font-bold uppercase" style={tint(tag.c)}>{tag.t}</span>}
                  <span className="text-[15px] font-bold">“{q.q}”</span>
                </div>
                {data.competitor && <div className="mt-1 text-[12.5px] text-ink-muted">{q.tip}</div>}
                {q.facts.length > 0 && (
                  <div className="mt-1.5 flex flex-wrap gap-1.5">
                    {q.facts.map((f: any) => (
                      <button key={f.key} onClick={() => onObjection?.(`kenmerk:${f.key}`)} className="rounded-full px-2 py-0.5 text-[11.5px] font-semibold hover:underline" style={tint(VERDICT[f.verdict].color, 10)}
                        title={`Vetera: ${f.vetera} · concurrent: ${f.other}`}>{f.feature}: {VERDICT[f.verdict].label}</button>
                    ))}
                  </div>
                )}
              </div>
              <div className="flex flex-wrap gap-1.5">
                {q.options.map((o: any) => (
                  <button key={o.value} onClick={() => setAnswers({ ...answers, [q.key]: a === o.value ? "" : o.value })}
                    className={cn("rounded-[10px] px-3 py-1.5 text-[13px] font-semibold ring-1", a === o.value ? "bg-ink text-white ring-ink" : "bg-white ring-line hover:bg-surface")}>{o.label}</button>
                ))}
              </div>
            </div>
            {opt && <div className="mt-2 text-[12px] font-semibold" style={{ color: opt.relevant ? "#00775f" : "#6f6c88" }}>{opt.relevant ? "Telt voor deze klant" : "Speelt voor deze klant geen rol: valt weg als argument"}{opt.persona ? " · klanttype aangepast" : ""}</div>}
          </Card>
        );
      })}
    </div>
  );
}

function Compare({ ctx, onObjection }: { ctx: any; onObjection: (k: string) => void }) {
  const tc = useQuery({ queryKey: ["talkcard", ctx.pid, "", ctx.vehicle, "oldtimer", ctx.persona], queryFn: () => api.get(`/insights/talkcard/${ctx.pid}`, { vehicle: ctx.vehicle, persona: ctx.persona || undefined }) });
  const sc = useQuery({ queryKey: ["sales-scen", ctx.pid, ctx.vehicle, ctx.persona, ctx.skip], queryFn: () => api.get(`/sales/scenarios/${ctx.pid}`, { vehicle: ctx.vehicle, persona: ctx.persona || undefined, skip: ctx.skip || undefined }) });
  if (!tc.data) return <Loading />;
  if (!tc.data.ready) return <Card><EmptyState title={tc.data.message} /></Card>;
  const skip = new Set<string>((ctx.skip || "").split(",").filter(Boolean));
  const rel = new Set<string>((ctx.relevant || "").split(",").filter(Boolean));
  const sortRel = (xs: any[]) => xs.filter((x) => !skip.has(x.key) && x.weight > 0).sort((a, b) => Number(rel.has(b.key)) - Number(rel.has(a.key)));
  const pro = sortRel(tc.data.vetera_better), con = sortRel(tc.data.competitor_better);
  const name = tc.data.provider.name;
  return (
    <div className="space-y-5">
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <PointList title="Vertel dit (sterk voor deze klant)" color="#00775f" items={pro} name={name} rel={rel} onObjection={onObjection} empty="Geen aantoonbaar voordeel dat voor deze klant telt." />
        <PointList title="Benoem dit eerlijk als het ter sprake komt" color="#c0332b" items={con} name={name} rel={rel} onObjection={onObjection} empty={`Geen punt waar ${name} aantoonbaar ruimer is (voor zover bekend).`} />
      </div>
      <PriceTool ctx={ctx} />
      <Card className="p-5">
        <div className="mb-1 flex items-center gap-2 text-[15px] font-extrabold"><BookOpen className="h-5 w-5 text-[#a14fd6]" /> Schadeverhalen: maak het verschil voelbaar</div>
        <p className="mb-3 text-[12.5px] text-ink-muted">{sc.data?.note}</p>
        {!sc.data ? <Loading /> : !sc.data.scenarios.length ? <p className="text-[13px] text-ink-muted">Nog te weinig bekend voor een voorbeeld.</p> : (
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            {sc.data.scenarios.slice(0, 6).map((s: any) => (
              <div key={s.key} className={cn("rounded-[14px] p-4 ring-1 ring-line", !s.relevant && "opacity-60")}>
                <div className="flex items-start justify-between gap-2">
                  <div className="text-[14.5px] font-bold">{s.title}</div>
                  <span className="shrink-0 rounded-full px-2 py-0.5 text-[11px] font-bold" style={tint(s.outcome === "vetera" ? "#00775f" : s.outcome === "concurrent" ? "#c0332b" : s.outcome === "gemengd" ? "#2a78d6" : "#6f6c88")}>{s.outcome === "vetera" ? "Vetera gunstiger" : s.outcome === "concurrent" ? `${name} gunstiger` : s.outcome === "gemengd" ? "deels gunstiger" : "geen verschil"}</span>
                </div>
                <p className="mt-1 text-[13px] italic text-ink-soft">“{s.story}”</p>
                <ul className="mt-2 space-y-1">
                  {s.rows.map((r: any) => (
                    <li key={r.feature} className="text-[12.5px]"><b>{r.feature}</b> <span style={{ color: VERDICT[r.verdict].color }}>({VERDICT[r.verdict].label})</span>: Vetera {r.vetera} · {name} {r.other}
                      {r.sources.map((x: any, i: number) => <SourceRef key={i} versionId={x.version_id} page={x.page} quote={x.quote} label={x.side === "Vetera" ? "bron V" : "bron C"} className="ml-1" />)}
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        )}
      </Card>
    </div>
  );
}

function PointList({ title, color, items, name, rel, onObjection, empty }: { title: string; color: string; items: any[]; name: string; rel: Set<string>; onObjection: (k: string) => void; empty: string }) {
  return (
    <Card className="p-5">
      <div className="mb-3 text-[15px] font-extrabold" style={{ color }}>{title}</div>
      {!items.length ? <p className="text-[13px] text-ink-muted">{empty}</p> : (
        <ul className="space-y-2.5">
          {items.slice(0, 6).map((x) => (
            <li key={x.key} className="text-[13.5px]">
              <div className="flex items-center gap-1.5 font-bold">{x.feature}{rel.has(x.key) && <span className="rounded-full bg-[#e3f7f1] px-1.5 text-[10.5px] font-bold text-[#00775f]">telt voor klant</span>}</div>
              <div className="text-ink-soft">Vetera: {x.vetera} · {name}: {x.other}
                {x.vetera_source && <SourceRef versionId={x.vetera_source.version_id} page={x.vetera_source.page} quote={x.vetera_source.quote} label="bron V" className="ml-1" />}
                {x.other_source && <SourceRef versionId={x.other_source.version_id} page={x.other_source.page} quote={x.other_source.quote} label="bron C" className="ml-1" />}
              </div>
              {x.impact && <div className="text-[12px] text-ink-muted">{x.impact}</div>}
              <button onClick={() => onObjection(`kenmerk:${x.key}`)} className="text-[12px] font-semibold text-accent hover:underline">Wat zeg ik als de klant hierover begint?</button>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}

const eur0 = (n: number) => n.toLocaleString("nl-NL", { style: "currency", currency: "EUR", maximumFractionDigits: 0 });
const parse = (s: string) => { const n = Number(String(s).replace(/\./g, "").replace(",", ".")); return Number.isFinite(n) && n > 0 ? n : null; };

function PriceTool({ ctx }: { ctx: any }) {
  const { data } = useQuery({ queryKey: ["sales-price", ctx.pid, ctx.vehicle, ctx.persona, ctx.skip], queryFn: () => api.get(`/sales/price/${ctx.pid}`, { vehicle: ctx.vehicle, persona: ctx.persona || undefined, skip: ctx.skip || undefined }) });
  const [v, setV] = React.useState(""), [o, setO] = React.useState(""), [dmg, setDmg] = React.useState("2000");
  React.useEffect(() => { if (data) { setV(data.offers.vetera ? String(Math.round(data.offers.vetera)) : ""); setO(data.offers.other ? String(Math.round(data.offers.other)) : ""); } }, [data]);
  if (!data) return null;
  const pv = parse(v), po = parse(o), d = parse(dmg) || 0;
  const diff = pv != null && po != null ? pv - po : null;
  const er = data.deductible;
  const erDiff = er.vetera != null && er.other != null ? Math.min(d, er.other) - Math.min(d, er.vetera) : null;
  return (
    <Card id="prijs" className="p-5">
      <div className="mb-1 flex items-center gap-2 text-[15px] font-extrabold"><Calculator className="h-5 w-5 text-[#f2994a]" /> Prijsbezwaar omrekenen</div>
      <p className="mb-3 text-[12.5px] text-ink-muted">{data.note}</p>
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-[1fr_1.2fr]">
        <div className="space-y-2.5">
          <PriceInput label="Jaarpremie Vetera" value={v} onChange={setV} hint={data.offers.vetera ? "mediaan uit offertes" : undefined} />
          <PriceInput label={`Jaarpremie ${data.competitor}`} value={o} onChange={setO} hint={data.offers.other ? `mediaan uit ${data.offers.other_count} offerte(s)` : "uit de offerte van de klant"} />
          {data.profiles.avg_diff_pct != null && <p className="text-[12px] text-ink-muted">Rekenprofielen: {data.competitor} gemiddeld {Math.abs(data.profiles.avg_diff_pct).toFixed(0)}% {data.profiles.avg_diff_pct < 0 ? "goedkoper" : "duurder"} ({data.profiles.profiles} profiel(en)).</p>}
        </div>
        <div className="rounded-[14px] bg-surface p-4">
          {diff == null ? <p className="text-[13px] text-ink-muted">Vul beide jaarpremies in. Niets wordt geschat.</p> : (
            <>
              <div className="text-[12px] font-semibold uppercase tracking-wide text-ink-faint">Verschil</div>
              <div className="text-[28px] font-extrabold tabular leading-tight">{diff > 0 ? `Vetera ${eur0(diff)} duurder` : diff < 0 ? `Vetera ${eur0(-diff)} goedkoper` : "Even duur"}</div>
              {diff > 0 && <div className="text-[15px] font-bold text-[#00775f]">= {eur0(diff / 12)} per maand · {eur0(diff / 52)} per week</div>}
              {erDiff != null && erDiff !== 0 && (
                <div className="mt-2 text-[13px]">Bij één schade van <input aria-label="Schadebedrag" value={dmg} onChange={(e) => setDmg(e.target.value)} className="mx-1 h-7 w-20 rounded-[8px] border-0 bg-white px-2 text-right tabular ring-1 ring-line" /> betaalt de klant aan eigen risico bij Vetera <b>{eur0(Math.abs(erDiff))} {erDiff > 0 ? "minder" : "meer"}</b> ({er.vetera_text} tegenover {er.other_text}).</div>
              )}
              {diff > 0 && data.strengths.length > 0 && (
                <div className="mt-3 text-[13px]"><b>Daarvoor krijgt de klant:</b>
                  <ul className="mt-1 list-disc pl-5">{data.strengths.map((s: any) => <li key={s.feature}>{s.feature}: {s.vetera} (bij {data.competitor}: {s.other})</li>)}</ul>
                </div>
              )}
              {diff > 0 && <p className="mt-3 rounded-[10px] bg-white p-2.5 text-[13px] italic">“Het verschil is {eur0(diff / 12)} per maand. Daarvoor {data.strengths[0] ? `is bijvoorbeeld ${data.strengths[0].feature.toLowerCase()} bij ons ${data.strengths[0].vetera}` : "krijgt u wat ik net liet zien"}. Wat is dat voor u waard?”</p>}
            </>
          )}
        </div>
      </div>
    </Card>
  );
}

function PriceInput({ label, value, onChange, hint }: { label: string; value: string; onChange: (s: string) => void; hint?: string }) {
  return (
    <label className="block">
      <span className="text-[12.5px] font-semibold">{label}{hint && <span className="font-normal text-ink-faint"> · {hint}</span>}</span>
      <input inputMode="decimal" value={value} onChange={(e) => onChange(e.target.value.replace(/[^\d.,]/g, ""))} placeholder="€ per jaar"
        className="mt-1 h-10 w-full rounded-[10px] border-0 bg-surface px-3 text-[15px] tabular ring-1 ring-line focus:outline-none focus:ring-2 focus:ring-[#f2994a]" />
    </label>
  );
}

function Objections({ ctx, selected, onSelect }: { ctx: any; selected: string | null; onSelect: (k: string) => void }) {
  const menu = useQuery({ queryKey: ["sales-menu", ctx.pid, ctx.vehicle, ctx.persona], queryFn: () => api.get(`/sales/objections/${ctx.pid}`, { vehicle: ctx.vehicle, persona: ctx.persona || undefined }) });
  const key = selected || "prijs";
  const ans = useQuery({ queryKey: ["sales-obj", ctx.pid, key, ctx.vehicle, ctx.persona, ctx.skip], queryFn: () => api.get(`/sales/objection/${ctx.pid}`, { key, vehicle: ctx.vehicle, persona: ctx.persona || undefined, skip: ctx.skip || undefined }), placeholderData: (p) => p });
  const [showAll, setShowAll] = React.useState(false);
  if (!menu.data) return <Loading />;
  const feats = menu.data.features.filter((f: any) => showAll || f.verdict !== "onbekend");
  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-[320px_1fr]">
      <Card className="p-4">
        <div className="mb-2 text-[12px] font-bold uppercase tracking-wide text-ink-faint">De klant zegt…</div>
        <div className="space-y-1">
          {menu.data.fixed.map((o: any) => (
            <button key={o.key} onClick={() => onSelect(o.key)} className={cn("w-full rounded-[10px] px-3 py-2 text-left text-[13.5px] font-semibold", key === o.key ? "bg-[#7b5cf0] text-white" : "hover:bg-surface")}>“{o.says}”</button>
          ))}
        </div>
        <div className="mb-2 mt-4 text-[12px] font-bold uppercase tracking-wide text-ink-faint">“Daar is … beter”</div>
        <div className="flex flex-wrap gap-1.5">
          {feats.map((f: any) => (
            <button key={f.key} onClick={() => onSelect(f.key)} className={cn("rounded-full px-2.5 py-1 text-[12px] font-semibold ring-1", key === f.key ? "ring-2 ring-ink" : "ring-transparent")} style={tint(VERDICT[f.verdict].color, 11)}>{f.label}</button>
          ))}
        </div>
        <button onClick={() => setShowAll(!showAll)} className="mt-2 text-[12px] font-semibold text-accent hover:underline">{showAll ? "Alleen bekende kenmerken" : "Ook onbekende kenmerken"}</button>
      </Card>
      {!ans.data ? <Loading /> : <ObjectionAnswer a={ans.data} pid={ctx.pid} />}
    </div>
  );
}

const STEP_COLOR: Record<string, string> = { Erkennen: "#2a78d6", Vragen: "#7b5cf0", Onderbouwen: "#00866f", Voorstel: "#f2994a" };

function ObjectionAnswer({ a, pid }: { a: any; pid: number }) {
  const [asked, setAsked] = React.useState(false);
  const [prop, setProp] = React.useState<{ author: string; text: string } | null>(null);
  React.useEffect(() => { setAsked(false); setProp(null); }, [a.key]);
  const research = async () => {
    try { await api.post("/insights/feedback", { provider_id: pid, feature: a.label, note: "Klantvraag in een gesprek; nog onbekend. Graag uitzoeken." }); setAsked(true); toast.success("Doorgezet: de teamleider ziet de vraag"); } catch (e: any) { toast.error(e.message); }
  };
  const propose = async () => {
    if (!prop) return;
    try { await api.post("/sales/scripts", { objection_key: a.key, text: prop.text, author: prop.author }); toast.success("Voorgesteld; de teamleider kan het vastzetten"); setProp(null); } catch (e: any) { toast.error(e.message); }
  };
  return (
    <Card className="overflow-hidden">
      <div className="border-b border-line px-5 py-4">
        <div className="text-[12px] font-bold uppercase tracking-wide text-ink-faint">De klant zegt</div>
        <div className="text-[20px] font-extrabold leading-snug">“{a.says}”</div>
        {a.verdict && <span className="mt-1 inline-block rounded-full px-2 py-0.5 text-[11.5px] font-bold" style={tint(VERDICT[a.verdict].color)}>Feit: {VERDICT[a.verdict].label}</span>}
      </div>
      {a.scripts.length > 0 && (
        <div className="border-b border-line bg-[#e3f7f1] px-5 py-3 text-[13.5px] text-[#00553f]">
          <div className="text-[11.5px] font-bold uppercase tracking-wide">Werkt in de praktijk · vastgezet door teamleider</div>
          {a.scripts.map((s: any) => <p key={s.id} className="mt-1">“{s.text}”{s.author && <span className="text-[12px] opacity-75"> ({s.author})</span>}</p>)}
        </div>
      )}
      <ol className="space-y-3 px-5 py-4">
        {a.steps.map((s: any, i: number) => (
          <li key={i} className="flex gap-3">
            <span className="mt-0.5 h-fit shrink-0 rounded-full px-2 py-0.5 text-[11px] font-bold" style={tint(STEP_COLOR[s.step] || "#6f6c88")}>{s.step}</span>
            <div className="min-w-0">
              <p className="text-[14.5px] leading-relaxed">{s.text}</p>
              {s.note && <p className="mt-0.5 flex gap-1 text-[12px] text-ink-muted"><Lightbulb className="mt-0.5 h-3.5 w-3.5 shrink-0" />{s.note}</p>}
              {s.sources.length > 0 && <div className="mt-0.5 flex flex-wrap gap-2 text-[12px]">{s.sources.map((x: any, j: number) => <SourceRef key={j} versionId={x.version_id} page={x.page} quote={x.quote} label={`bron ${x.side}`} />)}</div>}
            </div>
          </li>
        ))}
      </ol>
      {a.careful && <div className="mx-5 mb-3 flex gap-2 rounded-[10px] p-2.5 text-[12.5px] font-semibold" style={tint("#9a6300", 12)}><AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />{a.careful}</div>}
      <div className="flex flex-wrap items-center gap-2 border-t border-line bg-surface/50 px-5 py-3">
        {a.tools.includes("prijs") && <span className="text-[12.5px] text-ink-muted">Reken het om bij <b>Vergelijken → Prijsbezwaar</b>.</span>}
        {a.action === "uitzoeken" && <Button size="sm" variant="primary" disabled={asked} icon={<HelpCircle className="h-3.5 w-3.5" />} onClick={research}>{asked ? "Doorgezet" : "Uitzoeken"}</Button>}
        <Button size="sm" variant="ghost" onClick={() => setProp(prop ? null : { author: "", text: "" })}>Mijn antwoord werkte: voorstellen</Button>
        <span className="ml-auto text-[11.5px] text-ink-faint">{a.note}</span>
      </div>
      {prop && (
        <div className="space-y-2 border-t border-line px-5 py-3">
          <textarea value={prop.text} onChange={(e) => setProp({ ...prop, text: e.target.value })} rows={3} aria-label="Jouw antwoord" placeholder="Wat zei je precies, en waarom werkte het?" className="w-full rounded-[10px] border-0 bg-surface p-3 text-[13.5px] ring-1 ring-line" />
          <div className="flex gap-2"><input value={prop.author} onChange={(e) => setProp({ ...prop, author: e.target.value })} placeholder="Je voornaam" aria-label="Je voornaam" className="h-9 flex-1 rounded-[10px] border-0 bg-surface px-3 text-[13px] ring-1 ring-line" /><Button size="sm" variant="primary" onClick={propose}>Voorstellen</Button></div>
        </div>
      )}
    </Card>
  );
}

function Close({ ctx, used }: { ctx: any; used: string[] }) {
  const { data } = useQuery({ queryKey: ["sales-close", ctx.pid, ctx.vehicle, ctx.persona, ctx.skip, ctx.relevant], queryFn: () => api.get(`/sales/closing/${ctx.pid}`, { vehicle: ctx.vehicle, persona: ctx.persona || undefined, skip: ctx.skip || undefined, relevant: ctx.relevant || undefined }) });
  const menu = useQuery({ queryKey: ["sales-menu", ctx.pid, ctx.vehicle, ctx.persona], queryFn: () => api.get(`/sales/objections/${ctx.pid}`, { vehicle: ctx.vehicle, persona: ctx.persona || undefined }) });
  const [mail, setMail] = React.useState(""), [naam, setNaam] = React.useState(""), [adv, setAdv] = React.useState("");
  const [warn, setWarn] = React.useState<any[]>([]);
  const [rec, setRec] = React.useState<{ objection: string; argument: string; outcome: string }>({ objection: "", argument: "", outcome: "" });
  const [saved, setSaved] = React.useState(false);
  React.useEffect(() => { if (data) setMail(data.mail); }, [data]);
  React.useEffect(() => { setRec((r) => ({ ...r, objection: r.objection || used[used.length - 1] || "" })); }, [used]);
  React.useEffect(() => { const t = setTimeout(() => { if (mail) api.post<any[]>("/sales/tone", { text: mail }).then(setWarn).catch(() => {}); }, 400); return () => clearTimeout(t); }, [mail]);
  const ai = useAiAction("/ai/followup-mail", { onDone: (r: any) => { setMail(r.body); toast.success("Herschreven; controleer de tekst"); } });
  if (!data) return <Loading />;
  const filled = mail.split("{naam}").join(naam || "{naam}").split("{adviseur}").join(adv || "{adviseur}");
  const copy = async () => { try { await navigator.clipboard.writeText(filled); toast.success("Gekopieerd"); } catch { toast.error("Kopiëren lukt niet in deze browser"); } };
  const save = async () => {
    try { await api.post("/sales/record", { provider_id: ctx.pid, ...rec }); setSaved(true); toast.success("Vastgelegd; zo leert het team wat werkt"); } catch (e: any) { toast.error(e.message); }
  };
  const label = (k: string) => menu.data?.fixed.find((o: any) => o.key === k)?.label || menu.data?.features.find((o: any) => o.key === k)?.label || k;
  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-[1fr_1.3fr]">
      <div className="space-y-4">
        <Card className="p-5">
          <div className="mb-2 text-[15px] font-extrabold">Vraag om de volgende stap</div>
          <ul className="space-y-2">{data.suggestions.map((s: string, i: number) => <li key={i} className="rounded-[12px] bg-surface px-3 py-2 text-[14px]">“{s}”</li>)}</ul>
        </Card>
        <Card className="p-5">
          <div className="mb-2 text-[15px] font-extrabold">Hoe liep het af?</div>
          <div className="space-y-3 text-[13px]">
            <div><div className="mb-1 font-semibold">Belangrijkste bezwaar</div>
              <div className="flex flex-wrap gap-1.5">{[...new Set([...used, "prijs", "loyaliteit", "nadenken"])].slice(0, 7).map((k) => <Pick key={k} on={rec.objection === k} onClick={() => setRec({ ...rec, objection: k })}>{label(k)}</Pick>)}</div></div>
            <div><div className="mb-1 font-semibold">Argument dat je gebruikte</div>
              <div className="flex flex-wrap gap-1.5">{[...data.points, "prijs", "geen"].map((k: string) => <Pick key={k} on={rec.argument === k} onClick={() => setRec({ ...rec, argument: k })}>{k === "prijs" ? "Prijs" : k === "geen" ? "Geen" : label(`kenmerk:${k}`)}</Pick>)}</div></div>
            <div><div className="mb-1 font-semibold">Afloop</div>
              <div className="flex flex-wrap gap-1.5">{[["behouden", "Kiest Vetera"], ["verloren", "Blijft / gaat elders"], ["onbekend", "Nog open"]].map(([k, l]) => <Pick key={k} on={rec.outcome === k} onClick={() => setRec({ ...rec, outcome: k })}>{l}</Pick>)}</div></div>
            <Button variant="primary" disabled={!rec.outcome || saved} onClick={save}>{saved ? "Vastgelegd" : "Vastleggen"}</Button>
            <p className="text-[11.5px] text-ink-muted">Zonder naam of andere persoonsgegevens.</p>
          </div>
        </Card>
      </div>
      <Card className="p-5">
        <div className="mb-2 flex items-center justify-between gap-2">
          <div className="text-[15px] font-extrabold">Vervolgmail</div>
          <div className="flex gap-2">
            {ai.allowed ? <Button size="sm" variant="ghost" icon={<Sparkles className="h-3.5 w-3.5" />} loading={ai.busy} onClick={() => ai.start({ provider_id: ctx.pid, vehicle: ctx.vehicle, keys: data.points, draft: mail })}>Vriendelijker (AI)</Button> : null}
            <Button size="sm" variant="primary" icon={<Copy className="h-3.5 w-3.5" />} onClick={copy}>Kopiëren</Button>
          </div>
        </div>
        <div className="mb-2 grid grid-cols-2 gap-2">
          <input value={naam} onChange={(e) => setNaam(e.target.value)} placeholder="Naam klant (blijft lokaal)" aria-label="Naam klant" className="h-9 rounded-[10px] border-0 bg-surface px-3 text-[13px] ring-1 ring-line" />
          <input value={adv} onChange={(e) => setAdv(e.target.value)} placeholder="Jouw naam" aria-label="Jouw naam" className="h-9 rounded-[10px] border-0 bg-surface px-3 text-[13px] ring-1 ring-line" />
        </div>
        <textarea value={mail} onChange={(e) => setMail(e.target.value)} rows={14} aria-label="Vervolgmail" className="w-full rounded-[12px] border-0 bg-surface p-3 text-[13.5px] leading-relaxed ring-1 ring-line focus:outline-none focus:ring-2 focus:ring-[#00866f]" />
        {warn.length > 0 ? (
          <div className="mt-2 space-y-1">{warn.map((w, i) => <div key={i} className="flex gap-1.5 text-[12.5px] font-semibold text-[#9a6300]"><AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />{w.match ? <>‘{w.match}’: </> : null}{w.why}</div>)}</div>
        ) : <div className="mt-2 flex items-center gap-1.5 text-[12.5px] font-semibold text-[#00775f]"><Check className="h-3.5 w-3.5" /> Toon gecontroleerd: feitelijk, zonder garanties of negatieve uitspraken</div>}
        <p className="mt-2 text-[11.5px] text-ink-muted">{data.note}</p>
      </Card>
      {ai.dialog}
    </div>
  );
}

function Pick({ on, onClick, children }: { on: boolean; onClick: () => void; children: React.ReactNode }) {
  return <button onClick={onClick} className={cn("rounded-full px-3 py-1 text-[12.5px] font-semibold ring-1", on ? "bg-ink text-white ring-ink" : "bg-white ring-line hover:bg-surface")}>{children}</button>;
}
