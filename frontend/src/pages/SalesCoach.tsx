import * as React from "react";
import { useSearchParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { toast } from "sonner";
import { MessageCircle, Search, ShieldCheck, Lightbulb, Scale, Flag, Copy, Sparkles, Check, AlertTriangle, Printer, ArrowRight, HelpCircle, Calculator, BookOpen, Smartphone, ChevronDown, Quote, FileText, Compass, Star, Target, ListChecks, Heart, RotateCcw, Hand, Pencil, SkipForward, CornerDownLeft, Info, X } from "lucide-react";
import { api } from "@/lib/api";
import { cn } from "@/lib/utils";
import { ProviderLogo, SourceRef } from "@/components/common";
import { useMyName } from "@/lib/role";
import { TalkCard } from "./Home";
import { VehicleIcon, VEHICLE_LABEL } from "@/components/VehicleIcon";
import { useAiAction } from "@/components/AiAction";
import { Button, Card, PageHeader, Segmented } from "@/components/ui/primitives";

type Answers = Record<string, string>;
const PHASES = [
  { key: "opening", label: "Opening", icon: MessageCircle },
  { key: "ontdekken", label: "Ontdekken", icon: Search },
  { key: "vergelijken", label: "Vergelijken", icon: Scale },
  { key: "bezwaren", label: "Bezwaren", icon: ShieldCheck },
  { key: "afsluiten", label: "Afsluiten", icon: Flag },
];
/** Vaste kleurbetekenis in de hele coach (legenda onder ‘?’). Geen andere kleuren gebruiken. */
const COL = { vetera: "#00775f", elders: "#c0332b", anders: "#2a78d6", neutraal: "#6f6c88", klant: "#7b5cf0" };
const LEGEND: [string, string, string][] = [
  [COL.vetera, "Groen", "Vetera is ruimer"], [COL.elders, "Rood", "Elders is ruimer (eerlijk benoemen)"],
  [COL.anders, "Blauw", "Anders geregeld"], [COL.neutraal, "Grijs", "Gelijk of nog onbekend (onbekend ≠ niet verzekerd)"],
  [COL.klant, "Paars", "Wat de klant zegt of belangrijk vindt"],
];
const VERDICT: Record<string, { label: string; color: string }> = {
  vetera: { label: "Vetera ruimer", color: COL.vetera }, concurrent: { label: "elders ruimer", color: COL.elders },
  gelijk: { label: "gelijk", color: COL.neutraal }, anders: { label: "anders geregeld", color: COL.anders }, onbekend: { label: "onbekend", color: COL.neutraal },
};
const tint = (c: string, p = 12) => ({ background: `color-mix(in srgb, ${c} ${p}%, var(--mix-base))`, color: `color-mix(in srgb, ${c}, var(--mix-ink) var(--lift))` });
const PARK = "Daar kom ik zeker op. Eerst wil ik weten wat bij u past; anders noem ik een bedrag dat straks niet klopt.";

/** Gesprekscoach: begint bij de situatie van de klant (waarom belt hij?), leidt het gesprek in vijf stappen en houdt
 *  de rode draad bij: wat de klant belangrijk vindt, wat nog open is en welke bezwaren je vóór bent.
 *  Zonder concurrent vergelijkt de coach met wat de meeste verzekeraars doen.
 *  `embedded`: als startscherm van de adviseur · `phone`: telefoonstand (smal venster, zonder menu). */
export default function SalesCoach({ embedded, phone }: { embedded?: boolean; phone?: boolean }) {
  const [params, setParams] = useSearchParams();
  const sit = params.get("s") || "";
  const pid = Number(params.get("c")) || null;
  const vehicle = params.get("v") || "auto";
  const phase = params.get("fase") || "opening";
  const style = params.get("st") || "";
  const profile = params.get("pf") || "";
  const topStr = params.get("top") || "";
  const top = topStr.split(",").filter(Boolean);
  const set = (patch: Record<string, string | null>) => {
    const p = new URLSearchParams(params);
    Object.entries(patch).forEach(([k, v]) => (v ? p.set(k, v) : p.delete(k)));
    setParams(p, { replace: true });
  };
  // Het lopende gesprek overleeft verversen: alleen in deze browsertab (sessionStorage), nooit naar de server, na 2 uur weg.
  const saved0 = React.useMemo(() => loadConv(sit), []); // eslint-disable-line
  const [answers, setAnswers] = React.useState<Answers>(saved0?.answers || {});
  const [objKey, setObjKey] = React.useState<string | null>(null);
  const [used, setUsed] = React.useState<string[]>(saved0?.used || []);
  const [asked, setAsked] = React.useState<string[]>(saved0?.asked || []);
  const [flags, setFlags] = React.useState<any[]>(saved0?.flags || []);
  const [said, setSaid] = React.useState<string[]>(saved0?.said || []);
  const [skipped, setSkipped] = React.useState<string[]>(saved0?.skipped || []);
  const [allQ, setAllQ] = React.useState(() => { try { return localStorage.getItem("vi-alle-vragen") === "1"; } catch { return false; } });
  const [edit, setEdit] = React.useState(false);
  const [help, setHelp] = React.useState(false);
  const [visited, setVisited] = React.useState<string[]>(saved0?.visited || []);
  React.useEffect(() => { if (sit) setVisited((v) => (v.includes(phase) ? v : [...v, phase])); }, [phase, sit]);
  const firstPid = React.useRef(true);
  React.useEffect(() => { if (firstPid.current) { firstPid.current = false; return; } setObjKey(null); setUsed([]); }, [pid]);
  React.useEffect(() => {
    if (!sit) return;
    try { sessionStorage.setItem(CONV_KEY, JSON.stringify({ s: sit, t: Date.now(), answers, asked, flags, said, skipped, used, visited })); } catch { /* geen opslag: niets aan de hand */ }
  }, [sit, answers, asked, flags, said, skipped, used, visited]);
  const toggleAll = (v: boolean) => { setAllQ(v); try { localStorage.setItem("vi-alle-vragen", v ? "1" : "0"); } catch { /* */ } };
  const markSaid = (k: string) => setSaid((s) => (s.includes(k) ? s : [...s, k]));
  const saysRef = React.useRef<HTMLInputElement>(null);

  const meta = useQuery({ queryKey: ["sales-meta"], queryFn: () => api.get("/sales/meta"), staleTime: Infinity });
  const provs = useQuery({ queryKey: ["providers", "competitors", "oldtimer", vehicle], queryFn: () => api.get<any[]>("/insights/competitors", { segment: "oldtimer", vehicle }), placeholderData: (p) => p });
  const personas = useQuery({ queryKey: ["personas-list"], queryFn: () => api.get<any[]>("/insights/personas/list"), staleTime: Infinity });
  const disc = useQuery({ queryKey: ["sales-discovery", pid, vehicle, sit, topStr], queryFn: () => api.get("/sales/discovery", { provider_id: pid || undefined, vehicle, situation: sit || undefined, priorities: topStr || undefined }), placeholderData: (p) => p, enabled: !!sit });
  const S = meta.data?.situations.find((x: any) => x.key === sit);
  const prof = meta.data?.profiles.find((x: any) => x.key === profile);

  // Wat de klant antwoordde, bepaalt klanttype, wat telt, wat wegvalt, en wat de coach voorstelt.
  const derived = React.useMemo(() => {
    const skip = new Set<string>(), rel = new Set<string>(), prevents = new Set<string>(), prios = new Set<string>();
    let persona = "", sStyle = "", sSit = "", sProfile = "";
    for (const qq of disc.data?.questions || []) {
      const o = qq.options.find((x: any) => x.value === answers[qq.key]);
      if (!o) continue;
      qq.features.forEach((f: string) => (o.relevant ? rel : skip).add(f));
      if (o.persona) persona = o.persona;
      if (o.style) sStyle = o.style;
      if (o.situation) sSit = o.situation;
      if (o.profile) sProfile = o.profile;
      if (o.prevents) prevents.add(o.prevents);
      if (o.priority) prios.add(o.priority);
    }
    flags.forEach((f) => f.prevent && prevents.add(f.prevent));
    return { skip: [...skip].join(","), relevant: [...rel].join(","), persona: params.get("k") || persona || prof?.persona || "",
      answers: Object.entries(answers).filter(([, v]) => v).map(([k, v]) => `${k}:${v}`).join(","),
      suggest: { style: sStyle && sStyle !== style ? sStyle : "", situation: sSit && sSit !== sit ? sSit : "", profile: sProfile && sProfile !== profile ? sProfile : "",
        priorities: [...prios].filter((p) => !top.includes(p)) }, prevents: [...prevents] };
  }, [answers, disc.data, params, flags, prof]); // eslint-disable-line
  const ctx = { pid: pid || 0, market: !pid, vehicle, persona: derived.persona, skip: derived.skip, relevant: derived.relevant, answers: derived.answers, situation: sit, style, top: topStr };
  const plan = useQuery({ queryKey: ["sales-plan", sit, style, profile, pid, vehicle, derived.persona, topStr], queryFn: () => api.get("/sales/plan", { situation: sit, style: style || undefined, profile: profile || undefined, provider_id: pid || undefined, vehicle, persona: derived.persona || undefined, priorities: topStr || undefined }), enabled: !!sit, placeholderData: (p) => p });
  const prov = provs.data?.find((p) => p.id === pid);
  const cname = prov?.name || "andere verzekeraars";
  const prioLabels = top.map((k) => meta.data?.priorities.find((p: any) => p.key === k)?.label.toLowerCase()).filter(Boolean) as string[];
  const summary = disc.data ? summaryText(disc.data.questions, answers, prioLabels) : "";
  const step = disc.data && meta.data ? nextStep({ data: disc.data, meta: meta.data, answers, top, asked, said, skipped, prevents: derived.prevents, trialClose: plan.data?.trial_close, summary }) : null;

  const clearConv = () => { setAnswers({}); setAsked([]); setFlags([]); setUsed([]); setSaid([]); setSkipped([]); setVisited([]); setObjKey(null); try { sessionStorage.removeItem(CONV_KEY); } catch { /* */ } };
  const openObjection = (k: string) => { setObjKey(k); setUsed((u) => (u.includes(k) ? u : [...u, k])); set({ fase: "bezwaren" }); };
  const start = (s: string, extra: Record<string, string | null> = {}) => { clearConv(); set({ s, fase: "opening", ...extra }); };
  const reset = () => { clearConv(); setParams(new URLSearchParams(vehicle !== "auto" ? { v: vehicle } : {}), { replace: true }); };
  const togglePrio = (k: string) => set({ top: (top.includes(k) ? top.filter((x) => x !== k) : [...top, k].slice(-3)).join(",") || null });
  const onSignals = (sg: any) => {
    if (!sg) return;
    if (sg.flags?.length) setFlags((f) => [...f, ...sg.flags.filter((x: any) => !f.some((y) => y.key === x.key))]);
    if (sg.style && sg.style !== style) { set({ st: sg.style }); toast(`Koopstijl herkend: ${sg.style_label}`, { description: "Zie Opening voor hoe je deze klant aanpakt." }); }
    if (sg.situation && sg.situation !== sit) toast(`Klinkt als: ${sg.situation_label}`, { action: { label: "Situatie wijzigen", onClick: () => set({ s: sg.situation }) } });
  };
  const goPhase = (d: number) => { const i = PHASES.findIndex((p) => p.key === phase); const n = PHASES[Math.max(0, Math.min(PHASES.length - 1, i + d))]; set({ fase: n.key }); };
  const focusDiscover = phase === "ontdekken" && !allQ;

  // Sneltoetsen: zonder situatie 1–9 = situatie kiezen · daarna 1–5 / ←→ fasen · B bezwaren · / ‘De klant zegt’ · S samenvatting · ? overzicht
  React.useEffect(() => {
    const on = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      if (e.metaKey || e.ctrlKey || e.altKey || t?.closest("input, textarea, select, [role=dialog], [contenteditable=true]")) return;
      if (!sit) {
        const s = meta.data?.situations[Number(e.key) - 1];
        if (/^[1-9]$/.test(e.key) && s) { e.preventDefault(); start(s.key); }
        return;
      }
      const k = e.key.toLowerCase();
      if (focusDiscover && (/^[1-9]$/.test(e.key) || k === "n" || e.key === "Enter")) return;   // die toetsen zijn voor de vraag zelf
      if (/^[1-5]$/.test(e.key)) { e.preventDefault(); set({ fase: PHASES[Number(e.key) - 1].key }); }
      else if (e.key === "ArrowRight") { e.preventDefault(); goPhase(1); }
      else if (e.key === "ArrowLeft") { e.preventDefault(); goPhase(-1); }
      else if (k === "b") { e.preventDefault(); set({ fase: "bezwaren" }); }
      else if (e.key === "/") { e.preventDefault(); saysRef.current?.focus(); }
      else if (k === "s") {
        e.preventDefault();
        if (!summary) { toast("Nog niets om samen te vatten"); return; }
        navigator.clipboard?.writeText(summary).then(() => toast.success("Samenvatting gekopieerd"), () => toast(summary));
      } else if (e.key === "?") { e.preventDefault(); setHelp((h) => !h); }
      else if (e.key === "Escape" && help) setHelp(false);
    };
    window.addEventListener("keydown", on);
    return () => window.removeEventListener("keydown", on);
  });

  const telUrl = () => { const p = new URLSearchParams(params); p.set("tel", "1"); return `/gesprek?${p.toString()}`; };
  const spiekUrl = () => `/spiek/${pid || 0}?${new URLSearchParams(Object.entries({ v: vehicle, k: derived.persona, s: sit, st: style, pf: profile, top: topStr }).filter(([, v]) => v) as [string, string][]).toString()}`;
  const actions = (
    <>
      {!phone && <Button variant="secondary" icon={<Smartphone className="h-4 w-4" />} onClick={() => window.open(telUrl(), "vetera-tel", "width=480,height=900")}>Telefoonstand</Button>}
      {sit && <Button variant="secondary" icon={<Printer className="h-4 w-4" />} onClick={() => window.open(spiekUrl(), "_blank")}>Gespreksplan</Button>}
      {sit && <Button variant="ghost" icon={<RotateCcw className="h-4 w-4" />} onClick={reset}>Nieuw gesprek</Button>}
      {sit && <Button variant="ghost" icon={<HelpCircle className="h-4 w-4" />} onClick={() => setHelp(!help)} aria-expanded={help} aria-label="Uitleg" title="Uitleg: kleuren, sneltoetsen en vangrails (?)" />}
    </>
  );
  const vehicleSeg = <Segmented value={vehicle} onChange={(v) => set({ v: v === "auto" ? null : v })} options={["auto", "motor", "bromfiets"].map((v) => ({ value: v, label: <><VehicleIcon kind={v} className="h-4 w-4" />{phone ? null : VEHICLE_LABEL[v]}</> }))} />;

  if (!sit) {
    return (
      <div className={cn("mx-auto", phone ? "max-w-[520px] text-[15px]" : "max-w-[1100px]")}>
        {phone ? <div className="mb-3 text-[18px] font-extrabold">Waarvoor belt de klant?</div> : (
          <PageHeader module={embedded ? "overzicht" : "gesprek"} eyebrow={embedded ? "Gesprek" : undefined} title="Waarvoor belt de klant?"
            subtitle="Kies de situatie. De coach leidt het gesprek: eerst afspreken hoe het gaat, dan vragen, dan pas vertellen." actions={actions} />
        )}
        <Card className="mb-4 p-4">
          <div className="mb-3 flex flex-wrap items-center gap-3">
            {vehicleSeg}
            {!phone && <span className="text-[12px] text-ink-faint">Toets <kbd className="rounded bg-surface px-1">1</kbd>–<kbd className="rounded bg-surface px-1">9</kbd> kiest een situatie</span>}
          </div>
          {!meta.data ? <Skel /> : (
            <div className={cn("grid gap-2", phone ? "grid-cols-1" : "grid-cols-1 sm:grid-cols-2 lg:grid-cols-3")}>
              {meta.data.situations.map((s: any, i: number) => (
                <button key={s.key} onClick={() => start(s.key)} title={s.goal}
                  className="flex items-start gap-3 rounded-[14px] bg-white px-3 py-3 text-left shadow-soft ring-1 ring-line transition-all hover:-translate-y-[1px] hover:shadow-lift">
                  <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-surface text-[12px] font-bold text-ink-muted">{i + 1}</span>
                  <span className="min-w-0">
                    <span className="block text-[15px] font-bold">{s.label}</span>
                    <span className="block text-[12px] leading-snug text-ink-muted">{s.hint}</span>
                  </span>
                </button>
              ))}
            </div>
          )}
          <StartSays onPick={(sg) => start(sg.situation, { st: sg.style || null })} />
        </Card>
        <p className="flex items-center gap-1.5 text-[12px] text-ink-muted"><ShieldCheck className="h-3.5 w-3.5 shrink-0" /> Klant- en offertegegevens leg je nergens in deze tool vast. Wat de klant zegt, gebruik je alleen tijdens het gesprek.</p>
      </div>
    );
  }

  const coachNotice = S?.sales === false
    ? <Banner color={COL.neutraal} icon={<Hand className="h-4 w-4" />}>Geen verkoopgesprek: luister, vat samen, los op of zet door. Niet gaan verkopen.</Banner>
    : S?.sensitive ? <Banner color={COL.klant} icon={<Heart className="h-4 w-4" />}>Gevoelig gesprek: geen verkoopdruk, geen ‘vandaag’, geen korting. De klant bepaalt het tempo.</Banner> : null;
  const label = (xs: any[] | undefined, k: string) => xs?.find((x: any) => x.key === k)?.label;
  const title = `${S?.short || "Gesprek"}${prov ? ` · klant zit bij ${prov.name}` : S && S.competitor !== "geen" ? " · huidige verzekeraar onbekend" : ""}`;

  return (
    <div className={cn("mx-auto", phone ? "max-w-[520px] text-[15px]" : "max-w-[1240px]")}>
      {phone ? (
        <div className="mb-3 flex items-center justify-between">
          <h1 className="text-[18px] font-extrabold">{S?.short || "Gesprek"}</h1>
          <span className="flex items-center gap-3">
            <button onClick={() => setHelp(!help)} aria-label="Uitleg" className="text-ink-muted"><HelpCircle className="h-5 w-5" /></button>
            <button onClick={reset} className="text-[13.5px] font-semibold text-accent">Nieuw gesprek</button>
          </span>
        </div>
      ) : (
        <div className="mb-3 flex flex-wrap items-center gap-x-4 gap-y-2">
          <div className="min-w-0 flex-1">
            <h1 className="text-[22px] font-extrabold leading-tight tracking-tight">{title}</h1>
            {S?.goal && <p className="text-[13.5px] text-ink-muted">{S.goal}</p>}
          </div>
          <div className="ml-auto flex shrink-0 flex-wrap gap-1">{actions}</div>
        </div>
      )}

      {help && <HelpPanel phone={phone} onClose={() => setHelp(false)} />}

      {/* Klantregel: wat je weet in één regel; ‘Wijzig’ toont alle keuzes */}
      <Card className="mb-3 p-3">
        <div className="flex flex-wrap items-center gap-1.5">
          <Tag>{S?.label}</Tag>
          <Tag>{prov ? <><ProviderLogo name={prov.name} logoUrl={prov.logo} size={18} id={prov.id} />{prov.name}</> : S?.competitor === "geen" ? "vergelijk met de markt" : "verzekeraar onbekend"}</Tag>
          <Tag><VehicleIcon kind={vehicle} className="h-3.5 w-3.5" />{VEHICLE_LABEL[vehicle]}</Tag>
          {style && <Tag>{label(meta.data?.styles, style)}</Tag>}
          {profile && <Tag>{prof?.label}</Tag>}
          {derived.persona && <Tag>{label(personas.data, derived.persona) || derived.persona}</Tag>}
          {top.length > 0 && <Tag color={COL.klant}><Star className="h-3 w-3" />{prioLabels.join(" · ")}</Tag>}
          {derived.suggest.style && <Suggest color={COL.klant} onClick={() => set({ st: derived.suggest.style })}>Koopstijl {label(meta.data?.styles, derived.suggest.style)}?</Suggest>}
          {derived.suggest.profile && <Suggest color={COL.klant} onClick={() => set({ pf: derived.suggest.profile })}>{label(meta.data?.profiles, derived.suggest.profile)}?</Suggest>}
          {derived.suggest.situation && <Suggest color={COL.klant} onClick={() => set({ s: derived.suggest.situation })}>Situatie: {label(meta.data?.situations, derived.suggest.situation)}?</Suggest>}
          <button onClick={() => setEdit(!edit)} aria-expanded={edit} className="ml-auto flex items-center gap-1 rounded-full px-2.5 py-1 text-[12px] font-bold text-accent hover:bg-surface">
            <Pencil className="h-3.5 w-3.5" />{edit ? "Klaar" : "Wijzig"}
          </button>
        </div>
        {edit && (
          <div className="mt-3 border-t border-line pt-3">
            <div className="flex flex-wrap items-center gap-3">
              <select aria-label="Situatie" value={sit} onChange={(e) => set({ s: e.target.value })} className="h-10 rounded-[12px] border-0 bg-surface px-3 text-[13.5px] font-semibold ring-1 ring-line">
                {(meta.data?.situations || []).map((s: any) => <option key={s.key} value={s.key}>{s.label}</option>)}
              </select>
              <select aria-label="Huidige verzekeraar" value={pid || ""} onChange={(e) => set({ c: e.target.value || null })}
                className="h-10 min-w-[200px] rounded-[12px] border-0 bg-surface px-3 text-[13.5px] font-semibold ring-1 ring-line">
                <option value="">{S?.competitor === "geen" ? "Geen verzekeraar: vergelijk met de markt" : "Huidige verzekeraar: onbekend / geen"}</option>
                {(provs.data || []).map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
              </select>
              {vehicleSeg}
            </div>
            <ChipRow label="Koopstijl" items={meta.data?.styles || []} value={style} onPick={(k) => set({ st: style === k ? null : k })} color={COL.klant} suggest={derived.suggest.style} />
            <ChipRow label="Klant" items={meta.data?.profiles || []} value={profile} color={COL.klant} suggest={derived.suggest.profile}
              onPick={(k) => { const p = meta.data.profiles.find((x: any) => x.key === k); set({ pf: profile === k ? null : k, ...(p?.vehicle && profile !== k ? { v: p.vehicle } : {}) }); }} />
            <ChipRow label="Klanttype" items={(personas.data || []).map((p: any) => ({ ...p, signal: p.hint }))} value={derived.persona} color={COL.klant}
              onPick={(k) => set({ k: params.get("k") === k ? null : k })} note={derived.persona && !params.get("k") ? "uit antwoorden" : undefined} />
          </div>
        )}
        <SaysBar pid={pid} inputRef={saysRef} onMatch={(r) => { onSignals(r.signals); if (r.provider_id && r.provider_id !== pid) set({ c: String(r.provider_id) }); if (r.keys[0]) openObjection(r.keys[0]); }} />
      </Card>
      {coachNotice}

      <nav className="mb-1 grid grid-cols-5 gap-1 rounded-[16px] bg-surface p-1" aria-label="Fasen van het gesprek">
        {PHASES.map((p, i) => {
          const cur = phase === p.key, done = !cur && visited.includes(p.key);
          return (
            <button key={p.key} onClick={() => set({ fase: p.key })} aria-current={cur ? "step" : undefined} title={`${p.label} (toets ${i + 1})`}
              className={cn("flex items-center justify-center gap-2 rounded-[12px] px-2 py-2.5 text-[13.5px] font-bold transition-colors", cur ? "bg-white text-ink shadow-soft" : "text-ink-muted hover:text-ink")}>
              <span className={cn("flex h-5 w-5 items-center justify-center rounded-full text-[12px]", cur ? "bg-[#00866f] text-white" : done ? "bg-[#00866f]/15 text-[#00866f]" : "bg-white text-ink-faint")}>{done ? <Check className="h-3 w-3" /> : i + 1}</span>
              <span className={phone ? "hidden" : "hidden sm:inline"}>{p.label}</span>
            </button>
          );
        })}
      </nav>
      <div className="mx-2 mb-4 h-1 overflow-hidden rounded-full bg-surface" aria-hidden><div className="h-full rounded-full bg-[#00866f] transition-all duration-300" style={{ width: `${(100 * PHASES.findIndex((p) => p.key === phase)) / (PHASES.length - 1)}%` }} /></div>

      <SayNow phase={phase} plan={plan.data} ctx={ctx} cname={cname} goto={(f) => set({ fase: f })} />

      <div className={cn("grid grid-cols-1 gap-4", !phone && "xl:grid-cols-[1fr_300px]")}>
        <div className="order-2 min-w-0 xl:order-1">
          {phase === "opening" && <Opening ctx={ctx} plan={plan.data} cname={cname} />}
          {phase === "ontdekken" && disc.data && meta.data && <Discover data={disc.data} meta={meta.data} answers={answers} setAnswers={setAnswers} onObjection={openObjection} phone={phone}
            top={top} togglePrio={togglePrio} suggestPrio={derived.suggest.priorities} prevents={derived.prevents} asked={asked} setAsked={setAsked} trialClose={plan.data?.trial_close}
            next={() => set({ fase: "vergelijken" })} all={allQ} setAll={toggleAll} step={step} summary={summary} markSaid={markSaid}
            skip={(k) => setSkipped((s) => [...s, k])} resetSkipped={() => setSkipped([])} />}
          {phase === "vergelijken" && <Compare ctx={ctx} cname={cname} onObjection={openObjection} phone={phone} />}
          {phase === "bezwaren" && <Objections ctx={ctx} selected={objKey} onSelect={openObjection} />}
          {phase === "afsluiten" && <Close ctx={ctx} used={used} sensitive={!!S?.sensitive} />}
        </div>
        <div className="order-1 xl:order-2">
          <RodeDraad meta={meta.data} plan={plan.data} disc={disc.data} answers={answers} top={top} prevents={derived.prevents} asked={asked} setAsked={setAsked}
            flags={flags} phase={phase} compact={phone} goto={(f) => set({ fase: f })} />
        </div>
      </div>
    </div>
  );
}

const CONV_KEY = "vi-gesprek";
function loadConv(s: string) {
  if (!s) return null;
  try {
    const x = JSON.parse(sessionStorage.getItem(CONV_KEY) || "null");
    return x && x.s === s && Date.now() - x.t < 2 * 3600_000 ? x : null;
  } catch { return null; }
}
const SHORTCUTS: [string, string][] = [["1–5 of ← →", "stap kiezen"], ["B", "bezwaren"], ["/", "‘De klant zegt’"], ["S", "samenvatting kopiëren"], ["?", "deze uitleg"],
  ["1–9", "antwoord kiezen (één vraag tegelijk)"], ["Enter", "verder"], ["N", "overslaan"]];
const GUARDS = ["Alleen beweringen met bron", "Onbekend = uitzoeken, nooit ‘niet verzekerd’", "Eerlijk zijn waar een ander ruimer is", "Acceptatie nooit beloven",
  "Geen klant- of offertegegevens vastleggen", "De polisvoorwaarden zijn leidend"];

/** Uitleg: kleurbetekenis, sneltoetsen en vangrails (vroeger onderaan het scherm). */
function HelpPanel({ phone, onClose }: { phone?: boolean; onClose: () => void }) {
  const head = "mb-2 text-[12px] font-bold uppercase tracking-wide text-ink-faint";
  return (
    <Card className="vi-in relative mb-3 p-4">
      <button onClick={onClose} aria-label="Uitleg sluiten" className="absolute right-3 top-3 rounded-full p-1 text-ink-muted hover:bg-surface"><X className="h-4 w-4" /></button>
      <div className={cn("grid gap-5", !phone && "md:grid-cols-3")}>
        <div><div className={head}>Kleuren</div>
          <ul className="space-y-1.5 text-[13.5px]">{LEGEND.map(([c, n, t]) => <li key={n} className="flex items-center gap-2"><span className="h-3 w-3 shrink-0 rounded-full" style={{ background: c }} /><b>{n}</b><span className="text-ink-muted">{t}</span></li>)}</ul></div>
        {!phone && <div><div className={head}>Sneltoetsen</div>
          <ul className="space-y-1 text-[13.5px]">{SHORTCUTS.map(([k, t]) => <li key={k} className="flex gap-2"><kbd className="min-w-[64px] rounded bg-surface px-1.5 text-center text-[12px] font-bold">{k}</kbd><span className="text-ink-muted">{t}</span></li>)}</ul></div>}
        <div><div className={head}>Vangrails</div>
          <ul className="space-y-1 text-[13.5px]">{GUARDS.map((g) => <li key={g} className="flex gap-2"><ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#00866f]" />{g}</li>)}</ul></div>
      </div>
    </Card>
  );
}

function Empty({ children }: { children: React.ReactNode }) {
  return <div className="flex items-start gap-2 rounded-[12px] bg-surface px-3 py-3 text-[13.5px] text-ink-muted"><Info className="mt-0.5 h-4 w-4 shrink-0 text-ink-faint" /><span>{children}</span></div>;
}
function Skel({ rows = 3 }: { rows?: number }) {
  return <div className="space-y-2.5 py-3" aria-busy="true" aria-label="Laden">{Array.from({ length: rows }).map((_, i) => <div key={i} className="h-4 animate-pulse rounded-full bg-surface" style={{ width: `${92 - i * 17}%` }} />)}</div>;
}

/** Eén bronicoon per regel; klik toont de bronnen van beide kanten. */
function Sources({ items }: { items: { label: string; version_id?: number | null; page?: number | null; quote?: string | null }[] }) {
  const [open, setOpen] = React.useState(false);
  const xs = items.filter((x) => x.version_id);
  if (!xs.length) return null;
  return (
    <span className="relative inline-flex">
      <button onClick={() => setOpen(!open)} aria-label="Bronnen" title="Bronnen" aria-expanded={open} className="rounded-md p-1 text-accent hover:bg-surface"><FileText className="h-3.5 w-3.5" /></button>
      {open && (
        <span className="absolute right-0 top-7 z-30 flex min-w-[170px] flex-col gap-0.5 rounded-[10px] bg-white p-1.5 shadow-lift ring-1 ring-line">
          {xs.map((x, i) => <SourceRef key={i} versionId={x.version_id} page={x.page} quote={x.quote} label={`${x.label}${x.page ? ` · p. ${x.page}` : ""}`} />)}
        </span>
      )}
    </span>
  );
}

function Tag({ color, children }: { color?: string; children: React.ReactNode }) {
  return <span className={cn("flex items-center gap-1 rounded-full px-2.5 py-1 text-[12px] font-semibold", !color && "bg-surface")} style={color ? tint(color, 13) : undefined}>{children}</span>;
}
function Suggest({ color, onClick, children }: { color: string; onClick: () => void; children: React.ReactNode }) {
  return <button onClick={onClick} title="Komt uit een antwoord van de klant: klik om over te nemen" className="rounded-full bg-white px-2.5 py-1 text-[12px] font-semibold ring-1 ring-line hover:bg-surface" style={{ boxShadow: `0 0 0 2px ${color}` }}>{children}</button>;
}

/** Eén zin om nu te zeggen: de opening, het volgende sterke punt, de afsluitvraag. */
function SayNow({ phase, plan, ctx, cname, goto }: { phase: string; plan: any; ctx: any; cname: string; goto: (f: string) => void }) {
  const [i, setI] = React.useState(0);
  React.useEffect(() => setI(0), [phase, ctx.pid, ctx.top]);
  const cmp = useCompare(ctx, phase === "vergelijken");
  const close = useClosing(ctx, phase === "afsluiten");
  let lines: React.ReactNode[] = [], nextLabel = "", nextPhase = "";
  const nodot = (t: string) => String(t || "").replace(/[.\s]+$/, "");
  if (phase === "opening" && plan) { lines = [plan.opening]; nextLabel = "Gezegd: naar de vragen"; nextPhase = "ontdekken"; }
  else if (phase === "vergelijken" && cmp.data) {
    const { pro, con } = rankPoints(ctx, cmp.data);
    const name = ctx.market ? "de meeste verzekeraars" : cname;
    lines = pro.slice(0, 3).map((x: any) => <>{x.impact ? `${x.impact} ` : ""}Bij Vetera: <b className="font-extrabold">{nodot(x.vetera)}</b>; bij {name}: {nodot(x.other)}.</>);
    if (con[0]) lines.push(<>Eerlijk is eerlijk: bij {name} is <b className="font-extrabold">{con[0].feature.toLowerCase()}</b> ruimer ({nodot(con[0].other)}; bij Vetera {nodot(con[0].vetera)}).</>);
    nextLabel = "Naar afsluiten"; nextPhase = "afsluiten";
  } else if (phase === "afsluiten" && close.data) lines = close.data.suggestions;
  if (!lines.length) return null;
  const k = Math.min(i, lines.length - 1);
  const last = k >= lines.length - 1;
  return (
    <div className="sticky top-2 z-20 mb-4 flex flex-wrap items-center gap-3 rounded-[16px] px-4 py-3 shadow-lift ring-1 ring-[#00866f]/30" style={{ background: "color-mix(in srgb, #00866f 9%, var(--mix-base))" }} role="status" aria-label="Zeg nu">
      <span className="shrink-0 rounded-full bg-[#00866f] px-2.5 py-0.5 text-[12px] font-extrabold uppercase tracking-wide text-white">Zeg nu</span>
      <p key={`${phase}-${k}`} className="vi-in min-w-0 flex-1 text-[15px] font-medium leading-snug">“{lines[k]}”</p>
      {lines.length > 1 && <span className="tabular text-[12px] text-ink-muted">{k + 1}/{lines.length}</span>}
      {!last ? <Button size="sm" variant="secondary" onClick={() => setI(k + 1)}>{phase === "afsluiten" ? "Andere zin" : "Volgende punt"} <ArrowRight className="h-3.5 w-3.5" /></Button>
        : nextPhase ? <Button size="sm" variant="primary" onClick={() => goto(nextPhase)}>{nextLabel} <ArrowRight className="h-3.5 w-3.5" /></Button>
          : lines.length > 1 ? <Button size="sm" variant="ghost" onClick={() => setI(0)}>Opnieuw</Button> : null}
    </div>
  );
}

const useCompare = (ctx: any, enabled = true) => useQuery({ queryKey: ["sales-compare", ctx.pid, ctx.vehicle, ctx.persona], queryFn: () => api.get(`/sales/compare/${ctx.pid}`, { vehicle: ctx.vehicle, persona: ctx.persona || undefined }), enabled });
const useClosing = (ctx: any, enabled = true) => useQuery({ queryKey: ["sales-close", ctx.pid, ctx.vehicle, ctx.persona, ctx.skip, ctx.relevant, ctx.top, ctx.situation], queryFn: () => api.get(`/sales/closing/${ctx.pid}`, { vehicle: ctx.vehicle, persona: ctx.persona || undefined, skip: ctx.skip || undefined, relevant: ctx.relevant || undefined, priorities: ctx.top || undefined, situation: ctx.situation || undefined }), enabled, retry: false });

/** Sorteert de verschillen: top 3 van de klant eerst, dan wat de klant belangrijk vindt; wat niet telt valt weg. */
function rankPoints(ctx: any, data: any) {
  const skip = new Set<string>((ctx.skip || "").split(",").filter(Boolean));
  const rel = new Set<string>((ctx.relevant || "").split(",").filter(Boolean));
  const prio = new Set<string>();
  for (const k of (ctx.top || "").split(",").filter(Boolean)) (PRIO_FEATURES[k] || []).forEach((f) => prio.add(f));
  const score = (x: any) => (prio.has(x.key) ? 2 : 0) + (rel.has(x.key) ? 1 : 0);
  const sortRel = (xs: any[]) => xs.filter((x) => !skip.has(x.key) && x.weight > 0).sort((a, b) => score(b) - score(a));
  return { pro: sortRel(data.vetera_better), con: sortRel(data.competitor_better), rel, skip, prio };
}

type Step = { kind: "q"; q: any } | { kind: "prio" } | { kind: "prevent"; p: any } | { kind: "summary" } | { kind: "trial" } | { kind: "done" };
/** De volgende stap in ‘één vraag tegelijk’: kernvragen, op tijd de top 3, bezwaren vóór zijn, samenvatten, proefafsluiting, rest. */
function nextStep({ data, meta, answers, top, asked, said, skipped, prevents, trialClose, summary }: { data: any; meta: any; answers: Answers; top: string[]; asked: string[]; said: string[]; skipped: string[]; prevents: string[]; trialClose?: string | null; summary: string }): Step {
  const open = (q: any) => !answers[q.key] && !skipped.includes(q.key);
  const nAns = data.questions.filter((q: any) => answers[q.key]).length;
  if (nAns >= 2 && !top.length && !said.includes("prio")) return { kind: "prio" };
  const prev = mergePrevent(data.prevent, prevents, meta.prevent).filter((p) => p.phase === "ontdekken");
  const done = prev.filter((p) => asked.includes(p.key) || skipped.includes(`prevent:${p.key}`)).length;
  const pending = prev.find((p) => !asked.includes(p.key) && !skipped.includes(`prevent:${p.key}`));
  if (pending && nAns >= 3 + 2 * done) return { kind: "prevent", p: pending };
  const core = data.questions.filter((q: any) => data.core.includes(q.key));
  const c = core.find(open);
  if (c) return { kind: "q", q: c };
  if (summary && !said.includes("summary")) return { kind: "summary" };
  if (trialClose && !said.includes("trial")) return { kind: "trial" };
  const rest = data.questions.filter((q: any) => !data.core.includes(q.key) && open(q));
  const touched = new Set(data.questions.filter((q: any) => answers[q.key]).map((q: any) => q.layer));
  rest.sort((a: any, b: any) => Number(touched.has(a.layer)) - Number(touched.has(b.layer)));
  if (rest[0]) return { kind: "q", q: rest[0] };
  return { kind: "done" };
}

function Banner({ color, icon, children }: { color: string; icon: React.ReactNode; children: React.ReactNode }) {
  return <div className="mb-4 flex items-center gap-2 rounded-[14px] px-4 py-3 text-[13.5px] font-bold" style={tint(color, 12)}>{icon}{children}</div>;
}

function ChipRow({ label, items, value, onPick, color, suggest, note }: { label: string; items: any[]; value: string; onPick: (k: string) => void; color: string; suggest?: string; note?: string }) {
  if (!items.length) return null;
  return (
    <div className="mt-3 flex flex-wrap items-center gap-1.5">
      <span className="w-[74px] shrink-0 text-[12px] font-bold uppercase tracking-wide text-ink-faint">{label}</span>
      {items.map((p) => (
        <button key={p.key} title={p.signal || p.hint} onClick={() => onPick(p.key)}
          className={cn("rounded-full px-3 py-1 text-[12px] font-semibold ring-1", value === p.key ? "text-white" : suggest === p.key ? "bg-white text-ink ring-2" : "bg-white text-ink-muted ring-line hover:text-ink")}
          style={value === p.key ? { background: color, boxShadow: `0 0 0 1px ${color}` } : suggest === p.key ? { boxShadow: `0 0 0 2px ${color}` } : undefined}>
          {p.label}{value === p.key && note ? ` · ${note}` : ""}{suggest === p.key ? " · past bij antwoord?" : ""}
        </button>
      ))}
    </div>
  );
}

function StartSays({ onPick }: { onPick: (sg: any) => void }) {
  const [q, setQ] = React.useState("");
  const go = async () => {
    if (q.trim().length < 3) return;
    try {
      const r = await api.get("/sales/signals", { q });
      if (!r.situation) { toast("Geen situatie herkend. Kies er hierboven een."); return; }
      toast(`Situatie: ${r.situation_label}${r.style_label ? ` · koopstijl: ${r.style_label}` : ""}`);
      onPick(r);
    } catch (e: any) { toast.error(e.message); }
  };
  return (
    <div className="mt-3 flex gap-2">
      <div className="relative flex-1">
        <MessageCircle className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#7b5cf0]" />
        <input value={q} onChange={(e) => setQ(e.target.value)} onKeyDown={(e) => e.key === "Enter" && go()} aria-label="De klant begint met"
          placeholder="Of typ hoe de klant begint… bijv. ‘ik heb net een Kever gekocht’"
          className="h-11 w-full rounded-[12px] border-0 bg-[color-mix(in_srgb,#7b5cf0_7%,var(--mix-base))] pl-9 pr-3 text-[13.5px] ring-1 ring-[#d9d0fb] focus:outline-none focus:ring-2 focus:ring-[#7b5cf0]" />
      </div>
      <Button variant="primary" onClick={go}>Herken</Button>
    </div>
  );
}

function SaysBar({ pid, onMatch, inputRef }: { pid: number | null; onMatch: (r: any) => void; inputRef?: React.RefObject<HTMLInputElement> }) {
  const [q, setQ] = React.useState("");
  const go = async () => {
    if (q.trim().length < 3) return;
    try {
      const r = await api.get("/sales/match", { q, provider_id: pid || undefined });
      const sg = r.signals || {};
      if (!r.keys.length && !sg.situation && !sg.style && !sg.flags?.length && r.provider_id === pid) { toast("Niets herkend. Kies een bezwaar bij Bezwaren."); return; }
      onMatch(r); setQ("");
    } catch (e: any) { toast.error(e.message); }
  };
  return (
    <div className="mt-3 flex gap-2">
      <div className="relative flex-1">
        <MessageCircle className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#7b5cf0]" />
        <input ref={inputRef} value={q} onChange={(e) => setQ(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") go(); if (e.key === "Escape") (e.target as HTMLInputElement).blur(); }} aria-label="De klant zegt"
          placeholder="De klant zegt… bijv. ‘te duur’, ‘moet het met mijn vrouw overleggen’, ‘bij ASR is diefstal beter’"
          className="h-11 w-full rounded-[12px] border-0 bg-[color-mix(in_srgb,#7b5cf0_7%,var(--mix-base))] pl-9 pr-3 text-[13.5px] ring-1 ring-[#d9d0fb] focus:outline-none focus:ring-2 focus:ring-[#7b5cf0]" />
      </div>
      <Button variant="primary" onClick={go}>Antwoord</Button>
    </div>
  );
}

// ---------------------------------------------------------------- rode draad (zijpaneel)
function RodeDraad({ meta, plan, disc, answers, top, prevents, asked, setAsked, flags, phase, compact, goto }: { meta: any; plan: any; disc: any; answers: Answers; top: string[]; prevents: string[]; asked: string[]; setAsked: (a: string[]) => void; flags: any[]; phase: string; compact?: boolean; goto: (f: string) => void }) {
  const [more, setMore] = React.useState(false);
  const [open, setOpen] = React.useState(!compact);
  if (!meta || !plan) return null;
  const layers = Object.entries(meta.layers as Record<string, string>).map(([k, label]) => {
    const qs = (disc?.questions || []).filter((q: any) => q.layer === k);
    return { k, label, total: qs.length, done: qs.filter((q: any) => answers[q.key]).length, next: qs.find((q: any) => !answers[q.key]) };
  }).filter((l) => l.total);
  const known = layers.filter((l) => l.done).length;
  const prev = mergePrevent(plan.prevent, prevents, meta.prevent);
  const firstPrev = prev.find((p) => !asked.includes(p.key));
  const prios = top.map((k) => meta.priorities.find((p: any) => p.key === k)).filter(Boolean);
  const head = "mb-1 flex items-center gap-1.5 text-[12px] font-bold uppercase tracking-wide text-ink-faint";
  return (
    <Card className={cn("p-4", !compact && "xl:sticky xl:top-4")}>
      <button onClick={() => setOpen(!open)} className="flex w-full items-center justify-between text-left" aria-expanded={open}>
        <span className="flex items-center gap-2 text-[13.5px] font-extrabold"><Compass className="h-4 w-4 text-[#7b5cf0]" /> Rode draad</span>
        <span className="text-[12px] font-semibold text-ink-muted">{known}/{layers.length} lagen · top {prios.length}/3<ChevronDown className={cn("ml-1 inline h-3.5 w-3.5 transition-transform", open && "rotate-180")} /></span>
      </button>
      {open && (
        <div className="mt-3 space-y-3 text-[13.5px]">
          <div>
            <div className={head}><Star className="h-3.5 w-3.5" /> Top 3 van de klant</div>
            {prios.length ? <ol className="space-y-0.5">{prios.map((p: any, i: number) => <li key={p.key} className="flex gap-2 font-semibold"><span className="text-[#7b5cf0]">{i + 1}.</span>{p.label}</li>)}</ol>
              : <button onClick={() => goto("ontdekken")} className="text-left text-ink-muted hover:text-ink">Nog niet gevraagd</button>}
          </div>
          {firstPrev && !more && (
            <div className="flex gap-2">
              <input type="checkbox" aria-label={`Gevraagd: ${firstPrev.label}`} className="mt-0.5" checked={false} onChange={() => setAsked([...asked, firstPrev.key])} />
              <span><b>Bezwaar vóór zijn: {firstPrev.label}</b><br /><span className="text-ink-muted">“{firstPrev.q}”</span></span>
            </div>
          )}
          {flags.length > 0 && <div className="space-y-1">{flags.map((f) => <div key={f.key} className="flex gap-1.5 rounded-[10px] p-2 text-[12px]" style={tint("#7b5cf0", 9)}><Lightbulb className="mt-0.5 h-3.5 w-3.5 shrink-0" />{f.text}</div>)}</div>}
          {more && (
            <>
              <div>
                <div className={head}><ListChecks className="h-3.5 w-3.5" /> Situatieprofiel</div>
                <ul className="space-y-1.5">
                  {layers.map((l) => (
                    <li key={l.k}>
                      <div className="flex items-center justify-between gap-2"><span className={cn("font-semibold", !l.done && "text-ink-muted")}>{l.label}</span><span className="tabular text-[12px] text-ink-faint">{l.done}/{l.total}</span></div>
                      <div className="mt-0.5 h-1.5 overflow-hidden rounded-full bg-surface"><div className="h-full rounded-full bg-[#00866f]" style={{ width: `${(100 * l.done) / l.total}%` }} /></div>
                      {!l.done && l.next && <div className="mt-0.5 text-[12px] text-ink-muted">Nog vragen: “{l.next.q}”</div>}
                    </li>
                  ))}
                </ul>
              </div>
              {prev.length > 0 && (
                <div>
                  <div className={head}><ShieldCheck className="h-3.5 w-3.5" /> Bezwaren vóór zijn</div>
                  <ul className="space-y-1.5">
                    {prev.map((p) => (
                      <li key={p.key} className="flex gap-2">
                        <input type="checkbox" aria-label={`Gevraagd: ${p.label}`} className="mt-0.5" checked={asked.includes(p.key)} onChange={(e) => setAsked(e.target.checked ? [...asked, p.key] : asked.filter((x) => x !== p.key))} />
                        <span className={cn(asked.includes(p.key) && "text-ink-faint line-through")}><b>{p.label}</b>{p.heard ? <span className="text-ink-faint"> · {p.heard}× gehoord</span> : null}<br /><span className="text-ink-muted">“{p.q}”</span></span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
              {plan.early_honest?.length > 0 && phase !== "afsluiten" && (
                <div className="rounded-[10px] p-2.5 text-[12px]" style={tint("#c0332b", 8)}><b>Noem zelf, vroeg:</b> {plan.early_honest.map((x: any) => x.feature.toLowerCase()).join(", ")}. Zo komt het later niet als verrassing.</div>
              )}
              {plan.trial_close && (phase === "ontdekken" || phase === "vergelijken") && <div className="rounded-[10px] bg-surface p-2.5 text-[12px]"><b>Proefafsluiting:</b> “{plan.trial_close}”</div>}
            </>
          )}
          <button onClick={() => setMore(!more)} className="text-[12px] font-semibold text-accent hover:underline" aria-expanded={more}>{more ? "Minder" : "Meer: profiel, alle bezwaren, eerlijke punten"}</button>
        </div>
      )}
    </Card>
  );
}

function mergePrevent(base: any[] = [], extra: string[], all: Record<string, any>) {
  const out = [...base];
  for (const k of extra) if (!out.some((x) => x.key === k) && all?.[k]) out.unshift({ key: k, ...all[k], heard: 0 });
  return out.slice(0, 5);
}

function PreventHints({ items, phase, asked, setAsked }: { items: any[]; phase: string; asked: string[]; setAsked: (a: string[]) => void }) {
  const xs = items.filter((p) => p.phase === phase && !asked.includes(p.key));
  if (!xs.length) return null;
  return (
    <div className="space-y-1.5">
      {xs.map((p) => (
        <div key={p.key} className="flex flex-wrap items-start gap-2 rounded-[12px] px-3 py-2.5 text-[13.5px]" style={tint("#7b5cf0", 11)}>
          <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0" />
          <span className="min-w-0 flex-1"><b>Voorkom later ‘{p.label}’:</b> vraag nu “{p.q}” <span className="block text-[12px] opacity-80">{p.why}</span></span>
          <button onClick={() => setAsked([...asked, p.key])} className="rounded-full bg-white px-2.5 py-0.5 text-[12px] font-bold text-ink">Gevraagd</button>
        </div>
      ))}
    </div>
  );
}

// ---------------------------------------------------------------- 1. opening
function Opening({ ctx, plan, cname }: { ctx: any; plan: any; cname: string }) {
  const { data } = useQuery({ queryKey: ["sales-cheat", ctx.pid, ctx.vehicle, ctx.persona, ctx.situation], queryFn: () => api.get(`/sales/cheat/${ctx.pid}`, { vehicle: ctx.vehicle, persona: ctx.persona || undefined, situation: ctx.situation || undefined }), retry: false });
  const [asked, setAsked] = React.useState<string[]>([]);
  if (!plan) return <Skel />;
  const head = "mb-2 text-[12px] font-bold uppercase tracking-wide text-ink-faint";
  return (
    <div className="space-y-4">
      <Card className="overflow-hidden">
        <div className="grid grid-cols-1 lg:grid-cols-[1.2fr_1fr]">
          <div className="p-5">
            <div className={head}>Zo leid je het gesprek</div>
            <ol className="space-y-1.5 text-[13.5px]">
              {plan.agenda.map((a: string, i: number) => <li key={a} className="flex items-center gap-2.5"><span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-surface text-[12px] font-bold text-ink-muted">{i + 1}</span>{a}</li>)}
            </ol>
            {plan.situation.sales && <p className="mt-4 rounded-[12px] p-3 text-[13.5px]" style={tint(COL.klant, 9)}><b>Vraagt de klant meteen naar de prijs?</b> “{PARK}”</p>}
            <p className="mt-3 text-[12px] text-ink-muted">Met een korte afspraak vooraf leid jij het gesprek. Wie eerst vraagt, weet welke punten voor deze klant tellen.</p>
          </div>
          <div className="border-t border-line p-5 lg:border-l lg:border-t-0">
            {plan.style ? (
              <>
                <div className={head}>Koopstijl: {plan.style.label}</div>
                <ul className="space-y-1 text-[13.5px]">{plan.style.how.map((h: string) => <li key={h} className="flex gap-2"><Check className="mt-0.5 h-4 w-4 shrink-0 text-ink-faint" />{h}</li>)}</ul>
                <p className="mt-2 rounded-[10px] bg-surface p-2.5 text-[13.5px] italic">“{plan.style.do}”</p>
                <p className="mt-2 text-[12px] text-ink-muted"><b>Niet:</b> {plan.style.dont}</p>
              </>
            ) : <Empty><b className="text-ink">Koopstijl nog niet bekend.</b> Kies hem via ‘Wijzig’ zodra je hem herkent, of typ wat de klant zegt.</Empty>}
            {plan.profile && <div className="mt-4"><div className={head}>{plan.profile.label}</div><ul className="space-y-1 text-[13.5px]">{plan.profile.tips.map((t: string) => <li key={t} className="flex gap-2"><Lightbulb className="mt-0.5 h-3.5 w-3.5 shrink-0 text-ink-faint" />{t}</li>)}</ul></div>}
          </div>
        </div>
        {data && (
          <div className="border-t border-line bg-surface/40 p-5">
            <div className={head}>Weet vooraf {ctx.market ? "(tegenover de meeste verzekeraars)" : `(tegenover ${cname})`}</div>
            <div className="grid grid-cols-1 gap-x-6 gap-y-2 text-[13.5px] md:grid-cols-2">
              <div className="space-y-1.5">
                {data.strengths.map((s: any) => <div key={s.feature} className="flex gap-2"><span className="mt-1.5 h-2 w-2 shrink-0 rounded-full" style={{ background: COL.vetera }} /><span><b>{s.feature}:</b> Vetera {s.vetera}; {ctx.market ? "" : `${cname} `}{s.other}</span></div>)}
                {!data.strengths.length && <span className="text-ink-muted">Nog geen aantoonbaar voordeel van Vetera vastgelegd.</span>}
              </div>
              <div className="space-y-1.5">
                {plan.early_honest.length ? plan.early_honest.map((x: any) => <div key={x.feature} className="flex gap-2"><span className="mt-1.5 h-2 w-2 shrink-0 rounded-full" style={{ background: COL.elders }} /><span>Zelf noemen: “{x.say}”</span></div>)
                  : data.honest ? <div className="flex gap-2"><span className="mt-1.5 h-2 w-2 shrink-0 rounded-full" style={{ background: COL.elders }} /><span><b>{data.honest.feature}:</b> {ctx.market ? "elders" : `bij ${cname}`} {data.honest.other}, bij Vetera {data.honest.vetera}. Noem het als het telt.</span></div>
                    : <span className="text-ink-muted">Geen punt bekend waar een ander aantoonbaar ruimer is.</span>}
                {plan.donts.map((d: string) => <div key={d} className="flex gap-2 text-[12px] text-ink-muted"><AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />{d}</div>)}
              </div>
            </div>
          </div>
        )}
      </Card>
      <PreventHints items={plan.prevent} phase="opening" asked={asked} setAsked={setAsked} />
    </div>
  );
}

// ---------------------------------------------------------------- 2. ontdekken
function Technique({ t }: { t: any }) {
  const [open, setOpen] = React.useState(false);
  return (
    <Card className="p-4">
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-[13.5px] font-extrabold">{t.title}</span>
        {t.phases.map((p: any, i: number) => (
          <span key={p.key} className="flex items-center gap-1 text-[12px]" title={p.how}>
            {i > 0 && <ArrowRight className="h-3 w-3 text-ink-faint" />}
            <span className="rounded-full bg-surface px-2 py-0.5 font-semibold text-ink-soft">{p.label}</span>
          </span>
        ))}
        <button onClick={() => setOpen(!open)} className="ml-auto flex items-center gap-1 text-[12px] font-semibold text-accent" aria-expanded={open}>
          {open ? "Minder" : "Zo stel je goede vragen"}<ChevronDown className={cn("h-3.5 w-3.5 transition-transform", open && "rotate-180")} />
        </button>
      </div>
      {open && (
        <ul className="mt-3 grid grid-cols-1 gap-2 md:grid-cols-2">
          {t.rules.map((r: any) => (
            <li key={r.rule} className="rounded-[12px] bg-surface px-3 py-2 text-[13.5px]"><b>{r.rule}.</b> <span className="text-ink-soft">{r.how}</span></li>
          ))}
        </ul>
      )}
    </Card>
  );
}

const SPIN_HOW: Record<string, string> = { situatie: "Open vraag: laat de klant vertellen", doorvragen: "Vraag door op wat de klant zegt", implicatie: "Laat de klant zelf het gevolg benoemen", nut: "Laat de klant de waarde van een oplossing benoemen" };

function Facts({ q, onObjection }: { q: any; onObjection?: (k: string) => void }) {
  if (!q.facts.length) return null;
  return (
    <div className="mt-1.5 flex flex-wrap gap-1.5">
      {q.facts.map((f: any) => (
        <button key={f.key} onClick={() => onObjection?.(`kenmerk:${f.key}`)} className="rounded-full px-2 py-0.5 text-[12px] font-semibold hover:underline" style={tint(VERDICT[f.verdict].color, 10)}
          title={`Vetera: ${f.vetera} · elders: ${f.other}`}>{f.feature}: {VERDICT[f.verdict].label}</button>
      ))}
    </div>
  );
}

function Options({ q, a, onPick, numbered }: { q: any; a?: string; onPick: (v: string) => void; numbered?: boolean }) {
  return (
    <div className="flex flex-wrap gap-1.5">
      {q.options.map((o: any, i: number) => (
        <button key={o.value} onClick={() => onPick(a === o.value ? "" : o.value)}
          className={cn("rounded-[10px] px-3 py-1.5 text-[13.5px] font-semibold ring-1", a === o.value ? "bg-ink text-white ring-ink" : "bg-white ring-line hover:bg-surface")}>
          {a === o.value ? <Check className="vi-in mr-1 inline h-3.5 w-3.5" /> : numbered && i < 9 && <span className="mr-1.5 text-[12px] font-bold text-ink-faint">{i + 1}</span>}{o.label}</button>
      ))}
    </div>
  );
}

function SpinLine({ k, label, text, strong }: { k: string; label: string; text: string; strong?: boolean }) {
  return (
    <div className="flex gap-2.5">
      <span className="mt-0.5 w-[84px] shrink-0 text-[12px] font-semibold text-ink-faint" title={SPIN_HOW[k]}>{label}</span>
      <span className={cn("text-[13.5px] leading-relaxed", strong ? "font-bold" : "text-ink-soft")}>“{text}”</span>
    </div>
  );
}

function OptionNote({ q, a }: { q: any; a?: string }) {
  const o = q.options.find((x: any) => x.value === a);
  return o?.note ? <div className="mt-2 flex gap-1.5 text-[12px] font-semibold text-ink-soft"><AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />{o.note}</div> : null;
}

function CoreQuestion({ q, a, onPick, onObjection, showTip, numbered }: { q: any; a?: string; onPick: (v: string) => void; onObjection?: (k: string) => void; showTip: boolean; numbered?: boolean }) {
  const opt = q.options.find((o: any) => o.value === a);
  const tag = q.tag === "kans" ? { c: COL.vetera } : q.tag === "risico" ? { c: COL.elders } : null;
  return (
    <Card className={cn("p-4", opt && opt.relevant === false && "opacity-60")}>
      {(q.focus || q.priority || tag) && (
        <div className="mb-2 flex items-center gap-1.5 text-[12px] text-ink-muted" title={q.tip || undefined}>
          {tag ? <span className="h-2 w-2 shrink-0 rounded-full" style={{ background: tag.c }} /> : <Info className="h-3.5 w-3.5 shrink-0 text-ink-faint" />}
          {[q.focus && "hoort bij deze situatie", q.priority && "raakt de top 3", tag && (q.tag === "kans" ? "kans voor Vetera" : "let op: elders ruimer")].filter(Boolean).join(" · ")}
          {showTip && tag && q.tip && <span className="hidden text-ink-faint xl:inline">· {q.tip}</span>}
        </div>
      )}
      <div className="space-y-2">
        <SpinLine k="situatie" label="Open vraag" text={q.open} strong />
        <SpinLine k="doorvragen" label="Doorvragen" text={q.probe} />
      </div>
      <div className="mt-3 rounded-[12px] bg-surface p-3">
        <div className="mb-1.5 text-[12px] font-semibold text-ink-muted">Wat hoor je? <span className="font-normal">(of vraag: “{q.q}”)</span></div>
        <Options q={q} a={a} onPick={onPick} numbered={numbered} />
        <OptionNote q={q} a={a} />
      </div>
      {opt && opt.relevant && (
        <div className="mt-3 space-y-2 rounded-[12px] p-3 ring-1 ring-line">
          <div className="text-[12px] font-bold uppercase tracking-wide text-ink-faint">Dit telt voor de klant: laat hem de waarde zelf benoemen</div>
          <SpinLine k="implicatie" label="Implicatie" text={q.implication} />
          <SpinLine k="nut" label="Nut" text={q.payoff} />
        </div>
      )}
      {opt && opt.relevant === false && <div className="mt-2 text-[12px] font-semibold text-ink-muted">Speelt voor deze klant geen rol: valt weg als argument{opt.persona ? " · klanttype aangepast" : ""}</div>}
      <Facts q={q} onObjection={onObjection} />
    </Card>
  );
}

function SmallQuestion({ q, a, onPick, onObjection }: { q: any; a?: string; onPick: (v: string) => void; onObjection?: (k: string) => void }) {
  const [open, setOpen] = React.useState(false);
  const opt = q.options.find((o: any) => o.value === a);
  return (
    <div className={cn("px-4 py-3", opt && opt.relevant === false && "opacity-60")}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-[260px] flex-1">
          <div className="text-[13.5px] font-semibold">“{q.open}”</div>
          <button onClick={() => setOpen(!open)} className="mt-0.5 text-[12px] font-semibold text-accent hover:underline">{open ? "Minder" : "Doorvraag, implicatie en nut"}</button>
          {open && <div className="mt-2 space-y-1.5"><SpinLine k="doorvragen" label="Doorvragen" text={q.probe} /><SpinLine k="implicatie" label="Implicatie" text={q.implication} /><SpinLine k="nut" label="Nut" text={q.payoff} /></div>}
          <Facts q={q} onObjection={onObjection} />
          <OptionNote q={q} a={a} />
        </div>
        <Options q={q} a={a} onPick={onPick} />
      </div>
    </div>
  );
}

function Priorities({ meta, top, toggle, suggest, numbered }: { meta: any; top: string[]; toggle: (k: string) => void; suggest: string[]; numbered?: boolean }) {
  const [why, setWhy] = React.useState(0);
  const sel = top.map((k) => meta.priorities.find((p: any) => p.key === k)).filter(Boolean);
  return (
    <Card className="p-4">
      <div className="mb-1 flex items-center gap-2 text-[15px] font-extrabold"><Target className="h-5 w-5 text-[#7b5cf0]" /> Wat vindt de klant het belangrijkst?</div>
      <p className="mb-2 text-[13.5px]">“Als u drie dingen mag noemen die uw verzekering echt goed moet regelen: welke zijn dat?”</p>
      <div className="flex flex-wrap gap-1.5">
        {meta.priorities.map((p: any, n: number) => {
          const i = top.indexOf(p.key);
          return (
            <button key={p.key} onClick={() => toggle(p.key)} aria-pressed={i >= 0}
              className={cn("rounded-full px-3 py-1 text-[12px] font-semibold ring-1", i >= 0 ? "bg-[#7b5cf0] text-white ring-[#7b5cf0]" : suggest.includes(p.key) ? "bg-white ring-2 ring-[#7b5cf0]" : "bg-white text-ink-muted ring-line hover:text-ink")}>
              {numbered && i < 0 && n < 9 && <span className="mr-1.5 text-[12px] font-bold text-ink-faint">{n + 1}</span>}{i >= 0 ? `${i + 1}. ` : ""}{p.label}{suggest.includes(p.key) && i < 0 ? " · uit antwoord" : ""}
            </button>
          );
        })}
      </div>
      {sel.length > 0 && (
        <div className="mt-3 space-y-2 rounded-[12px] bg-surface p-3">
          <div className="text-[12px] font-bold uppercase tracking-wide text-ink-faint">Vraag door (hooguit twee keer ‘waarom’)</div>
          {sel.map((p: any) => (
            <div key={p.key} className="text-[13.5px]">
              <b>{p.label}:</b> <span className="text-ink-soft">“{meta.why}”</span>
              {why > 0 && <span className="block pl-3 text-ink-soft">→ “{p.ladder}”</span>}
              {p.note && <span className="block pl-3 text-[12px] text-[#6f6c88]">{p.note}</span>}
            </div>
          ))}
          {why === 0 && <button onClick={() => setWhy(1)} className="text-[12px] font-semibold text-accent hover:underline">Volgende doorvraag tonen</button>}
          <p className="text-[12px] text-ink-muted">De top 3 bepaalt de volgorde van de argumenten, de vergelijking, de afsluiting en de klantvergelijking.</p>
        </div>
      )}
    </Card>
  );
}

function summaryText(questions: any[], answers: Answers, prios: string[]) {
  const parts = questions.map((q: any) => q.options.find((o: any) => o.value === answers[q.key])?.summary).filter(Boolean) as string[];
  if (prios.length) parts.push("voor u telt vooral " + (prios.length === 1 ? prios[0] : `${prios.slice(0, -1).join(", ")} en ${prios[prios.length - 1]}`));
  if (!parts.length) return "";
  const body = parts.length === 1 ? parts[0] : `${parts.slice(0, -1).join(", ")} en ${parts[parts.length - 1]}`;
  return `Als ik het goed begrijp: ${body}. Klopt dat?`;
}

function Summary({ text, next }: { text: string; next?: () => void }) {
  if (!text) return null;
  return (
    <Card className="sticky bottom-3 z-10 border-[#00866f]/30 p-4 shadow-lift">
      <div className="flex flex-wrap items-start gap-3">
        <Quote className="mt-0.5 h-5 w-5 shrink-0 text-[#00866f]" />
        <div className="min-w-0 flex-1">
          <div className="text-[12px] font-bold uppercase tracking-wide text-ink-faint">Samenvatten (de S van LSD)</div>
          <p className="text-[15px] font-semibold leading-relaxed">“{text}”</p>
        </div>
        {next && <Button variant="primary" onClick={next}>Klopt: naar vergelijken <ArrowRight className="h-4 w-4" /></Button>}
      </div>
    </Card>
  );
}

type DiscoverProps = { data: any; meta: any; answers: Answers; setAnswers: (a: Answers) => void; onObjection?: (k: string) => void; next?: () => void; phone?: boolean; top: string[]; togglePrio: (k: string) => void; suggestPrio: string[]; prevents: string[]; asked: string[]; setAsked: (a: string[]) => void; trialClose?: string | null;
  all: boolean; setAll: (v: boolean) => void; step: Step | null; summary: string; markSaid: (k: string) => void; skip: (k: string) => void; resetSkipped: () => void };

function Discover(props: DiscoverProps) {
  const { data, answers, setAnswers, all, setAll } = props;
  const done = Object.values(answers).filter(Boolean).length;
  const pct = Math.round((100 * done) / Math.max(1, data.questions.length));
  return (
    <div className="space-y-4">
      <div>
        <div className="mb-1 flex flex-wrap items-center justify-between gap-2 text-[13.5px] text-ink-muted">
          <span className="shrink-0 tabular">{done} van {data.questions.length} bekend{done ? <button className="ml-2 font-semibold text-accent hover:underline" onClick={() => setAnswers({})}>opnieuw</button> : null}</span>
          <Segmented value={all ? "alle" : "een"} onChange={(v) => setAll(v === "alle")} options={[{ value: "een", label: "Eén vraag tegelijk" }, { value: "alle", label: "Alle vragen" }]} />
        </div>
        <div className="h-2 overflow-hidden rounded-full bg-surface" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} aria-label="Wat weet je al"><div className="h-full rounded-full bg-[#00866f] transition-all" style={{ width: `${pct}%` }} /></div>
      </div>
      {all ? <DiscoverAll {...props} /> : <DiscoverFocus {...props} />}
    </div>
  );
}

/** Eén vraag tegelijk: de coach kiest de volgende stap; 1–9 kiest een antwoord, Enter gaat verder, N slaat over. */
function DiscoverFocus({ data, meta, answers, setAnswers, onObjection, next, top, togglePrio, suggestPrio, asked, setAsked, trialClose, step, summary, markSaid, skip, resetSkipped }: DiscoverProps) {
  const [pin, setPin] = React.useState<string | null>(null);    // net beantwoorde vraag blijft staan voor implicatie en nut
  const pinned = pin ? data.questions.find((q: any) => q.key === pin) : null;
  const cur: Step | null = pinned ? { kind: "q", q: pinned } : step;
  const pick = (q: any, v: string) => {
    setAnswers({ ...answers, [q.key]: v });
    const o = q.options.find((x: any) => x.value === v);
    setPin(o && (o.relevant || o.note) ? q.key : null);
  };
  const advance = () => {
    if (!cur) return;
    if (cur.kind === "q") { if (pin) setPin(null); else skip(cur.q.key); }
    else if (cur.kind === "prio") markSaid("prio");
    else if (cur.kind === "prevent") setAsked([...asked, cur.p.key]);
    else if (cur.kind === "summary") markSaid("summary");
    else if (cur.kind === "trial") markSaid("trial");
    else if (cur.kind === "done") next?.();
  };
  const skipNow = () => {
    if (!cur) return;
    if (cur.kind === "q") { setPin(null); if (!answers[cur.q.key]) skip(cur.q.key); }
    else if (cur.kind === "prevent") skip(`prevent:${cur.p.key}`);
    else if (cur.kind !== "done") advance();
  };
  React.useEffect(() => {
    const on = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      if (e.metaKey || e.ctrlKey || e.altKey || t?.closest("input, textarea, select, [role=dialog], [contenteditable=true]")) return;
      if (!cur) return;
      if (/^[1-9]$/.test(e.key)) {
        const i = Number(e.key) - 1;
        if (cur.kind === "q" && cur.q.options[i]) { e.preventDefault(); pick(cur.q, cur.q.options[i].value); }
        else if (cur.kind === "prio" && meta.priorities[i]) { e.preventDefault(); togglePrio(meta.priorities[i].key); }
      } else if (e.key === "Enter") { e.preventDefault(); advance(); }
      else if (e.key.toLowerCase() === "n") { e.preventDefault(); skipNow(); }
    };
    window.addEventListener("keydown", on);
    return () => window.removeEventListener("keydown", on);
  });
  const answered = data.questions.filter((q: any) => answers[q.key]);
  const keyHint = (k: string) => <kbd className="ml-1 rounded bg-surface px-1 text-[12px] font-bold text-ink-muted">{k}</kbd>;
  const bar = (primary: string, opts: { skip?: boolean } = {}) => (
    <div className="mt-4 flex flex-wrap items-center gap-2">
      <Button variant="primary" onClick={advance}>{primary} <CornerDownLeft className="h-4 w-4 opacity-70" /></Button>
      {opts.skip !== false && <Button variant="ghost" icon={<SkipForward className="h-4 w-4" />} onClick={skipNow}>Overslaan{keyHint("N")}</Button>}
    </div>
  );
  return (
    <div className="space-y-3">
      <div key={cur ? (cur.kind === "q" ? cur.q.key : cur.kind === "prevent" ? cur.p.key : cur.kind) : "x"} className="vi-in">
      {!cur ? <Skel /> : cur.kind === "q" ? (
        <div>
          <CoreQuestion q={cur.q} a={answers[cur.q.key]} onPick={(v) => pick(cur.q, v)} onObjection={onObjection} showTip numbered />
          {bar(answers[cur.q.key] ? "Volgende vraag" : "Volgende (zonder antwoord)")}
        </div>
      ) : cur.kind === "prio" ? (
        <div>
          <Priorities meta={meta} top={top} toggle={togglePrio} suggest={suggestPrio} numbered />
          {bar(top.length ? "Verder" : "Later vragen")}
        </div>
      ) : cur.kind === "prevent" ? (
        <Card className="p-5" style={tint("#7b5cf0", 9)}>
          <div className="mb-1 flex items-center gap-2 text-[12px] font-bold uppercase tracking-wide"><ShieldCheck className="h-4 w-4" /> Voorkom later ‘{cur.p.label}’</div>
          <p className="text-[16px] font-semibold leading-relaxed">“{cur.p.q}”</p>
          <p className="mt-1 text-[12px] opacity-80">{cur.p.why}</p>
          {bar("Gevraagd")}
        </Card>
      ) : cur.kind === "summary" ? (
        <Card className="p-5">
          <div className="mb-1 flex items-center gap-2 text-[12px] font-bold uppercase tracking-wide text-ink-faint"><Quote className="h-4 w-4 text-[#00866f]" /> Vat samen (de S van LSD)</div>
          <p className="text-[16px] font-semibold leading-relaxed">“{summary}”</p>
          {bar("Klopt: verder", { skip: false })}
        </Card>
      ) : cur.kind === "trial" ? (
        <Card className="p-5" style={tint("#00866f", 8)}>
          <div className="mb-1 flex items-center gap-2 text-[12px] font-bold uppercase tracking-wide"><Flag className="h-4 w-4" /> Proefafsluiting</div>
          <p className="text-[16px] font-semibold leading-relaxed">“{trialClose}”</p>
          <p className="mt-1 text-[12px]">Twijfelt de klant? Vraag waarover, en ga daar eerst op in.</p>
          {bar("Verder", { skip: false })}
        </Card>
      ) : (
        <Card className="p-5">
          <div className="mb-1 flex items-center gap-2 text-[15px] font-extrabold"><Check className="h-5 w-5 text-[#00866f]" /> Je weet genoeg om te vergelijken</div>
          {summary && <p className="text-[15px] text-ink-soft">“{summary}”</p>}
          <div className="mt-4 flex flex-wrap gap-2">
            <Button variant="primary" onClick={next}>Naar vergelijken <ArrowRight className="h-4 w-4" /></Button>
            <Button variant="ghost" onClick={resetSkipped}>Overgeslagen vragen alsnog</Button>
          </div>
        </Card>
      )}
      </div>
      {answered.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5 text-[12px]">
          <span className="font-bold text-ink-faint">Gehoord:</span>
          {answered.map((q: any) => (
            <button key={q.key} onClick={() => setPin(q.key)} title={`Wijzigen: ${q.q}`} className={cn("rounded-full px-2.5 py-0.5 font-semibold ring-1 ring-line hover:bg-surface", pin === q.key && "ring-2 ring-[#00866f]")}>
              {q.options.find((o: any) => o.value === answers[q.key])?.label}
            </button>
          ))}
        </div>
      )}
      <Technique t={data.technique} />
    </div>
  );
}

function DiscoverAll({ data, meta, answers, setAnswers, onObjection, next, phone, top, togglePrio, suggestPrio, prevents, asked, setAsked, trialClose }: DiscoverProps) {
  const pick = (k: string) => (v: string) => setAnswers({ ...answers, [k]: v });
  const core = data.questions.filter((q: any) => data.core.includes(q.key));
  const rest = data.questions.filter((q: any) => !data.core.includes(q.key));
  const coreDone = core.filter((q: any) => answers[q.key]).length;
  const prioLabels = top.map((k) => meta.priorities.find((p: any) => p.key === k)?.label.toLowerCase()).filter(Boolean) as string[];
  return (
    <div className="space-y-4">
      <Technique t={data.technique} />
      <p className="text-[13.5px] text-ink-muted">{data.note}</p>
      <Priorities meta={meta} top={top} toggle={togglePrio} suggest={suggestPrio} />
      <PreventHints items={mergePrevent(data.prevent, prevents, meta.prevent)} phase="ontdekken" asked={asked} setAsked={setAsked} />
      <div>
        <div className="mb-2 text-[15px] font-extrabold">Kernvragen voor dit gesprek</div>
        <p className="mb-2 text-[12px] text-ink-muted">Eerst wat bij deze situatie hoort, dan wat de klant belangrijk vindt en waar het verschil zit {data.market ? "met de meeste verzekeraars" : `met ${data.competitor}`}. Begin open, vraag door, en laat de klant bij een kans zelf zeggen wat het betekent.</p>
        <div className={cn("grid gap-3", !phone && "lg:grid-cols-2")}>
          {core.map((q: any) => <CoreQuestion key={q.key} q={q} a={answers[q.key]} onPick={pick(q.key)} onObjection={onObjection} showTip />)}
        </div>
      </div>
      {trialClose && coreDone >= Math.ceil(core.length / 2) && (
        <Card className="flex flex-wrap items-center gap-3 p-4" style={tint("#00866f", 8)}>
          <Flag className="h-5 w-5 shrink-0" />
          <div className="min-w-0 flex-1"><div className="text-[12px] font-bold uppercase tracking-wide">Proefafsluiting (halverwege)</div><p className="text-[15px] font-semibold">“{trialClose}”</p></div>
          <span className="text-[12px]">Twijfelt de klant? Vraag waarover, en ga daar eerst op in.</span>
        </Card>
      )}
      {Object.entries(data.layers).map(([b, label]: any) => {
        const qs = rest.filter((q: any) => q.layer === b);
        if (!qs.length) return null;
        return (
          <Card key={b} className="divide-y divide-line">
            <div className="flex items-center justify-between px-4 py-2.5 text-[13.5px] font-extrabold"><span>{label}</span><span className="text-[12px] font-semibold text-ink-faint">{qs.filter((q: any) => answers[q.key]).length}/{qs.length}</span></div>
            {qs.map((q: any) => <SmallQuestion key={q.key} q={q} a={answers[q.key]} onPick={pick(q.key)} onObjection={onObjection} />)}
          </Card>
        );
      })}
      <Summary text={summaryText(data.questions, answers, prioLabels)} next={next} />
    </div>
  );
}

// ---------------------------------------------------------------- 3. vergelijken
function Compare({ ctx, cname, onObjection, phone }: { ctx: any; cname: string; onObjection: (k: string) => void; phone?: boolean }) {
  const [full, setFull] = React.useState(false);
  const [moreSc, setMoreSc] = React.useState(false);
  const cmp = useCompare(ctx);
  const sc = useQuery({ queryKey: ["sales-scen", ctx.pid, ctx.vehicle, ctx.persona, ctx.skip], queryFn: () => api.get(`/sales/scenarios/${ctx.pid}`, { vehicle: ctx.vehicle, persona: ctx.persona || undefined, skip: ctx.skip || undefined }) });
  if (!cmp.data) return <Skel />;
  const { pro, con, rel, skip, prio: prioFeat } = rankPoints(ctx, cmp.data);
  const name = ctx.market ? "meeste verzekeraars" : cname;
  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-[13.5px] text-ink-muted">{ctx.market ? cmp.data.note : rel.size || skip.size || prioFeat.size ? "Gesorteerd op de top 3 en wat de klant belangrijk vindt." : "Tip: met de ontdekvragen valt weg wat voor de klant niet telt."}</span>
        {!phone && !ctx.market && <Segmented value={full ? "alles" : "klant"} onChange={(v) => setFull(v === "alles")} options={[{ value: "klant", label: "Voor deze klant" }, { value: "alles", label: "Volledige vergelijking" }]} />}
      </div>
      {full && !ctx.market ? <TalkCard pid={ctx.pid} level="" vehicle={ctx.vehicle} persona={ctx.persona} onVehicle={() => {}} inCoach /> : <>
      <CompareTable pro={pro} con={con} same={cmp.data.same || 0} unknown={cmp.data.unknown || 0} name={ctx.market ? "Meeste verzekeraars" : cname} rel={rel} prio={prioFeat} onObjection={onObjection} stacked={phone} />
      <PriceTool ctx={ctx} />
      <Card className="p-5">
        <div className="mb-1 flex items-center gap-2 text-[15px] font-extrabold"><BookOpen className="h-5 w-5 text-ink-faint" /> Schadeverhalen: maak het verschil voelbaar</div>
        <p className="mb-3 text-[12px] text-ink-muted">{sc.data?.note}</p>
        {!sc.data ? <Skel /> : !sc.data.scenarios.length ? <Empty>Nog te weinig bekend voor een voorbeeld.</Empty> : (
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            {[...sc.data.scenarios].sort((a: any, b: any) => Number(!!b.relevant) - Number(!!a.relevant)).slice(0, moreSc ? 6 : 1).map((s: any) => (
              <div key={s.key} className={cn("rounded-[14px] p-4 ring-1 ring-line", !s.relevant && "opacity-60")}>
                <div className="flex items-start justify-between gap-2">
                  <div className="text-[15px] font-bold">{s.title}</div>
                  <span className="shrink-0 rounded-full px-2 py-0.5 text-[12px] font-bold" style={tint(s.outcome === "vetera" ? COL.vetera : s.outcome === "concurrent" ? COL.elders : s.outcome === "gemengd" ? COL.anders : COL.neutraal)}>{s.outcome === "vetera" ? "Vetera gunstiger" : s.outcome === "concurrent" ? `${ctx.market ? "elders" : name} gunstiger` : s.outcome === "gemengd" ? "deels gunstiger" : "geen verschil"}</span>
                </div>
                <p className="mt-1 text-[13.5px] italic text-ink-soft">“{s.story}”</p>
                <ul className="mt-2 space-y-1">
                  {s.rows.map((r: any) => (
                    <li key={r.feature} className="flex items-start gap-1.5 text-[12px]"><span className="mt-1.5 h-2 w-2 shrink-0 rounded-full" style={{ background: VERDICT[r.verdict].color }} title={VERDICT[r.verdict].label} />
                      <span className="min-w-0 flex-1"><b>{r.feature}</b>: Vetera {r.vetera} · {ctx.market ? "markt" : name} {r.other}</span>
                      <Sources items={r.sources.map((x: any) => ({ label: x.side === "Vetera" ? "Vetera" : ctx.market ? "Markt" : name, ...x }))} />
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        )}
        {sc.data && sc.data.scenarios.length > 1 && <button onClick={() => setMoreSc(!moreSc)} className="mt-3 text-[12px] font-semibold text-accent hover:underline">{moreSc ? "Minder" : `Meer schadeverhalen (${Math.min(6, sc.data.scenarios.length) - 1})`}</button>}
      </Card>
      </>}
    </div>
  );
}

// Zelfde koppeling als PRIORITIES in de backend (services/conversation.py), alleen voor de volgorde op het scherm.
const PRIO_FEATURES: Record<string, string[]> = {
  premie: ["er_standaard"], waarde: ["waa_taxatie", "waa_totaal_verlies", "waa_indexatie"], pech: ["dek_pechhulp"],
  vrij: ["geb_km_beperking", "acc_dagelijks_gebruik", "geb_buitenland"], schade: ["dek_volledig_casco", "dek_eigen_gebrek", "dek_vandalisme"],
  diefstal: ["dek_diefstal", "acc_stalling"], evenementen: ["geb_evenementen", "geb_circuit", "dek_transport"], collectie: ["col_meerdere_voertuigen"], service: [],
};

/** Vergelijking als tabel: per kenmerk Vetera naast de ander, de ruimere kant licht gekleurd, met één bronicoon. */
function CompareTable({ pro, con, same, unknown, name, rel, prio, onObjection, stacked }: { pro: any[]; con: any[]; same: number; unknown: number; name: string; rel: Set<string>; prio: Set<string>; onObjection: (k: string) => void; stacked?: boolean }) {
  const [all, setAll] = React.useState(false);
  const focus = rel.size > 0 || prio.size > 0;
  const counts = (xs: any[]) => (focus ? xs.filter((x) => rel.has(x.key) || prio.has(x.key)).length : xs.length);
  const nPro = counts(pro), nCon = counts(con);
  const rows = [...pro.slice(0, all ? 99 : 3).map((x) => ({ ...x, win: "vetera" })), ...con.slice(0, all ? 99 : 2).map((x) => ({ ...x, win: "elders" }))];
  const more = pro.length + con.length - rows.length;
  const total = Math.max(1, pro.length + con.length + same + unknown);
  const seg = [[pro.length, COL.vetera], [con.length, COL.elders], [same, COL.anders], [unknown, COL.neutraal]] as [number, string][];
  const cell = (on: boolean, color: string, text: string) => (
    <div className={cn("rounded-[10px] px-2.5 py-1.5 text-[13.5px]", !on && "text-ink-soft")} style={on ? tint(color, 11) : undefined}>
      {on && <Check className="mr-1 inline h-3.5 w-3.5" />}{text}
    </div>
  );
  return (
    <Card className="overflow-hidden">
      <div className="border-b border-line p-4">
        <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1 text-[13.5px]">
          <span className="text-[15px] font-extrabold">Verschillen</span>
          <span><b style={{ color: COL.vetera }}>Vetera ruimer {pro.length}</b></span>
          <span><b style={{ color: COL.elders }}>{name} ruimer {con.length}</b></span>
          <span className="text-ink-muted">gelijk of anders {same} · nog onbekend {unknown}</span>
        </div>
        {focus && <div className="mt-1 text-[13.5px]"><Star className="mr-1 inline h-3.5 w-3.5" style={{ color: COL.klant }} />Op wat deze klant belangrijk vindt: <b style={{ color: COL.vetera }}>Vetera ruimer {nPro}</b> · <b style={{ color: COL.elders }}>{name} ruimer {nCon}</b></div>}
        {<div className="mt-2 flex h-2 overflow-hidden rounded-full bg-surface" aria-hidden>{seg.map(([n, c], i) => n ? <div key={i} style={{ width: `${(100 * n) / total}%`, background: c }} /> : null)}</div>}
      </div>
      {!stacked && rows.length > 0 && (
        <div className="grid grid-cols-[1.25fr_1fr_1fr_56px] gap-x-3 bg-surface/50 px-4 py-2 text-[12px] font-bold uppercase tracking-wide text-ink-faint">
          <span>Kenmerk</span><span>Vetera</span><span>{name}</span><span />
        </div>
      )}
      {!rows.length ? <div className="p-4"><Empty>Nog geen aantoonbaar verschil bekend dat voor deze klant telt.</Empty></div> : (
        <div className="divide-y divide-line">
          {rows.map((x) => (
            <div key={x.key} className={cn("grid items-start gap-x-3 gap-y-1.5 px-4 py-3", stacked ? "grid-cols-2" : "grid-cols-[1.25fr_1fr_1fr_56px]")}>
              <div className={cn("min-w-0", stacked && "col-span-2 flex items-start justify-between gap-2")}>
                <div>
                  <div className="flex flex-wrap items-center gap-1.5 text-[13.5px] font-bold">{x.feature}
                    {prio.has(x.key) && <Star className="h-3.5 w-3.5" style={{ color: COL.klant }} aria-label="top 3" />}
                    {!prio.has(x.key) && rel.has(x.key) && <span className="h-1.5 w-1.5 rounded-full" style={{ background: COL.klant }} title="telt voor de klant" />}
                  </div>
                  {x.impact && <div className="text-[12px] text-ink-muted">{x.impact}</div>}
                </div>
                {stacked && <RowTools x={x} name={name} onObjection={onObjection} />}
              </div>
              {cell(x.win === "vetera", COL.vetera, x.vetera)}
              {cell(x.win === "elders", COL.elders, x.other)}
              {!stacked && <RowTools x={x} name={name} onObjection={onObjection} />}
            </div>
          ))}
        </div>
      )}
      {(more > 0 || all) && <button onClick={() => setAll(!all)} className="w-full border-t border-line px-4 py-2.5 text-left text-[12px] font-semibold text-accent hover:bg-surface/50">{all ? "Alleen de belangrijkste tonen" : `Alle ${pro.length + con.length} verschillen tonen`}</button>}
      <div className="border-t border-line px-4 py-2 text-[12px] text-ink-muted"><Star className="mr-1 inline h-3 w-3" style={{ color: COL.klant }} />top 3 van de klant · rood benoem je zelf, liefst vroeg</div>
    </Card>
  );
}

function RowTools({ x, name, onObjection }: { x: any; name: string; onObjection: (k: string) => void }) {
  return (
    <div className="flex items-center gap-0.5">
      <Sources items={[{ label: "Vetera", ...x.vetera_source }, { label: name, ...x.other_source }]} />
      <button onClick={() => onObjection(`kenmerk:${x.key}`)} title="Wat zeg ik als de klant hierover begint?" aria-label={`Wat zeg ik over ${x.feature}?`} className="rounded-md p-1 text-accent hover:bg-surface"><MessageCircle className="h-3.5 w-3.5" /></button>
    </div>
  );
}

const eur0 = (n: number) => n.toLocaleString("nl-NL", { style: "currency", currency: "EUR", maximumFractionDigits: 0 });
const parse = (s: string) => { const n = Number(String(s).replace(/\./g, "").replace(",", ".")); return Number.isFinite(n) && n > 0 ? n : null; };

function PriceTool({ ctx }: { ctx: any }) {
  const { data } = useQuery({ queryKey: ["sales-price", ctx.pid, ctx.vehicle, ctx.persona, ctx.skip], queryFn: () => api.get(`/sales/price/${ctx.pid}`, { vehicle: ctx.vehicle, persona: ctx.persona || undefined, skip: ctx.skip || undefined }) });
  const [v, setV] = React.useState(""), [o, setO] = React.useState(""), [dmg, setDmg] = React.useState("2000");
  const [open, setOpen] = React.useState(() => (ctx.top || "").split(",").includes("premie"));
  if (!data) return null;
  if (!open) return (
    <button id="prijs" onClick={() => setOpen(true)} className="flex w-full items-center gap-2 rounded-[16px] bg-white px-5 py-3.5 text-left shadow-soft ring-1 ring-line hover:bg-surface/50">
      <Calculator className="h-5 w-5 text-ink-faint" /><span className="text-[15px] font-extrabold">Prijs omrekenen</span><span className="text-[12px] text-ink-muted">als de klant over de prijs begint</span><ChevronDown className="ml-auto h-4 w-4 text-ink-faint" />
    </button>
  );
  const pv = parse(v), po = parse(o), d = parse(dmg) || 0;
  const diff = pv != null && po != null ? pv - po : null;
  const er = data.deductible;
  const erDiff = er.vetera != null && er.other != null ? Math.min(d, er.other) - Math.min(d, er.vetera) : null;
  const other = data.market ? "elders" : data.competitor;
  return (
    <Card id="prijs" className="p-5">
      <div className="mb-1 flex items-center gap-2 text-[15px] font-extrabold"><Calculator className="h-5 w-5 text-ink-faint" /> Prijs omrekenen<button onClick={() => setOpen(false)} className="ml-auto text-[12px] font-semibold text-accent hover:underline">Inklappen</button></div>
      <p className="mb-3 text-[12px] text-ink-muted">Eerst de prijsladder: “Wat bedoelt u met goedkoper: wat u per maand betaalt, of wat u bij een schade zelf betaalt?” {data.note}</p>
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-[1fr_1.2fr]">
        <div className="space-y-2.5">
          <PriceInput label="Jaarpremie Vetera" value={v} onChange={setV} hint="uit je rekentool" />
          <PriceInput label={data.market ? "Jaarpremie die de klant elders zag" : `Jaarpremie ${data.competitor}`} value={o} onChange={setO} hint="zoals de klant noemt" />
          {data.profiles.avg_diff_pct != null && <p className="text-[12px] text-ink-muted">Rekenprofielen: {data.competitor} gemiddeld {Math.abs(data.profiles.avg_diff_pct).toFixed(0)}% {data.profiles.avg_diff_pct < 0 ? "goedkoper" : "duurder"} ({data.profiles.profiles} profiel(en)).</p>}
        </div>
        <div className="rounded-[14px] bg-surface p-4">
          {diff == null ? <Empty>Vul beide jaarpremies in. Niets wordt geschat of opgeslagen.</Empty> : (
            <>
              <div className="text-[12px] font-semibold uppercase tracking-wide text-ink-faint">Verschil</div>
              <div className="text-[28px] font-extrabold tabular leading-tight">{diff > 0 ? `Vetera ${eur0(diff)} duurder` : diff < 0 ? `Vetera ${eur0(-diff)} goedkoper` : "Even duur"}</div>
              {diff > 0 && <div className="text-[15px] font-bold" style={{ color: COL.vetera }}>= {eur0(diff / 12)} per maand · {eur0(diff / 52)} per week</div>}
              {erDiff != null && erDiff !== 0 && (
                <div className="mt-2 text-[13.5px]">Bij één schade van <input aria-label="Schadebedrag" value={dmg} onChange={(e) => setDmg(e.target.value)} className="mx-1 h-7 w-20 rounded-[8px] border-0 bg-white px-2 text-right tabular ring-1 ring-line" /> betaalt de klant aan eigen risico bij Vetera <b>{eur0(Math.abs(erDiff))} {erDiff > 0 ? "minder" : "meer"}</b> ({er.vetera_text} tegenover {er.other_text}).</div>
              )}
              {diff > 0 && data.strengths.length > 0 && (
                <div className="mt-3 text-[13.5px]"><b>Daarvoor krijgt de klant:</b>
                  <ul className="mt-1 list-disc pl-5">{data.strengths.map((s: any) => <li key={s.feature}>{s.feature}: {s.vetera} ({other}: {s.other})</li>)}</ul>
                </div>
              )}
              {diff > 0 && <p className="mt-3 rounded-[10px] bg-white p-2.5 text-[13.5px] italic">“Het verschil is {eur0(diff / 12)} per maand. Daarvoor {data.strengths[0] ? `is bijvoorbeeld ${data.strengths[0].feature.toLowerCase()} bij ons ${data.strengths[0].vetera}` : "krijgt u wat ik net liet zien"}. Wat is dat voor u waard?”</p>}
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
      <span className="text-[12px] font-semibold">{label}{hint && <span className="font-normal text-ink-faint"> · {hint}</span>}</span>
      <input inputMode="decimal" value={value} onChange={(e) => onChange(e.target.value.replace(/[^\d.,]/g, ""))} placeholder="€ per jaar" autoComplete="off"
        className="mt-1 h-10 w-full rounded-[10px] border-0 bg-surface px-3 text-[15px] tabular ring-1 ring-line focus:outline-none focus:ring-2 focus:ring-[#00866f]" />
    </label>
  );
}

// ---------------------------------------------------------------- 4. bezwaren
function Objections({ ctx, selected, onSelect }: { ctx: any; selected: string | null; onSelect: (k: string) => void }) {
  const menu = useQuery({ queryKey: ["sales-menu", ctx.pid, ctx.vehicle, ctx.persona], queryFn: () => api.get(`/sales/objections/${ctx.pid}`, { vehicle: ctx.vehicle, persona: ctx.persona || undefined }) });
  const key = selected || "prijs";
  const ans = useQuery({ queryKey: ["sales-obj", ctx.pid, key, ctx.vehicle, ctx.persona, ctx.skip, ctx.situation], queryFn: () => api.get(`/sales/objection/${ctx.pid}`, { key, vehicle: ctx.vehicle, persona: ctx.persona || undefined, skip: ctx.skip || undefined, situation: ctx.situation || undefined }), placeholderData: (p) => p });
  const [showAll, setShowAll] = React.useState(false);
  if (!menu.data) return <Skel />;
  const feats = menu.data.features.filter((f: any) => showAll || f.verdict !== "onbekend");
  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-[300px_1fr]">
      <Card className="p-4">
        <div className="mb-2 text-[12px] font-bold uppercase tracking-wide text-ink-faint">De klant zegt…</div>
        <div className="space-y-1">
          {menu.data.fixed.map((o: any) => (
            <button key={o.key} onClick={() => onSelect(o.key)} className={cn("w-full rounded-[10px] px-3 py-2 text-left text-[13.5px] font-semibold", key === o.key ? "bg-ink text-white" : "hover:bg-surface")}>“{o.says}”</button>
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
      {!ans.data ? <Skel /> : <ObjectionAnswer a={ans.data} pid={ctx.pid} situation={ctx.situation} />}
    </div>
  );
}


function ObjectionAnswer({ a, pid, situation }: { a: any; pid: number; situation?: string }) {
  const [asked, setAsked] = React.useState(false);
  const [prop, setProp] = React.useState<{ author: string; text: string; onlyHere: boolean } | null>(null);
  const [me] = useMyName();
  React.useEffect(() => { setAsked(false); setProp(null); }, [a.key]);
  const research = async () => {
    if (!pid) { toast("Kies eerst de verzekeraar waar de klant het over heeft."); return; }
    try { await api.post("/insights/feedback", { provider_id: pid, feature: a.label, note: "Klantvraag in een gesprek; nog onbekend. Graag uitzoeken." }); setAsked(true); toast.success("Doorgezet: de teamleider ziet de vraag"); } catch (e: any) { toast.error(e.message); }
  };
  const propose = async () => {
    if (!prop) return;
    try { await api.post("/sales/scripts", { objection_key: a.key, text: prop.text, author: prop.author, situation: prop.onlyHere ? situation : undefined }); toast.success("Voorgesteld; de teamleider kan het vastzetten"); setProp(null); } catch (e: any) { toast.error(e.message); }
  };
  return (
    <Card className="overflow-hidden">
      <div className="border-b border-line px-5 py-4">
        <div className="text-[12px] font-bold uppercase tracking-wide text-ink-faint">De klant zegt</div>
        <div className="text-[20px] font-extrabold leading-snug">“{a.says}”</div>
        {a.verdict && <span className="mt-1 inline-block rounded-full px-2 py-0.5 text-[12px] font-bold" style={tint(VERDICT[a.verdict].color)}>Feit: {VERDICT[a.verdict].label}</span>}
      </div>
      {a.scripts.length > 0 && (
        <div className="border-b border-line px-5 py-3 text-[13.5px]" style={tint("#00775f", 10)}>
          <div className="text-[12px] font-bold uppercase tracking-wide">Werkt in de praktijk · vastgezet door teamleider</div>
          {a.scripts.map((s: any) => <p key={s.id} className="mt-1">“{s.text}”{s.author && <span className="text-[12px] opacity-75"> ({s.author})</span>}{s.situation && <span className="ml-1 rounded-full bg-white/60 px-1.5 text-[12px] font-bold">voor deze situatie</span>}</p>)}
        </div>
      )}
      <ol className="space-y-3 px-5 py-4">
        {a.steps.map((s: any, i: number) => (
          <li key={i} className="flex gap-3">
            <span className="mt-0.5 flex w-[96px] shrink-0 items-center gap-1.5 text-[12px] font-semibold text-ink-faint"><span className="flex h-5 w-5 items-center justify-center rounded-full bg-surface text-[12px] font-bold text-ink-muted">{i + 1}</span>{s.step}</span>
            <div className="min-w-0">
              <p className="text-[15px] leading-relaxed">{s.text}</p>
              {s.note && <p className="mt-0.5 flex gap-1 text-[12px] text-ink-muted"><Lightbulb className="mt-0.5 h-3.5 w-3.5 shrink-0" />{s.note}</p>}
              {s.sources.length > 0 && <Sources items={s.sources.map((x: any) => ({ label: x.side, ...x }))} />}
            </div>
          </li>
        ))}
      </ol>
      {a.careful && <div className="mx-5 mb-3 flex gap-2 rounded-[10px] p-2.5 text-[12px] font-semibold" style={tint(COL.neutraal, 12)}><AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />{a.careful}</div>}
      <div className="flex flex-wrap items-center gap-2 border-t border-line bg-surface/50 px-5 py-3">
        {a.tools.includes("prijs") && <span className="text-[12px] text-ink-muted">Reken het om bij <b>Vergelijken → Prijsbezwaar</b>.</span>}
        {a.action === "uitzoeken" && <Button size="sm" variant="primary" disabled={asked} icon={<HelpCircle className="h-3.5 w-3.5" />} onClick={research}>{asked ? "Doorgezet" : "Uitzoeken"}</Button>}
        <Button size="sm" variant="ghost" onClick={() => setProp(prop ? null : { author: me, text: "", onlyHere: false })}>Mijn antwoord werkte: voorstellen</Button>
        <span className="ml-auto text-[12px] text-ink-faint">{a.note}</span>
      </div>
      {prop && (
        <div className="space-y-2 border-t border-line px-5 py-3">
          <textarea value={prop.text} onChange={(e) => setProp({ ...prop, text: e.target.value })} rows={3} aria-label="Jouw antwoord" placeholder="Wat zei je precies, en waarom werkte het? (zonder klantgegevens)" className="w-full rounded-[10px] border-0 bg-surface p-3 text-[13.5px] ring-1 ring-line" />
          {situation && <label className="flex items-center gap-2 text-[12px] font-semibold"><input type="checkbox" checked={prop.onlyHere} onChange={(e) => setProp({ ...prop, onlyHere: e.target.checked })} /> Alleen voor deze gesprekssituatie</label>}
          <div className="flex gap-2"><input value={prop.author} onChange={(e) => setProp({ ...prop, author: e.target.value })} placeholder="Je voornaam" aria-label="Je voornaam" className="h-9 flex-1 rounded-[10px] border-0 bg-surface px-3 text-[13.5px] ring-1 ring-line" /><Button size="sm" variant="primary" onClick={propose}>Voorstellen</Button></div>
        </div>
      )}
    </Card>
  );
}

// ---------------------------------------------------------------- 5. afsluiten
function Close({ ctx, used, sensitive }: { ctx: any; used: string[]; sensitive: boolean }) {
  const { data } = useClosing(ctx);
  const menu = useQuery({ queryKey: ["sales-menu", ctx.pid, ctx.vehicle, ctx.persona], queryFn: () => api.get(`/sales/objections/${ctx.pid}`, { vehicle: ctx.vehicle, persona: ctx.persona || undefined }) });
  const [me] = useMyName();
  const [mail, setMail] = React.useState(""), [adv, setAdv] = React.useState(me);
  const [attach, setAttach] = React.useState(true);
  const [warn, setWarn] = React.useState<any[]>([]);
  const [rec, setRec] = React.useState<{ objection: string; argument: string; outcome: string }>({ objection: "", argument: "", outcome: "" });
  const [savedId, setSavedId] = React.useState<number | null>(null);
  const [tune, setTune] = React.useState(false);
  const [showMail, setShowMail] = React.useState(false);
  const ATTACH = "In de bijlage vindt u een overzicht van wat voor u belangrijk is, met de voorwaarden naast elkaar.\n\n";
  React.useEffect(() => { if (data) setMail(data.mail.replace("Ik stuur de polisvoorwaarden mee", (attach ? ATTACH : "") + "Ik stuur de polisvoorwaarden mee")); }, [data]); // eslint-disable-line
  const toggleAttach = (v: boolean) => { setAttach(v); setMail((m) => (v ? (m.includes(ATTACH) ? m : m.replace("Ik stuur de polisvoorwaarden mee", ATTACH + "Ik stuur de polisvoorwaarden mee")) : m.replace(ATTACH, ""))); };
  const sheetUrl = `/klantvergelijking?${new URLSearchParams(Object.entries({ c: String(ctx.pid), v: ctx.vehicle, k: ctx.persona, relevant: ctx.relevant, skip: ctx.skip, answers: ctx.answers, top: ctx.top }).filter(([, v]) => v) as [string, string][]).toString()}`;
  React.useEffect(() => { setRec((r) => ({ ...r, objection: r.objection || used[used.length - 1] || "" })); }, [used]);
  React.useEffect(() => { const t = setTimeout(() => { if (mail) api.post<any[]>("/sales/tone", { text: mail, situation: ctx.situation }).then(setWarn).catch(() => {}); }, 400); return () => clearTimeout(t); }, [mail, ctx.situation]);
  const ai = useAiAction("/ai/followup-mail", { onDone: (r: any) => { setMail(r.body); toast.success("Herschreven; controleer de tekst"); } });
  const filled = mail.split("{adviseur}").join(adv || "{adviseur}");
  const copy = async () => { try { await navigator.clipboard.writeText(filled); toast.success("Gekopieerd; vul de naam van de klant in je mailprogramma in"); } catch { toast.error("Kopiëren lukt niet in deze browser"); } };
  // Eén klik: afloop vastleggen met het laatst besproken bezwaar, de situatie en de koopstijl. Daarna kun je nog bijstellen.
  const save = async (patch: Partial<typeof rec>) => {
    const r = { ...rec, ...patch };
    setRec(r);
    try {
      if (savedId) { await api.patch(`/insights/mentions/${savedId}`, { outcome: r.outcome, argument: r.argument || undefined }); toast.success("Bijgewerkt"); return; }
      const m = await api.post<any>("/sales/record", { provider_id: ctx.pid || undefined, situation: ctx.situation, style: ctx.style || undefined, ...r, adviser: me || undefined });
      setSavedId(m.id); toast.success("Vastgelegd; zo leert het team wat werkt");
    } catch (e: any) { toast.error(e.message); }
  };
  const label = (k: string) => menu.data?.fixed.find((o: any) => o.key === k)?.label || menu.data?.features.find((o: any) => o.key === k)?.label || k;
  return (
    <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-2">
      <div className="space-y-4">
        {(!ctx.top || sensitive || !data) && (
          <Empty>
            {!data ? "Nog geen afsluitzinnen: er is te weinig vastgelegd om te vergelijken." : sensitive ? "Rustig afronden: de afsluitzinnen staan in de balk bovenaan, zonder druk." : "Tip: met de top 3 van de klant (Ontdekken) verwijst de afsluitzin bovenaan terug naar wat de klant zelf het belangrijkst vond."}
          </Empty>
        )}
        <Card className="p-5">
          <div className="mb-2 flex items-center justify-between gap-2">
            <span className="text-[15px] font-extrabold">Hoe liep het af?</span>
            <button onClick={() => setTune(!tune)} className="text-[12px] font-semibold text-accent hover:underline" aria-expanded={tune}>{tune ? "Minder" : "Aanpassen"}</button>
          </div>
          <div className="grid grid-cols-3 gap-2">
            {([["behouden", "Kiest Vetera", "#00775f"], ["verloren", "Elders", "#c0332b"], ["onbekend", "Nog open", "#6f6c88"]] as const).map(([k, l, c]) => (
              <button key={k} onClick={() => save({ outcome: k })} aria-pressed={rec.outcome === k}
                className={cn("rounded-[12px] px-2 py-3 text-[13.5px] font-bold ring-1 transition-colors", rec.outcome === k ? "text-white" : "bg-white ring-line hover:bg-surface")}
                style={rec.outcome === k ? { background: c, boxShadow: `0 0 0 1px ${c}` } : undefined}>{l}</button>
            ))}
          </div>
          <p className="mt-2 text-[12px] text-ink-muted">{savedId ? "Vastgelegd. " : ""}Bezwaar: <b>{rec.objection ? label(rec.objection) : "geen"}</b>{rec.argument ? <> · argument: <b>{rec.argument === "prijs" ? "Prijs" : rec.argument === "geen" ? "Geen" : label(`kenmerk:${rec.argument}`)}</b></> : null}</p>
          {tune && (
            <div className="mt-3 space-y-3 text-[13.5px]">
              <div><div className="mb-1 font-semibold">Belangrijkste bezwaar</div>
                <div className="flex flex-wrap gap-1.5">{[...new Set([...used, "prijs", "loyaliteit", "nadenken"])].slice(0, 7).map((k) => <Pick key={k} on={rec.objection === k} onClick={() => setRec({ ...rec, objection: k })}>{label(k)}</Pick>)}</div></div>
              <div><div className="mb-1 font-semibold">Argument dat je gebruikte</div>
                <div className="flex flex-wrap gap-1.5">{[...(data?.points || []), "prijs", "geen"].map((k: string) => <Pick key={k} on={rec.argument === k} onClick={() => (savedId ? save({ argument: k }) : setRec({ ...rec, argument: k }))}>{k === "prijs" ? "Prijs" : k === "geen" ? "Geen" : label(`kenmerk:${k}`)}</Pick>)}</div></div>
              {savedId && <p className="text-[12px] text-ink-muted">Het bezwaar staat al vast; afloop en argument kun je nog wijzigen.</p>}
            </div>
          )}
          <p className="mt-2 text-[12px] text-ink-muted">Alleen situatie, koopstijl, bezwaar, argument en afloop. Geen naam, offerte of andere klantgegevens.{me ? ` Telt mee in jouw voortgang (${me}).` : ""}</p>
        </Card>
        <Card className="p-5">
          <div className="mb-1 flex items-center gap-2 text-[15px] font-extrabold"><FileText className="h-5 w-5 text-ink-faint" /> Klantvergelijking (A4)</div>
          <p className="mb-3 text-[12px] text-ink-muted">Eén pagina in klanttaal: wat de klant belangrijk vindt, en hoe dat bij Vetera en {ctx.market ? "de meeste verzekeraars" : "de huidige verzekeraar"} geregeld is. Alleen gecontroleerde gegevens; eerlijk waar de ander ruimer is.</p>
          <Button variant="secondary" icon={<Printer className="h-4 w-4" />} onClick={() => window.open(sheetUrl, "_blank")}>Openen en opslaan als pdf</Button>
        </Card>
      </div>
      <Card className="p-5">
        <div className="mb-2 flex items-center justify-between gap-2">
          <div className="text-[15px] font-extrabold">Vervolgmail</div>
          {showMail ? <div className="flex gap-2">
            {ai.allowed && ctx.pid ? <Button size="sm" variant="ghost" icon={<Sparkles className="h-3.5 w-3.5" />} loading={ai.busy} onClick={() => ai.start({ provider_id: ctx.pid, vehicle: ctx.vehicle, keys: data?.points || [], draft: mail })}>Vriendelijker (AI)</Button> : null}
            <Button size="sm" variant="primary" icon={<Copy className="h-3.5 w-3.5" />} onClick={copy}>Kopiëren</Button>
          </div> : <Button size="sm" variant="secondary" icon={<FileText className="h-3.5 w-3.5" />} onClick={() => setShowMail(true)}>Mail maken</Button>}
        </div>
        {!showMail ? <p className="text-[13.5px] text-ink-muted">Een feitelijke mail met wat de klant belangrijk vond, klaar om te kopiëren. De naam van de klant vul je pas in je mailprogramma in.</p> : <div className="vi-in">
        <div className="mb-2 flex flex-wrap items-center gap-2">
          <input value={adv} onChange={(e) => setAdv(e.target.value)} placeholder="Jouw naam" aria-label="Jouw naam" className="h-9 w-[180px] rounded-[10px] border-0 bg-surface px-3 text-[13.5px] ring-1 ring-line" />
          <span className="text-[12px] text-ink-muted">‘{"{naam}"}’ vul je pas in je mailprogramma in.</span>
        </div>
        <label className="mb-2 flex items-center gap-2 text-[12px] font-semibold"><input type="checkbox" checked={attach} onChange={(e) => toggleAttach(e.target.checked)} /> Klantvergelijking als bijlage noemen</label>
        <textarea value={mail} onChange={(e) => setMail(e.target.value)} rows={14} aria-label="Vervolgmail" className="w-full rounded-[12px] border-0 bg-surface p-3 text-[13.5px] leading-relaxed ring-1 ring-line focus:outline-none focus:ring-2 focus:ring-[#00866f]" />
        {warn.length > 0 ? (
          <div className="mt-2 space-y-1">{warn.map((w, i) => <div key={i} className="flex gap-1.5 text-[12px] font-semibold text-ink-soft"><AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />{w.match ? <>‘{w.match}’: </> : null}{w.why}</div>)}</div>
        ) : <div className="mt-2 flex items-center gap-1.5 text-[12px] font-semibold text-ink-muted"><Check className="h-3.5 w-3.5" /> Toon gecontroleerd: feitelijk, zonder garanties of negatieve uitspraken</div>}
        {data && <p className="mt-2 text-[12px] text-ink-muted">{data.note}</p>}
        </div>}
      </Card>
      {ai.dialog}
    </div>
  );
}

function Pick({ on, onClick, children }: { on: boolean; onClick: () => void; children: React.ReactNode }) {
  return <button onClick={onClick} className={cn("rounded-full px-3 py-1 text-[12px] font-semibold ring-1", on ? "bg-ink text-white ring-ink" : "bg-white ring-line hover:bg-surface")}>{children}</button>;
}
