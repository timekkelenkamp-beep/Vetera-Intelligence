import * as React from "react";
import { useSearchParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { toast } from "sonner";
import { MessageCircle, Search, ShieldCheck, Lightbulb, Scale, Flag, Copy, Sparkles, Check, AlertTriangle, Printer, ArrowRight, HelpCircle, Calculator, BookOpen, Smartphone, ChevronDown, Quote, FileText, Compass, Star, Target, ListChecks, Heart, RotateCcw, Hand, Pencil, SkipForward, CornerDownLeft } from "lucide-react";
import { api } from "@/lib/api";
import { cn } from "@/lib/utils";
import { ProviderLogo, SourceRef } from "@/components/common";
import { useMyName } from "@/lib/role";
import { TalkCard } from "./Home";
import { VehicleIcon, VEHICLE_LABEL } from "@/components/VehicleIcon";
import { useAiAction } from "@/components/AiAction";
import { Button, Card, Loading, PageHeader, Segmented } from "@/components/ui/primitives";

type Answers = Record<string, string>;
const PHASES = [
  { key: "opening", label: "Opening", icon: MessageCircle },
  { key: "ontdekken", label: "Ontdekken", icon: Search },
  { key: "vergelijken", label: "Vergelijken", icon: Scale },
  { key: "bezwaren", label: "Bezwaren", icon: ShieldCheck },
  { key: "afsluiten", label: "Afsluiten", icon: Flag },
];
const VERDICT: Record<string, { label: string; color: string }> = {
  vetera: { label: "Vetera ruimer", color: "#00775f" }, concurrent: { label: "elders ruimer", color: "#c0332b" },
  gelijk: { label: "gelijk", color: "#6f6c88" }, anders: { label: "anders geregeld", color: "#2a78d6" }, onbekend: { label: "onbekend", color: "#9a6300" },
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
  const firstPid = React.useRef(true);
  React.useEffect(() => { if (firstPid.current) { firstPid.current = false; return; } setObjKey(null); setUsed([]); }, [pid]);
  React.useEffect(() => {
    if (!sit) return;
    try { sessionStorage.setItem(CONV_KEY, JSON.stringify({ s: sit, t: Date.now(), answers, asked, flags, said, skipped, used })); } catch { /* geen opslag: niets aan de hand */ }
  }, [sit, answers, asked, flags, said, skipped, used]);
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

  const clearConv = () => { setAnswers({}); setAsked([]); setFlags([]); setUsed([]); setSaid([]); setSkipped([]); setObjKey(null); try { sessionStorage.removeItem(CONV_KEY); } catch { /* */ } };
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
      } else if (e.key === "?") { e.preventDefault(); toast("Sneltoetsen", { description: SHORTCUTS, duration: 9000 }); }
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
          {!meta.data ? <Loading /> : (
            <div className={cn("grid gap-2", phone ? "grid-cols-1" : "grid-cols-1 sm:grid-cols-2 lg:grid-cols-3")}>
              {meta.data.situations.map((s: any, i: number) => (
                <button key={s.key} onClick={() => start(s.key)} title={s.goal}
                  className="flex items-start gap-3 rounded-[14px] bg-white px-3 py-3 text-left shadow-soft ring-1 ring-line transition-all hover:-translate-y-[1px] hover:shadow-lift">
                  <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-surface text-[12px] font-bold text-ink-muted">{i + 1}</span>
                  <span className="min-w-0">
                    <span className="block text-[14.5px] font-bold">{s.label}</span>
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
    ? <Banner color="#2a78d6" icon={<Hand className="h-4 w-4" />}>Geen verkoopgesprek: luister, vat samen, los op of zet door. Niet gaan verkopen.</Banner>
    : S?.sensitive ? <Banner color="#a14fd6" icon={<Heart className="h-4 w-4" />}>Gevoelig gesprek: geen verkoopdruk, geen ‘vandaag’, geen korting. De klant bepaalt het tempo.</Banner> : null;
  const label = (xs: any[] | undefined, k: string) => xs?.find((x: any) => x.key === k)?.label;
  const title = `${S?.short || "Gesprek"}${prov ? ` · klant zit bij ${prov.name}` : S && S.competitor !== "geen" ? " · huidige verzekeraar onbekend" : ""}`;

  return (
    <div className={cn("mx-auto", phone ? "max-w-[520px] text-[15px]" : "max-w-[1240px]")}>
      {phone ? (
        <div className="mb-3 flex items-center justify-between">
          <h1 className="text-[18px] font-extrabold">{S?.short || "Gesprek"}</h1>
          <button onClick={reset} className="text-[13px] font-semibold text-accent">Nieuw gesprek</button>
        </div>
      ) : (
        <div className="mb-3 flex flex-wrap items-center gap-x-4 gap-y-2">
          <div className="min-w-0">
            <h1 className="text-[22px] font-extrabold leading-tight tracking-tight">{title}</h1>
            {S?.goal && <p className="text-[13px] text-ink-muted">{S.goal}</p>}
          </div>
          <div className="ml-auto flex flex-wrap gap-2">{actions}</div>
        </div>
      )}

      {/* Klantregel: wat je weet in één regel; ‘Wijzig’ toont alle keuzes */}
      <Card className="mb-3 p-3">
        <div className="flex flex-wrap items-center gap-1.5">
          <Tag>{S?.label}</Tag>
          <Tag>{prov ? <><ProviderLogo name={prov.name} logoUrl={prov.logo} size={18} id={prov.id} />{prov.name}</> : S?.competitor === "geen" ? "vergelijk met de markt" : "verzekeraar onbekend"}</Tag>
          <Tag><VehicleIcon kind={vehicle} className="h-3.5 w-3.5" />{VEHICLE_LABEL[vehicle]}</Tag>
          {style && <Tag color="#7b5cf0">{label(meta.data?.styles, style)}</Tag>}
          {profile && <Tag color="#2a78d6">{prof?.label}</Tag>}
          {derived.persona && <Tag color="#00866f">{label(personas.data, derived.persona) || derived.persona}</Tag>}
          {top.length > 0 && <Tag color="#e0a800"><Star className="h-3 w-3" />{prioLabels.join(" · ")}</Tag>}
          {derived.suggest.style && <Suggest color="#7b5cf0" onClick={() => set({ st: derived.suggest.style })}>Koopstijl {label(meta.data?.styles, derived.suggest.style)}?</Suggest>}
          {derived.suggest.profile && <Suggest color="#2a78d6" onClick={() => set({ pf: derived.suggest.profile })}>{label(meta.data?.profiles, derived.suggest.profile)}?</Suggest>}
          {derived.suggest.situation && <Suggest color="#f2994a" onClick={() => set({ s: derived.suggest.situation })}>Situatie: {label(meta.data?.situations, derived.suggest.situation)}?</Suggest>}
          <button onClick={() => setEdit(!edit)} aria-expanded={edit} className="ml-auto flex items-center gap-1 rounded-full px-2.5 py-1 text-[12.5px] font-bold text-accent hover:bg-surface">
            <Pencil className="h-3.5 w-3.5" />{edit ? "Klaar" : "Wijzig"}
          </button>
        </div>
        {edit && (
          <div className="mt-3 border-t border-line pt-3">
            <div className="flex flex-wrap items-center gap-3">
              <select aria-label="Situatie" value={sit} onChange={(e) => set({ s: e.target.value })} className="h-10 rounded-[12px] border-0 bg-surface px-3 text-[14px] font-semibold ring-1 ring-line">
                {(meta.data?.situations || []).map((s: any) => <option key={s.key} value={s.key}>{s.label}</option>)}
              </select>
              <select aria-label="Huidige verzekeraar" value={pid || ""} onChange={(e) => set({ c: e.target.value || null })}
                className="h-10 min-w-[200px] rounded-[12px] border-0 bg-surface px-3 text-[14px] font-semibold ring-1 ring-line">
                <option value="">{S?.competitor === "geen" ? "Geen verzekeraar: vergelijk met de markt" : "Huidige verzekeraar: onbekend / geen"}</option>
                {(provs.data || []).map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
              </select>
              {vehicleSeg}
            </div>
            <ChipRow label="Koopstijl" items={meta.data?.styles || []} value={style} onPick={(k) => set({ st: style === k ? null : k })} color="#7b5cf0" suggest={derived.suggest.style} />
            <ChipRow label="Klant" items={meta.data?.profiles || []} value={profile} color="#2a78d6" suggest={derived.suggest.profile}
              onPick={(k) => { const p = meta.data.profiles.find((x: any) => x.key === k); set({ pf: profile === k ? null : k, ...(p?.vehicle && profile !== k ? { v: p.vehicle } : {}) }); }} />
            <ChipRow label="Klanttype" items={(personas.data || []).map((p: any) => ({ ...p, signal: p.hint }))} value={derived.persona} color="#00866f"
              onPick={(k) => set({ k: params.get("k") === k ? null : k })} note={derived.persona && !params.get("k") ? "uit antwoorden" : undefined} />
          </div>
        )}
        <SaysBar pid={pid} inputRef={saysRef} onMatch={(r) => { onSignals(r.signals); if (r.provider_id && r.provider_id !== pid) set({ c: String(r.provider_id) }); if (r.keys[0]) openObjection(r.keys[0]); }} />
      </Card>
      {coachNotice}

      <nav className="mb-3 grid grid-cols-5 gap-1 rounded-[16px] bg-surface p-1" aria-label="Fasen van het gesprek">
        {PHASES.map((p, i) => (
          <button key={p.key} onClick={() => set({ fase: p.key })} aria-current={phase === p.key ? "step" : undefined} title={`${p.label} (toets ${i + 1})`}
            className={cn("flex items-center justify-center gap-2 rounded-[12px] px-2 py-2.5 text-[13px] font-bold transition-colors", phase === p.key ? "bg-white text-ink shadow-soft" : "text-ink-muted hover:text-ink")}>
            <span className={cn("flex h-5 w-5 items-center justify-center rounded-full text-[11px]", phase === p.key ? "bg-[#00866f] text-white" : "bg-white text-ink-faint")}>{i + 1}</span>
            <span className={phone ? "hidden" : "hidden sm:inline"}>{p.label}</span>
          </button>
        ))}
      </nav>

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
            flags={flags} phase={phase} compact={phone} goto={(f) => set({ fase: f })} step={step} />
        </div>
      </div>
      {!phone && <p className="mt-4 text-[12px] text-ink-faint">Sneltoetsen: <kbd className="rounded bg-surface px-1">?</kbd> overzicht · <kbd className="rounded bg-surface px-1">←</kbd><kbd className="rounded bg-surface px-1">→</kbd> stappen · <kbd className="rounded bg-surface px-1">/</kbd> ‘De klant zegt’ · <kbd className="rounded bg-surface px-1">S</kbd> samenvatting kopiëren</p>}
      <p className="mt-2 flex items-center gap-1.5 text-[12px] text-ink-muted"><ShieldCheck className="h-3.5 w-3.5 shrink-0" /> Vangrails: alleen beweringen met bron · onbekend = uitzoeken, nooit ‘niet verzekerd’ · eerlijk zijn waar een ander ruimer is · acceptatie nooit beloven · geen klant- of offertegegevens vastleggen · de polisvoorwaarden zijn leidend.</p>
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
const SHORTCUTS = "1–5 of ←/→: stap · B: bezwaren · /: ‘De klant zegt’ · S: samenvatting kopiëren · Bij één vraag tegelijk: 1–9 antwoord, Enter verder, N overslaan";

function Tag({ color, children }: { color?: string; children: React.ReactNode }) {
  return <span className={cn("flex items-center gap-1 rounded-full px-2.5 py-1 text-[12.5px] font-semibold", !color && "bg-surface")} style={color ? tint(color, 13) : undefined}>{children}</span>;
}
function Suggest({ color, onClick, children }: { color: string; onClick: () => void; children: React.ReactNode }) {
  return <button onClick={onClick} title="Komt uit een antwoord van de klant: klik om over te nemen" className="rounded-full bg-white px-2.5 py-1 text-[12.5px] font-semibold ring-1 ring-line hover:bg-surface" style={{ boxShadow: `0 0 0 2px ${color}` }}>{children}</button>;
}

/** Eén zin om nu te zeggen: de opening, het volgende sterke punt, de afsluitvraag. */
function SayNow({ phase, plan, ctx, cname, goto }: { phase: string; plan: any; ctx: any; cname: string; goto: (f: string) => void }) {
  const [i, setI] = React.useState(0);
  React.useEffect(() => setI(0), [phase, ctx.pid, ctx.top]);
  const cmp = useCompare(ctx, phase === "vergelijken");
  const close = useClosing(ctx, phase === "afsluiten");
  let lines: string[] = [], nextLabel = "", nextPhase = "";
  if (phase === "opening" && plan) { lines = [plan.opening]; nextLabel = "Gezegd: naar de vragen"; nextPhase = "ontdekken"; }
  else if (phase === "vergelijken" && cmp.data) {
    const { pro, con } = rankPoints(ctx, cmp.data);
    const name = ctx.market ? "de meeste verzekeraars" : cname;
    lines = pro.slice(0, 3).map((x: any) => `${x.impact ? `${x.impact} ` : ""}Bij Vetera: ${x.vetera}; bij ${name}: ${x.other}.`.replace(/\.\./g, "."));
    if (con[0]) lines.push(`Eerlijk is eerlijk: bij ${name} is ${con[0].feature.toLowerCase()} ruimer (${con[0].other}; bij Vetera ${con[0].vetera}).`);
    nextLabel = "Naar afsluiten"; nextPhase = "afsluiten";
  } else if (phase === "afsluiten" && close.data) lines = close.data.suggestions;
  if (!lines.length) return null;
  const k = Math.min(i, lines.length - 1);
  const last = k >= lines.length - 1;
  return (
    <div className="sticky top-2 z-20 mb-4 flex flex-wrap items-center gap-3 rounded-[16px] px-4 py-3 shadow-lift ring-1 ring-[#00866f]/30" style={{ background: "color-mix(in srgb, #00866f 9%, var(--mix-base))" }} role="status" aria-label="Zeg nu">
      <span className="shrink-0 rounded-full bg-[#00866f] px-2.5 py-0.5 text-[11.5px] font-extrabold uppercase tracking-wide text-white">Zeg nu</span>
      <p className="min-w-0 flex-1 text-[15px] font-semibold leading-snug">“{lines[k]}”</p>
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
  return <div className="mb-4 flex items-center gap-2 rounded-[14px] px-4 py-3 text-[14px] font-bold" style={tint(color, 12)}>{icon}{children}</div>;
}

function ChipRow({ label, items, value, onPick, color, suggest, note }: { label: string; items: any[]; value: string; onPick: (k: string) => void; color: string; suggest?: string; note?: string }) {
  if (!items.length) return null;
  return (
    <div className="mt-3 flex flex-wrap items-center gap-1.5">
      <span className="w-[74px] shrink-0 text-[12px] font-bold uppercase tracking-wide text-ink-faint">{label}</span>
      {items.map((p) => (
        <button key={p.key} title={p.signal || p.hint} onClick={() => onPick(p.key)}
          className={cn("rounded-full px-3 py-1 text-[12.5px] font-semibold ring-1", value === p.key ? "text-white" : suggest === p.key ? "bg-white text-ink ring-2" : "bg-white text-ink-muted ring-line hover:text-ink")}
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
          className="h-11 w-full rounded-[12px] border-0 bg-[color-mix(in_srgb,#7b5cf0_7%,var(--mix-base))] pl-9 pr-3 text-[14px] ring-1 ring-[#d9d0fb] focus:outline-none focus:ring-2 focus:ring-[#7b5cf0]" />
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
          className="h-11 w-full rounded-[12px] border-0 bg-[color-mix(in_srgb,#7b5cf0_7%,var(--mix-base))] pl-9 pr-3 text-[14px] ring-1 ring-[#d9d0fb] focus:outline-none focus:ring-2 focus:ring-[#7b5cf0]" />
      </div>
      <Button variant="primary" onClick={go}>Antwoord</Button>
    </div>
  );
}

// ---------------------------------------------------------------- rode draad (zijpaneel)
const STEP_LABEL = (st: Step | null) => !st ? "" : st.kind === "q" ? `Vraag: “${st.q.open}”` : st.kind === "prio" ? "Vraag naar de top 3 van de klant"
  : st.kind === "prevent" ? `Voorkom ‘${st.p.label}’` : st.kind === "summary" ? "Vat samen" : st.kind === "trial" ? "Proefafsluiting" : "Klaar met vragen: naar vergelijken";
const PHASE_NEXT: Record<string, [string, string]> = {
  opening: ["Spreek de agenda af en ga naar de vragen", "ontdekken"], vergelijken: ["Noem de sterke punten, eerlijk het zwakke, dan afsluiten", "afsluiten"],
  bezwaren: ["Erken, vraag door, onderbouw, en ga terug naar vergelijken", "vergelijken"], afsluiten: ["Vraag om de volgende stap en leg de afloop vast", ""],
};

function RodeDraad({ meta, plan, disc, answers, top, prevents, asked, setAsked, flags, phase, compact, goto, step }: { meta: any; plan: any; disc: any; answers: Answers; top: string[]; prevents: string[]; asked: string[]; setAsked: (a: string[]) => void; flags: any[]; phase: string; compact?: boolean; goto: (f: string) => void; step: Step | null }) {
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
  const nxt = phase === "ontdekken" ? [STEP_LABEL(step), step?.kind === "done" ? "vergelijken" : ""] : PHASE_NEXT[phase] || ["", ""];
  const head = "mb-1 flex items-center gap-1.5 text-[11.5px] font-bold uppercase tracking-wide text-ink-faint";
  return (
    <Card className={cn("p-4", !compact && "xl:sticky xl:top-4")}>
      <button onClick={() => setOpen(!open)} className="flex w-full items-center justify-between text-left" aria-expanded={open}>
        <span className="flex items-center gap-2 text-[14px] font-extrabold"><Compass className="h-4 w-4 text-[#f2994a]" /> Rode draad</span>
        <span className="text-[12px] font-semibold text-ink-muted">{known}/{layers.length} lagen · top {prios.length}/3<ChevronDown className={cn("ml-1 inline h-3.5 w-3.5 transition-transform", open && "rotate-180")} /></span>
      </button>
      {open && (
        <div className="mt-3 space-y-3 text-[13px]">
          {nxt[0] && (
            <div className="rounded-[12px] bg-surface p-2.5">
              <div className={head}><ArrowRight className="h-3.5 w-3.5" /> Nu</div>
              <div className="font-semibold">{nxt[0]}</div>
              {nxt[1] && <button onClick={() => goto(nxt[1])} className="mt-1 text-[12.5px] font-bold text-accent hover:underline">Naar {PHASES.find((p) => p.key === nxt[1])?.label.toLowerCase()} →</button>}
            </div>
          )}
          <div>
            <div className={head}><Star className="h-3.5 w-3.5" /> Top 3 van de klant</div>
            {prios.length ? <ol className="space-y-0.5">{prios.map((p: any, i: number) => <li key={p.key} className="flex gap-2 font-semibold"><span className="text-[#f2994a]">{i + 1}.</span>{p.label}</li>)}</ol>
              : <button onClick={() => goto("ontdekken")} className="text-left text-ink-muted hover:text-ink">Nog niet gevraagd</button>}
          </div>
          {firstPrev && !more && (
            <div className="flex gap-2">
              <input type="checkbox" aria-label={`Gevraagd: ${firstPrev.label}`} className="mt-0.5" checked={false} onChange={() => setAsked([...asked, firstPrev.key])} />
              <span><b>Bezwaar vóór zijn: {firstPrev.label}</b><br /><span className="text-ink-muted">“{firstPrev.q}”</span></span>
            </div>
          )}
          {flags.length > 0 && <div className="space-y-1">{flags.map((f) => <div key={f.key} className="flex gap-1.5 rounded-[10px] p-2 text-[12.5px]" style={tint("#7b5cf0", 9)}><Lightbulb className="mt-0.5 h-3.5 w-3.5 shrink-0" />{f.text}</div>)}</div>}
          {more && (
            <>
              <div>
                <div className={head}><ListChecks className="h-3.5 w-3.5" /> Situatieprofiel</div>
                <ul className="space-y-1.5">
                  {layers.map((l) => (
                    <li key={l.k}>
                      <div className="flex items-center justify-between gap-2"><span className={cn("font-semibold", !l.done && "text-ink-muted")}>{l.label}</span><span className="tabular text-[11.5px] text-ink-faint">{l.done}/{l.total}</span></div>
                      <div className="mt-0.5 h-1.5 overflow-hidden rounded-full bg-surface"><div className="h-full rounded-full bg-[#00866f]" style={{ width: `${(100 * l.done) / l.total}%` }} /></div>
                      {!l.done && l.next && <div className="mt-0.5 text-[11.5px] text-ink-muted">Nog vragen: “{l.next.q}”</div>}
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
                <div className="rounded-[10px] p-2.5 text-[12.5px]" style={tint("#c0332b", 8)}><b>Noem zelf, vroeg:</b> {plan.early_honest.map((x: any) => x.feature.toLowerCase()).join(", ")}. Zo komt het later niet als verrassing.</div>
              )}
              {plan.trial_close && (phase === "ontdekken" || phase === "vergelijken") && <div className="rounded-[10px] bg-surface p-2.5 text-[12.5px]"><b>Proefafsluiting:</b> “{plan.trial_close}”</div>}
            </>
          )}
          <button onClick={() => setMore(!more)} className="text-[12.5px] font-semibold text-accent hover:underline" aria-expanded={more}>{more ? "Minder" : "Meer: profiel, alle bezwaren, eerlijke punten"}</button>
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
        <div key={p.key} className="flex flex-wrap items-start gap-2 rounded-[12px] px-3 py-2.5 text-[13.5px]" style={tint("#f2994a", 11)}>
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
  if (!plan) return <Loading />;
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[1.3fr_1fr]">
        <Card className="p-5">
          <div className="mb-2 text-[12px] font-bold uppercase tracking-wide text-ink-faint">Spreek eerst af hoe het gesprek gaat</div>
          <div className="flex flex-wrap items-center gap-1.5 text-[12.5px]">
            <span className="font-bold text-ink-muted">Agenda:</span>
            {plan.agenda.map((a: string, i: number) => <span key={a} className="flex items-center gap-1">{i > 0 && <ArrowRight className="h-3 w-3 text-ink-faint" />}<span className="rounded-full bg-surface px-2 py-0.5 font-semibold">{a}</span></span>)}
          </div>
          {plan.situation.sales && <div className="mt-3 rounded-[12px] p-3 text-[13px]" style={tint("#f2994a", 10)}><b>Vraagt de klant meteen naar de prijs?</b> “{PARK}”</div>}
          <div className="mt-3 rounded-[12px] bg-surface p-3 text-[13px] text-ink-soft"><b>Waarom zo?</b> Met een korte afspraak vooraf (wat we bespreken, en dat je eerlijk zegt als iets niet past) leid jij het gesprek. Wie eerst vraagt, weet welke punten voor deze klant tellen.</div>
        </Card>
        <div className="space-y-4">
          {plan.style ? (
            <Card className="p-5">
              <div className="mb-1 text-[12px] font-bold uppercase tracking-wide text-ink-faint">Koopstijl: {plan.style.label}</div>
              <ul className="space-y-1 text-[13.5px]">{plan.style.how.map((h: string) => <li key={h} className="flex gap-2"><Check className="mt-0.5 h-4 w-4 shrink-0 text-[#00866f]" />{h}</li>)}</ul>
              <p className="mt-2 rounded-[10px] bg-surface p-2.5 text-[13px] italic">“{plan.style.do}”</p>
              <p className="mt-2 text-[12.5px] text-[#c0332b]"><b>Niet:</b> {plan.style.dont}</p>
            </Card>
          ) : <Card className="p-4 text-[13px] text-ink-muted"><b className="text-ink">Koopstijl nog niet bekend.</b> Kies hem bovenaan zodra je hem herkent, of typ wat de klant zegt: de coach herkent signalen als ‘wat kost het?’ of ‘waar staat dat precies?’.</Card>}
          {plan.profile && <Card className="p-4"><div className="mb-1 text-[12px] font-bold uppercase tracking-wide text-ink-faint">{plan.profile.label}</div><ul className="space-y-1 text-[13px]">{plan.profile.tips.map((t: string) => <li key={t} className="flex gap-2"><Lightbulb className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#e0a800]" />{t}</li>)}</ul></Card>}
        </div>
      </div>
      <PreventHints items={plan.prevent} phase="opening" asked={asked} setAsked={setAsked} />
      {data && <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Card className="p-5">
          <div className="mb-2 text-[12px] font-bold uppercase tracking-wide text-ink-faint">In je achterhoofd {ctx.market ? "(tegenover de meeste verzekeraars)" : `(tegenover ${cname})`}</div>
          <div className="space-y-2 text-[13.5px]">
            {data.strengths.map((s: any) => <div key={s.feature} className="flex gap-2"><Check className="mt-0.5 h-4 w-4 shrink-0 text-[#00866f]" /><span><b>{s.feature}:</b> Vetera {s.vetera}; {ctx.market ? "" : `${cname} `}{s.other}</span></div>)}
            {!data.strengths.length && <p className="text-ink-muted">Nog geen aantoonbaar voordeel van Vetera vastgelegd.</p>}
          </div>
        </Card>
        <Card className="p-5">
          <div className="mb-2 text-[12px] font-bold uppercase tracking-wide text-ink-faint">Verwachtingen managen</div>
          {plan.early_honest.length ? plan.early_honest.map((x: any) => <p key={x.feature} className="mb-2 rounded-[10px] p-2.5 text-[13px]" style={tint("#c0332b", 8)}>“{x.say}”</p>)
            : data.honest ? <p className="rounded-[10px] p-2.5 text-[13px]" style={tint("#c0332b", 8)}><b>Eerlijk punt:</b> {data.honest.feature}: {ctx.market ? "" : `bij ${cname} `}{data.honest.other}, bij Vetera {data.honest.vetera}. Noem het als het voor de klant telt.</p>
              : <p className="text-[13px] text-ink-muted">Geen punt bekend waar een ander aantoonbaar ruimer is.</p>}
          <ul className="mt-2 space-y-1 text-[12.5px] text-ink-muted">{plan.donts.map((d: string) => <li key={d} className="flex gap-1.5"><AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#9a6300]" />{d}</li>)}</ul>
        </Card>
      </div>}
    </div>
  );
}

// ---------------------------------------------------------------- 2. ontdekken
function Technique({ t }: { t: any }) {
  const [open, setOpen] = React.useState(false);
  return (
    <Card className="p-4">
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-[13px] font-extrabold">{t.title}</span>
        {t.phases.map((p: any, i: number) => (
          <span key={p.key} className="flex items-center gap-1 text-[12.5px]" title={p.how}>
            {i > 0 && <ArrowRight className="h-3 w-3 text-ink-faint" />}
            <span className="rounded-full px-2 py-0.5 font-bold" style={tint(SPIN_COLOR[p.key])}>{p.label}</span>
          </span>
        ))}
        <button onClick={() => setOpen(!open)} className="ml-auto flex items-center gap-1 text-[12.5px] font-semibold text-accent" aria-expanded={open}>
          {open ? "Minder" : "Zo stel je goede vragen"}<ChevronDown className={cn("h-3.5 w-3.5 transition-transform", open && "rotate-180")} />
        </button>
      </div>
      {open && (
        <ul className="mt-3 grid grid-cols-1 gap-2 md:grid-cols-2">
          {t.rules.map((r: any) => (
            <li key={r.rule} className="rounded-[12px] bg-surface px-3 py-2 text-[13px]"><b>{r.rule}.</b> <span className="text-ink-soft">{r.how}</span></li>
          ))}
        </ul>
      )}
    </Card>
  );
}

const SPIN_COLOR: Record<string, string> = { situatie: "#2a78d6", doorvragen: "#7b5cf0", implicatie: "#e8544e", nut: "#00866f" };

function Facts({ q, onObjection }: { q: any; onObjection?: (k: string) => void }) {
  if (!q.facts.length) return null;
  return (
    <div className="mt-1.5 flex flex-wrap gap-1.5">
      {q.facts.map((f: any) => (
        <button key={f.key} onClick={() => onObjection?.(`kenmerk:${f.key}`)} className="rounded-full px-2 py-0.5 text-[11.5px] font-semibold hover:underline" style={tint(VERDICT[f.verdict].color, 10)}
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
          className={cn("rounded-[10px] px-3 py-1.5 text-[13px] font-semibold ring-1", a === o.value ? "bg-ink text-white ring-ink" : "bg-white ring-line hover:bg-surface")}>
          {numbered && i < 9 && <span className={cn("mr-1.5 text-[11px] font-bold", a === o.value ? "opacity-70" : "text-ink-faint")}>{i + 1}</span>}{o.label}</button>
      ))}
    </div>
  );
}

function SpinLine({ k, label, text, strong }: { k: string; label: string; text: string; strong?: boolean }) {
  return (
    <div className="flex gap-2.5">
      <span className="mt-0.5 h-fit w-[86px] shrink-0 rounded-full px-2 py-0.5 text-center text-[11px] font-bold" style={tint(SPIN_COLOR[k])}>{label}</span>
      <span className={cn("text-[14px] leading-relaxed", strong ? "font-bold" : "text-ink-soft")}>“{text}”</span>
    </div>
  );
}

function OptionNote({ q, a }: { q: any; a?: string }) {
  const o = q.options.find((x: any) => x.value === a);
  return o?.note ? <div className="mt-2 flex gap-1.5 text-[12.5px] font-semibold text-[#9a6300]"><AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />{o.note}</div> : null;
}

function CoreQuestion({ q, a, onPick, onObjection, showTip, numbered }: { q: any; a?: string; onPick: (v: string) => void; onObjection?: (k: string) => void; showTip: boolean; numbered?: boolean }) {
  const opt = q.options.find((o: any) => o.value === a);
  const tag = q.tag === "kans" ? { t: "kans", c: "#00775f" } : q.tag === "risico" ? { t: "let op", c: "#c0332b" } : null;
  return (
    <Card className={cn("p-4", opt && opt.relevant === false && "opacity-60")}>
      <div className="mb-2 flex items-center gap-2">
        {q.focus && <span className="shrink-0 whitespace-nowrap rounded-full px-2 py-0.5 text-[11px] font-bold uppercase" style={tint("#f2994a")}>situatie</span>}
        {q.priority && <span className="shrink-0 whitespace-nowrap rounded-full px-2 py-0.5 text-[11px] font-bold uppercase" style={tint("#e0a800")}>top 3</span>}
        {tag && <span className="shrink-0 whitespace-nowrap rounded-full px-2 py-0.5 text-[11px] font-bold uppercase" style={tint(tag.c)}>{tag.t}</span>}
        {showTip && tag && <span className="text-[12.5px] text-ink-muted">{q.tip}</span>}
      </div>
      <div className="space-y-2">
        <SpinLine k="situatie" label="Open vraag" text={q.open} strong />
        <SpinLine k="doorvragen" label="Doorvragen" text={q.probe} />
      </div>
      <div className="mt-3 rounded-[12px] bg-surface p-3">
        <div className="mb-1.5 text-[12.5px] font-semibold text-ink-muted">Wat hoor je? <span className="font-normal">(of vraag: “{q.q}”)</span></div>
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
          <div className="text-[14px] font-semibold">“{q.open}”</div>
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
      <div className="mb-1 flex items-center gap-2 text-[15px] font-extrabold"><Target className="h-5 w-5 text-[#e0a800]" /> Wat vindt de klant het belangrijkst?</div>
      <p className="mb-2 text-[13.5px]">“Als u drie dingen mag noemen die uw verzekering echt goed moet regelen: welke zijn dat?”</p>
      <div className="flex flex-wrap gap-1.5">
        {meta.priorities.map((p: any, n: number) => {
          const i = top.indexOf(p.key);
          return (
            <button key={p.key} onClick={() => toggle(p.key)} aria-pressed={i >= 0}
              className={cn("rounded-full px-3 py-1 text-[12.5px] font-semibold ring-1", i >= 0 ? "bg-[#e0a800] text-ink ring-[#e0a800]" : suggest.includes(p.key) ? "bg-white ring-2 ring-[#e0a800]" : "bg-white text-ink-muted ring-line hover:text-ink")}>
              {numbered && i < 0 && n < 9 && <span className="mr-1.5 text-[11px] font-bold text-ink-faint">{n + 1}</span>}{i >= 0 ? `${i + 1}. ` : ""}{p.label}{suggest.includes(p.key) && i < 0 ? " · uit antwoord" : ""}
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
              {p.note && <span className="block pl-3 text-[12px] text-[#9a6300]">{p.note}</span>}
            </div>
          ))}
          {why === 0 && <button onClick={() => setWhy(1)} className="text-[12.5px] font-semibold text-accent hover:underline">Volgende doorvraag tonen</button>}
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
        <div className="mb-1 flex flex-wrap items-center justify-between gap-2 text-[13px] text-ink-muted">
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
  const keyHint = (k: string) => <kbd className="ml-1 rounded bg-surface px-1 text-[11px] font-bold text-ink-muted">{k}</kbd>;
  const bar = (primary: string, opts: { skip?: boolean } = {}) => (
    <div className="mt-4 flex flex-wrap items-center gap-2">
      <Button variant="primary" onClick={advance}>{primary} <CornerDownLeft className="h-4 w-4 opacity-70" /></Button>
      {opts.skip !== false && <Button variant="ghost" icon={<SkipForward className="h-4 w-4" />} onClick={skipNow}>Overslaan{keyHint("N")}</Button>}
    </div>
  );
  return (
    <div className="space-y-3">
      {!cur ? <Loading /> : cur.kind === "q" ? (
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
        <Card className="p-5" style={tint("#f2994a", 9)}>
          <div className="mb-1 flex items-center gap-2 text-[12px] font-bold uppercase tracking-wide"><ShieldCheck className="h-4 w-4" /> Voorkom later ‘{cur.p.label}’</div>
          <p className="text-[16px] font-semibold leading-relaxed">“{cur.p.q}”</p>
          <p className="mt-1 text-[12.5px] opacity-80">{cur.p.why}</p>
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
          <p className="mt-1 text-[12.5px]">Twijfelt de klant? Vraag waarover, en ga daar eerst op in.</p>
          {bar("Verder", { skip: false })}
        </Card>
      ) : (
        <Card className="p-5">
          <div className="mb-1 flex items-center gap-2 text-[15px] font-extrabold"><Check className="h-5 w-5 text-[#00866f]" /> Je weet genoeg om te vergelijken</div>
          {summary && <p className="text-[14.5px] text-ink-soft">“{summary}”</p>}
          <div className="mt-4 flex flex-wrap gap-2">
            <Button variant="primary" onClick={next}>Naar vergelijken <ArrowRight className="h-4 w-4" /></Button>
            <Button variant="ghost" onClick={resetSkipped}>Overgeslagen vragen alsnog</Button>
          </div>
        </Card>
      )}
      {answered.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5 text-[12.5px]">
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
      <p className="text-[13px] text-ink-muted">{data.note}</p>
      <Priorities meta={meta} top={top} toggle={togglePrio} suggest={suggestPrio} />
      <PreventHints items={mergePrevent(data.prevent, prevents, meta.prevent)} phase="ontdekken" asked={asked} setAsked={setAsked} />
      <div>
        <div className="mb-2 text-[15px] font-extrabold">Kernvragen voor dit gesprek</div>
        <p className="mb-2 text-[12.5px] text-ink-muted">Eerst wat bij deze situatie hoort, dan wat de klant belangrijk vindt en waar het verschil zit {data.market ? "met de meeste verzekeraars" : `met ${data.competitor}`}. Begin open, vraag door, en laat de klant bij een kans zelf zeggen wat het betekent.</p>
        <div className={cn("grid gap-3", !phone && "lg:grid-cols-2")}>
          {core.map((q: any) => <CoreQuestion key={q.key} q={q} a={answers[q.key]} onPick={pick(q.key)} onObjection={onObjection} showTip />)}
        </div>
      </div>
      {trialClose && coreDone >= Math.ceil(core.length / 2) && (
        <Card className="flex flex-wrap items-center gap-3 p-4" style={tint("#00866f", 8)}>
          <Flag className="h-5 w-5 shrink-0" />
          <div className="min-w-0 flex-1"><div className="text-[12px] font-bold uppercase tracking-wide">Proefafsluiting (halverwege)</div><p className="text-[14.5px] font-semibold">“{trialClose}”</p></div>
          <span className="text-[12px]">Twijfelt de klant? Vraag waarover, en ga daar eerst op in.</span>
        </Card>
      )}
      {Object.entries(data.layers).map(([b, label]: any) => {
        const qs = rest.filter((q: any) => q.layer === b);
        if (!qs.length) return null;
        return (
          <Card key={b} className="divide-y divide-line">
            <div className="flex items-center justify-between px-4 py-2.5 text-[13px] font-extrabold"><span>{label}</span><span className="text-[12px] font-semibold text-ink-faint">{qs.filter((q: any) => answers[q.key]).length}/{qs.length}</span></div>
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
  if (!cmp.data) return <Loading />;
  const { pro, con, rel, skip, prio: prioFeat } = rankPoints(ctx, cmp.data);
  const name = ctx.market ? "meeste verzekeraars" : cname;
  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-[13px] text-ink-muted">{ctx.market ? cmp.data.note : rel.size || skip.size || prioFeat.size ? "Gesorteerd op de top 3 en wat de klant belangrijk vindt." : "Tip: met de ontdekvragen valt weg wat voor de klant niet telt."}</span>
        {!phone && !ctx.market && <Segmented value={full ? "alles" : "klant"} onChange={(v) => setFull(v === "alles")} options={[{ value: "klant", label: "Voor deze klant" }, { value: "alles", label: "Volledige vergelijking" }]} />}
      </div>
      {full && !ctx.market ? <TalkCard pid={ctx.pid} level="" vehicle={ctx.vehicle} persona={ctx.persona} onVehicle={() => {}} inCoach /> : <>
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <PointList title="Vertel dit (sterk voor deze klant)" color="#00775f" items={pro} name={name} rel={rel} prio={prioFeat} onObjection={onObjection} empty="Geen aantoonbaar voordeel dat voor deze klant telt." />
        <PointList title="Benoem dit eerlijk, liefst zelf en vroeg" color="#c0332b" items={con} name={name} rel={rel} prio={prioFeat} onObjection={onObjection} empty={ctx.market ? "Geen punt waar de meeste verzekeraars aantoonbaar ruimer zijn." : `Geen punt waar ${name} aantoonbaar ruimer is (voor zover bekend).`} />
      </div>
      <PriceTool ctx={ctx} />
      <Card className="p-5">
        <div className="mb-1 flex items-center gap-2 text-[15px] font-extrabold"><BookOpen className="h-5 w-5 text-[#a14fd6]" /> Schadeverhalen: maak het verschil voelbaar</div>
        <p className="mb-3 text-[12.5px] text-ink-muted">{sc.data?.note}</p>
        {!sc.data ? <Loading /> : !sc.data.scenarios.length ? <p className="text-[13px] text-ink-muted">Nog te weinig bekend voor een voorbeeld.</p> : (
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            {[...sc.data.scenarios].sort((a: any, b: any) => Number(!!b.relevant) - Number(!!a.relevant)).slice(0, moreSc ? 6 : 1).map((s: any) => (
              <div key={s.key} className={cn("rounded-[14px] p-4 ring-1 ring-line", !s.relevant && "opacity-60")}>
                <div className="flex items-start justify-between gap-2">
                  <div className="text-[14.5px] font-bold">{s.title}</div>
                  <span className="shrink-0 rounded-full px-2 py-0.5 text-[11px] font-bold" style={tint(s.outcome === "vetera" ? "#00775f" : s.outcome === "concurrent" ? "#c0332b" : s.outcome === "gemengd" ? "#2a78d6" : "#6f6c88")}>{s.outcome === "vetera" ? "Vetera gunstiger" : s.outcome === "concurrent" ? `${ctx.market ? "elders" : name} gunstiger` : s.outcome === "gemengd" ? "deels gunstiger" : "geen verschil"}</span>
                </div>
                <p className="mt-1 text-[13px] italic text-ink-soft">“{s.story}”</p>
                <ul className="mt-2 space-y-1">
                  {s.rows.map((r: any) => (
                    <li key={r.feature} className="text-[12.5px]"><b>{r.feature}</b> <span style={{ color: VERDICT[r.verdict].color }}>({VERDICT[r.verdict].label})</span>: Vetera {r.vetera} · {ctx.market ? "markt" : name} {r.other}
                      {r.sources.map((x: any, i: number) => <SourceRef key={i} versionId={x.version_id} page={x.page} quote={x.quote} label={x.side === "Vetera" ? "bron V" : "bron C"} className="ml-1" />)}
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        )}
        {sc.data && sc.data.scenarios.length > 1 && <button onClick={() => setMoreSc(!moreSc)} className="mt-3 text-[12.5px] font-semibold text-accent hover:underline">{moreSc ? "Minder" : `Meer schadeverhalen (${Math.min(6, sc.data.scenarios.length) - 1})`}</button>}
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

function PointList({ title, color, items, name, rel, prio, onObjection, empty }: { title: string; color: string; items: any[]; name: string; rel: Set<string>; prio: Set<string>; onObjection: (k: string) => void; empty: string }) {
  const [all, setAll] = React.useState(false);
  return (
    <Card className="p-5">
      <div className="mb-3 text-[15px] font-extrabold" style={{ color }}>{title}</div>
      {!items.length ? <p className="text-[13px] text-ink-muted">{empty}</p> : (
        <ul className="space-y-2.5">
          {items.slice(0, all ? 12 : 3).map((x) => (
            <li key={x.key} className="text-[13.5px]">
              <div className="flex flex-wrap items-center gap-1.5 font-bold">{x.feature}
                {prio.has(x.key) && <span className="rounded-full px-1.5 text-[10.5px] font-bold" style={tint("#e0a800", 18)}>top 3</span>}
                {rel.has(x.key) && <span className="rounded-full px-1.5 text-[10.5px] font-bold" style={tint("#00775f", 14)}>telt voor klant</span>}
              </div>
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
      {items.length > 3 && <button onClick={() => setAll(!all)} className="mt-3 text-[12.5px] font-semibold text-accent hover:underline">{all ? "Alleen de belangrijkste 3" : `Alle ${Math.min(12, items.length)} tonen`}</button>}
    </Card>
  );
}

const eur0 = (n: number) => n.toLocaleString("nl-NL", { style: "currency", currency: "EUR", maximumFractionDigits: 0 });
const parse = (s: string) => { const n = Number(String(s).replace(/\./g, "").replace(",", ".")); return Number.isFinite(n) && n > 0 ? n : null; };

function PriceTool({ ctx }: { ctx: any }) {
  const { data } = useQuery({ queryKey: ["sales-price", ctx.pid, ctx.vehicle, ctx.persona, ctx.skip], queryFn: () => api.get(`/sales/price/${ctx.pid}`, { vehicle: ctx.vehicle, persona: ctx.persona || undefined, skip: ctx.skip || undefined }) });
  const [v, setV] = React.useState(""), [o, setO] = React.useState(""), [dmg, setDmg] = React.useState("2000");
  if (!data) return null;
  const pv = parse(v), po = parse(o), d = parse(dmg) || 0;
  const diff = pv != null && po != null ? pv - po : null;
  const er = data.deductible;
  const erDiff = er.vetera != null && er.other != null ? Math.min(d, er.other) - Math.min(d, er.vetera) : null;
  const other = data.market ? "elders" : data.competitor;
  return (
    <Card id="prijs" className="p-5">
      <div className="mb-1 flex items-center gap-2 text-[15px] font-extrabold"><Calculator className="h-5 w-5 text-[#f2994a]" /> Prijsbezwaar omrekenen</div>
      <p className="mb-3 text-[12.5px] text-ink-muted">Eerst de prijsladder: “Wat bedoelt u met goedkoper: wat u per maand betaalt, of wat u bij een schade zelf betaalt?” {data.note}</p>
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-[1fr_1.2fr]">
        <div className="space-y-2.5">
          <PriceInput label="Jaarpremie Vetera" value={v} onChange={setV} hint="uit je rekentool" />
          <PriceInput label={data.market ? "Jaarpremie die de klant elders zag" : `Jaarpremie ${data.competitor}`} value={o} onChange={setO} hint="zoals de klant noemt" />
          {data.profiles.avg_diff_pct != null && <p className="text-[12px] text-ink-muted">Rekenprofielen: {data.competitor} gemiddeld {Math.abs(data.profiles.avg_diff_pct).toFixed(0)}% {data.profiles.avg_diff_pct < 0 ? "goedkoper" : "duurder"} ({data.profiles.profiles} profiel(en)).</p>}
        </div>
        <div className="rounded-[14px] bg-surface p-4">
          {diff == null ? <p className="text-[13px] text-ink-muted">Vul beide jaarpremies in. Niets wordt geschat of opgeslagen.</p> : (
            <>
              <div className="text-[12px] font-semibold uppercase tracking-wide text-ink-faint">Verschil</div>
              <div className="text-[28px] font-extrabold tabular leading-tight">{diff > 0 ? `Vetera ${eur0(diff)} duurder` : diff < 0 ? `Vetera ${eur0(-diff)} goedkoper` : "Even duur"}</div>
              {diff > 0 && <div className="text-[15px] font-bold text-[#00775f]">= {eur0(diff / 12)} per maand · {eur0(diff / 52)} per week</div>}
              {erDiff != null && erDiff !== 0 && (
                <div className="mt-2 text-[13px]">Bij één schade van <input aria-label="Schadebedrag" value={dmg} onChange={(e) => setDmg(e.target.value)} className="mx-1 h-7 w-20 rounded-[8px] border-0 bg-white px-2 text-right tabular ring-1 ring-line" /> betaalt de klant aan eigen risico bij Vetera <b>{eur0(Math.abs(erDiff))} {erDiff > 0 ? "minder" : "meer"}</b> ({er.vetera_text} tegenover {er.other_text}).</div>
              )}
              {diff > 0 && data.strengths.length > 0 && (
                <div className="mt-3 text-[13px]"><b>Daarvoor krijgt de klant:</b>
                  <ul className="mt-1 list-disc pl-5">{data.strengths.map((s: any) => <li key={s.feature}>{s.feature}: {s.vetera} ({other}: {s.other})</li>)}</ul>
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
      <input inputMode="decimal" value={value} onChange={(e) => onChange(e.target.value.replace(/[^\d.,]/g, ""))} placeholder="€ per jaar" autoComplete="off"
        className="mt-1 h-10 w-full rounded-[10px] border-0 bg-surface px-3 text-[15px] tabular ring-1 ring-line focus:outline-none focus:ring-2 focus:ring-[#f2994a]" />
    </label>
  );
}

// ---------------------------------------------------------------- 4. bezwaren
function Objections({ ctx, selected, onSelect }: { ctx: any; selected: string | null; onSelect: (k: string) => void }) {
  const menu = useQuery({ queryKey: ["sales-menu", ctx.pid, ctx.vehicle, ctx.persona], queryFn: () => api.get(`/sales/objections/${ctx.pid}`, { vehicle: ctx.vehicle, persona: ctx.persona || undefined }) });
  const key = selected || "prijs";
  const ans = useQuery({ queryKey: ["sales-obj", ctx.pid, key, ctx.vehicle, ctx.persona, ctx.skip, ctx.situation], queryFn: () => api.get(`/sales/objection/${ctx.pid}`, { key, vehicle: ctx.vehicle, persona: ctx.persona || undefined, skip: ctx.skip || undefined, situation: ctx.situation || undefined }), placeholderData: (p) => p });
  const [showAll, setShowAll] = React.useState(false);
  if (!menu.data) return <Loading />;
  const feats = menu.data.features.filter((f: any) => showAll || f.verdict !== "onbekend");
  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-[300px_1fr]">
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
      {!ans.data ? <Loading /> : <ObjectionAnswer a={ans.data} pid={ctx.pid} situation={ctx.situation} />}
    </div>
  );
}

const STEP_COLOR: Record<string, string> = { Erkennen: "#2a78d6", Vragen: "#7b5cf0", Onderbouwen: "#00866f", Voorstel: "#f2994a" };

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
        {a.verdict && <span className="mt-1 inline-block rounded-full px-2 py-0.5 text-[11.5px] font-bold" style={tint(VERDICT[a.verdict].color)}>Feit: {VERDICT[a.verdict].label}</span>}
      </div>
      {a.scripts.length > 0 && (
        <div className="border-b border-line px-5 py-3 text-[13.5px]" style={tint("#00775f", 10)}>
          <div className="text-[11.5px] font-bold uppercase tracking-wide">Werkt in de praktijk · vastgezet door teamleider</div>
          {a.scripts.map((s: any) => <p key={s.id} className="mt-1">“{s.text}”{s.author && <span className="text-[12px] opacity-75"> ({s.author})</span>}{s.situation && <span className="ml-1 rounded-full bg-white/60 px-1.5 text-[11px] font-bold">voor deze situatie</span>}</p>)}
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
        <Button size="sm" variant="ghost" onClick={() => setProp(prop ? null : { author: me, text: "", onlyHere: false })}>Mijn antwoord werkte: voorstellen</Button>
        <span className="ml-auto text-[11.5px] text-ink-faint">{a.note}</span>
      </div>
      {prop && (
        <div className="space-y-2 border-t border-line px-5 py-3">
          <textarea value={prop.text} onChange={(e) => setProp({ ...prop, text: e.target.value })} rows={3} aria-label="Jouw antwoord" placeholder="Wat zei je precies, en waarom werkte het? (zonder klantgegevens)" className="w-full rounded-[10px] border-0 bg-surface p-3 text-[13.5px] ring-1 ring-line" />
          {situation && <label className="flex items-center gap-2 text-[12.5px] font-semibold"><input type="checkbox" checked={prop.onlyHere} onChange={(e) => setProp({ ...prop, onlyHere: e.target.checked })} /> Alleen voor deze gesprekssituatie</label>}
          <div className="flex gap-2"><input value={prop.author} onChange={(e) => setProp({ ...prop, author: e.target.value })} placeholder="Je voornaam" aria-label="Je voornaam" className="h-9 flex-1 rounded-[10px] border-0 bg-surface px-3 text-[13px] ring-1 ring-line" /><Button size="sm" variant="primary" onClick={propose}>Voorstellen</Button></div>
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
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-[1fr_1.3fr]">
      <div className="space-y-4">
        {(!ctx.top || sensitive || !data) && (
          <p className="rounded-[12px] bg-surface p-3 text-[12.5px] text-ink-muted">
            {!data ? "Nog geen afsluitzinnen: er is te weinig vastgelegd om te vergelijken." : sensitive ? "Rustig afronden: de afsluitzinnen staan in de balk bovenaan, zonder druk." : "Tip: met de top 3 van de klant (Ontdekken) verwijst de afsluitzin bovenaan terug naar wat de klant zelf het belangrijkst vond."}
          </p>
        )}
        <Card className="p-5">
          <div className="mb-2 flex items-center justify-between gap-2">
            <span className="text-[15px] font-extrabold">Hoe liep het af?</span>
            <button onClick={() => setTune(!tune)} className="text-[12.5px] font-semibold text-accent hover:underline" aria-expanded={tune}>{tune ? "Minder" : "Aanpassen"}</button>
          </div>
          <div className="grid grid-cols-3 gap-2">
            {([["behouden", "Kiest Vetera", "#00775f"], ["verloren", "Elders", "#c0332b"], ["onbekend", "Nog open", "#6f6c88"]] as const).map(([k, l, c]) => (
              <button key={k} onClick={() => save({ outcome: k })} aria-pressed={rec.outcome === k}
                className={cn("rounded-[12px] px-2 py-3 text-[14px] font-bold ring-1 transition-colors", rec.outcome === k ? "text-white" : "bg-white ring-line hover:bg-surface")}
                style={rec.outcome === k ? { background: c, boxShadow: `0 0 0 1px ${c}` } : undefined}>{l}</button>
            ))}
          </div>
          <p className="mt-2 text-[12px] text-ink-muted">{savedId ? "Vastgelegd. " : ""}Bezwaar: <b>{rec.objection ? label(rec.objection) : "geen"}</b>{rec.argument ? <> · argument: <b>{rec.argument === "prijs" ? "Prijs" : rec.argument === "geen" ? "Geen" : label(`kenmerk:${rec.argument}`)}</b></> : null}</p>
          {tune && (
            <div className="mt-3 space-y-3 text-[13px]">
              <div><div className="mb-1 font-semibold">Belangrijkste bezwaar</div>
                <div className="flex flex-wrap gap-1.5">{[...new Set([...used, "prijs", "loyaliteit", "nadenken"])].slice(0, 7).map((k) => <Pick key={k} on={rec.objection === k} onClick={() => setRec({ ...rec, objection: k })}>{label(k)}</Pick>)}</div></div>
              <div><div className="mb-1 font-semibold">Argument dat je gebruikte</div>
                <div className="flex flex-wrap gap-1.5">{[...(data?.points || []), "prijs", "geen"].map((k: string) => <Pick key={k} on={rec.argument === k} onClick={() => (savedId ? save({ argument: k }) : setRec({ ...rec, argument: k }))}>{k === "prijs" ? "Prijs" : k === "geen" ? "Geen" : label(`kenmerk:${k}`)}</Pick>)}</div></div>
              {savedId && <p className="text-[11.5px] text-ink-muted">Het bezwaar staat al vast; afloop en argument kun je nog wijzigen.</p>}
            </div>
          )}
          <p className="mt-2 text-[11.5px] text-ink-muted">Alleen situatie, koopstijl, bezwaar, argument en afloop. Geen naam, offerte of andere klantgegevens.{me ? ` Telt mee in jouw voortgang (${me}).` : ""}</p>
        </Card>
        <Card className="p-5">
          <div className="mb-1 flex items-center gap-2 text-[15px] font-extrabold"><FileText className="h-5 w-5 text-[#2a78d6]" /> Klantvergelijking (A4)</div>
          <p className="mb-3 text-[12.5px] text-ink-muted">Eén pagina in klanttaal: wat de klant belangrijk vindt, en hoe dat bij Vetera en {ctx.market ? "de meeste verzekeraars" : "de huidige verzekeraar"} geregeld is. Alleen gecontroleerde gegevens; eerlijk waar de ander ruimer is.</p>
          <Button variant="secondary" icon={<Printer className="h-4 w-4" />} onClick={() => window.open(sheetUrl, "_blank")}>Openen en opslaan als pdf</Button>
        </Card>
      </div>
      <Card className="p-5">
        <div className="mb-2 flex items-center justify-between gap-2">
          <div className="text-[15px] font-extrabold">Vervolgmail</div>
          <div className="flex gap-2">
            {ai.allowed && ctx.pid ? <Button size="sm" variant="ghost" icon={<Sparkles className="h-3.5 w-3.5" />} loading={ai.busy} onClick={() => ai.start({ provider_id: ctx.pid, vehicle: ctx.vehicle, keys: data?.points || [], draft: mail })}>Vriendelijker (AI)</Button> : null}
            <Button size="sm" variant="primary" icon={<Copy className="h-3.5 w-3.5" />} onClick={copy}>Kopiëren</Button>
          </div>
        </div>
        <div className="mb-2 flex flex-wrap items-center gap-2">
          <input value={adv} onChange={(e) => setAdv(e.target.value)} placeholder="Jouw naam" aria-label="Jouw naam" className="h-9 w-[180px] rounded-[10px] border-0 bg-surface px-3 text-[13px] ring-1 ring-line" />
          <span className="text-[12px] text-ink-muted">‘{"{naam}"}’ vul je pas in je mailprogramma in.</span>
        </div>
        <label className="mb-2 flex items-center gap-2 text-[12.5px] font-semibold"><input type="checkbox" checked={attach} onChange={(e) => toggleAttach(e.target.checked)} /> Klantvergelijking als bijlage noemen</label>
        <textarea value={mail} onChange={(e) => setMail(e.target.value)} rows={14} aria-label="Vervolgmail" className="w-full rounded-[12px] border-0 bg-surface p-3 text-[13.5px] leading-relaxed ring-1 ring-line focus:outline-none focus:ring-2 focus:ring-[#00866f]" />
        {warn.length > 0 ? (
          <div className="mt-2 space-y-1">{warn.map((w, i) => <div key={i} className="flex gap-1.5 text-[12.5px] font-semibold text-[#9a6300]"><AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />{w.match ? <>‘{w.match}’: </> : null}{w.why}</div>)}</div>
        ) : <div className="mt-2 flex items-center gap-1.5 text-[12.5px] font-semibold text-[#00775f]"><Check className="h-3.5 w-3.5" /> Toon gecontroleerd: feitelijk, zonder garanties of negatieve uitspraken</div>}
        {data && <p className="mt-2 text-[11.5px] text-ink-muted">{data.note}</p>}
      </Card>
      {ai.dialog}
    </div>
  );
}

function Pick({ on, onClick, children }: { on: boolean; onClick: () => void; children: React.ReactNode }) {
  return <button onClick={onClick} className={cn("rounded-full px-3 py-1 text-[12.5px] font-semibold ring-1", on ? "bg-ink text-white ring-ink" : "bg-white ring-line hover:bg-surface")}>{children}</button>;
}
