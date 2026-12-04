import * as React from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { toast } from "sonner";
import { ArrowRight, Check, ChevronDown, Link2, Play, Printer, RotateCcw } from "lucide-react";
import { api } from "@/lib/api";
import { cn } from "@/lib/utils";
import { COL } from "@/lib/colors";
import { VehicleIcon, VEHICLE_LABEL } from "@/components/VehicleIcon";
import { Button, Card, PageHeader, Segmented } from "@/components/ui/primitives";
import { CONV_KEY, ObjectionAnswer, Options, Skel, rankPoints, summaryText, useCompare } from "./SalesCoach";

type Answers = Record<string, string>;
const parseAnswers = (s: string): Answers => Object.fromEntries(s.split(",").filter(Boolean).map((x) => x.split(":") as [string, string]).filter(([k, v]) => k && v));
const nodot = (t: string) => String(t || "").replace(/[.\s]+$/, "");

/** Vervolggesprek voorbereiden en oefenen. Alles staat alleen in de adresregel van dit tabblad: geen naam, niets op de server.
 *  ‘Start het gesprek’ zet de antwoorden klaar in het lopende gesprek (sessionStorage), zodat de coach alleen vraagt wat nog open is. */
export default function Prepare() {
  const [params, setParams] = useSearchParams();
  const nav = useNavigate();
  const sit = params.get("s") || "terugbellen";
  const pid = Number(params.get("c")) || 0;
  const vehicle = params.get("v") || "auto";
  const style = params.get("st") || "";
  const profile = params.get("pf") || "";
  const topStr = params.get("top") || "";
  const top = topStr.split(",").filter(Boolean);
  const ob = params.get("ob") || "";
  const answers = parseAnswers(params.get("a") || "");
  const tab = params.get("stap") || "invullen";
  const set = (patch: Record<string, string | null>) => {
    const p = new URLSearchParams(params);
    Object.entries(patch).forEach(([k, v]) => (v ? p.set(k, v) : p.delete(k)));
    setParams(p, { replace: true });
  };
  const setAnswer = (k: string, v: string) => {
    const a = { ...answers, [k]: v };
    set({ a: Object.entries(a).filter(([, x]) => x).map(([x, y]) => `${x}:${y}`).join(",") || null });
  };

  const meta = useQuery({ queryKey: ["sales-meta"], queryFn: () => api.get("/sales/meta"), staleTime: Infinity });
  const provs = useQuery({ queryKey: ["providers", "competitors", "oldtimer", vehicle], queryFn: () => api.get<any[]>("/insights/competitors", { segment: "oldtimer", vehicle }), placeholderData: (p) => p });
  const disc = useQuery({ queryKey: ["sales-discovery", pid || null, vehicle, sit, topStr], queryFn: () => api.get("/sales/discovery", { provider_id: pid || undefined, vehicle, situation: sit, priorities: topStr || undefined }), placeholderData: (p) => p });
  const cname = provs.data?.find((p) => p.id === pid)?.name || "";

  // Dezelfde afleiding als in het gesprek: wat telt, wat valt weg, welk klanttype.
  const derived = React.useMemo(() => {
    const skip = new Set<string>(), rel = new Set<string>();
    let persona = "";
    for (const q of disc.data?.questions || []) {
      const o = q.options.find((x: any) => x.value === answers[q.key]);
      if (!o) continue;
      q.features.forEach((f: string) => (o.relevant ? rel : skip).add(f));
      if (o.persona) persona = o.persona;
    }
    const prof = meta.data?.profiles.find((x: any) => x.key === profile);
    return { skip: [...skip].join(","), relevant: [...rel].join(","), persona: persona || prof?.persona || "" };
  }, [disc.data, params, meta.data]); // eslint-disable-line
  const ctx = { pid, market: !pid, vehicle, persona: derived.persona, skip: derived.skip, relevant: derived.relevant, situation: sit, style, top: topStr };

  const startTalk = () => {
    try {
      sessionStorage.setItem(CONV_KEY, JSON.stringify({ s: sit, t: Date.now(), answers, asked: [], flags: [], said: [], skipped: [], used: ob ? [ob] : [], visited: [] }));
    } catch { /* geen opslag: het gesprek start dan leeg */ }
    const p = new URLSearchParams(Object.entries({ s: sit, c: pid ? String(pid) : "", v: vehicle === "auto" ? "" : vehicle, st: style, pf: profile, top: topStr, fase: "opening" }).filter(([, v]) => v) as [string, string][]);
    nav(`/gesprek?${p.toString()}`);
  };
  const copyLink = async () => {
    const url = new URL(window.location.href); url.searchParams.delete("stap");
    try { await navigator.clipboard.writeText(url.toString()); toast.success("Link gekopieerd", { description: "Zet hem bij je eigen notitie. Er staat geen naam in." }); }
    catch { toast.error("Kopiëren lukt niet in deze browser"); }
  };

  if (!meta.data) return <Skel />;
  const M = meta.data;
  return (
    <div className="mx-auto max-w-[760px]">
      <PageHeader title="Vervolggesprek voorbereiden" subtitle="Vul in wat je al weet. Dan oefen je het gesprek en start je gericht." />
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <Segmented value={tab} onChange={(v) => set({ stap: v === "invullen" ? null : v })}
          options={[{ value: "invullen", label: "1 Wat weet je al" }, { value: "plan", label: "2 Jouw plan" }, { value: "oefenen", label: "3 Oefenen" }]} />
        <Button variant="primary" icon={<Play className="h-4 w-4" />} onClick={startTalk}>Start het gesprek</Button>
      </div>

      {tab === "invullen" && (
        <Fill M={M} disc={disc.data} provs={provs.data || []} sit={sit} pid={pid} vehicle={vehicle} style={style} profile={profile} top={top} ob={ob} answers={answers}
          set={set} setAnswer={setAnswer} next={() => set({ stap: "plan" })} />
      )}
      {tab === "plan" && <Plan M={M} disc={disc.data} ctx={ctx} cname={cname} answers={answers} top={top} ob={ob} vehicle={vehicle}
        copyLink={copyLink} practise={() => set({ stap: "oefenen" })} />}
      {tab === "oefenen" && <Practise M={M} disc={disc.data} ctx={ctx} cname={cname} answers={answers} top={top} ob={ob} vehicle={vehicle} start={startTalk} />}
      <p className="no-print mt-6 text-[12px] text-ink-muted">Geen naam of klantgegevens: wat je invult staat alleen in de link van dit tabblad.</p>
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return <div><div className="mb-1.5 text-[13.5px] font-semibold">{label}</div>{children}</div>;
}
function Chip({ on, onClick, children }: { on: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button onClick={onClick} aria-pressed={on}
      className={cn("rounded-[10px] px-3 py-1.5 text-[13.5px] font-semibold ring-1", on ? "bg-ink text-white ring-ink" : "bg-white ring-line hover:bg-surface")}>
      {on && <Check className="mr-1 inline h-3.5 w-3.5" />}{children}
    </button>
  );
}

function Fill({ M, disc, provs, sit, pid, vehicle, style, profile, top, ob, answers, set, setAnswer, next }: {
  M: any; disc: any; provs: any[]; sit: string; pid: number; vehicle: string; style: string; profile: string; top: string[]; ob: string; answers: Answers;
  set: (p: Record<string, string | null>) => void; setAnswer: (k: string, v: string) => void; next: () => void;
}) {
  const [moreQ, setMoreQ] = React.useState(false);
  const [moreK, setMoreK] = React.useState(!!(style || profile));
  const qs = [...(disc?.questions || [])].sort((a: any, b: any) => Number(!!b.focus) - Number(!!a.focus));
  const shown = moreQ ? qs : qs.slice(0, 5);
  const sel = "h-10 w-full rounded-[12px] border-0 bg-white px-3 text-[13.5px] font-semibold ring-1 ring-line";
  return (
    <div className="space-y-4">
      <Card className="space-y-4 p-5">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <Field label="Waarover gaat het gesprek?">
            <select aria-label="Situatie" value={sit} onChange={(e) => set({ s: e.target.value })} className={sel}>
              {M.situations.map((s: any) => <option key={s.key} value={s.key}>{s.label}</option>)}
            </select>
          </Field>
          <Field label="Huidige verzekeraar">
            <select aria-label="Huidige verzekeraar" value={pid || ""} onChange={(e) => set({ c: e.target.value || null })} className={sel}>
              <option value="">Onbekend / geen</option>
              {provs.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
            </select>
          </Field>
        </div>
        <Segmented value={vehicle} onChange={(v) => set({ v: v === "auto" ? null : v })} options={["auto", "motor", "bromfiets"].map((v) => ({ value: v, label: <><VehicleIcon kind={v} className="h-4 w-4" />{VEHICLE_LABEL[v]}</> }))} />
      </Card>

      <Card className="space-y-4 p-5">
        <Field label="Wat vindt de klant het belangrijkst? (max. 3)">
          <div className="flex flex-wrap gap-1.5">
            {M.priorities.map((p: any) => <Chip key={p.key} on={top.includes(p.key)} onClick={() => set({ top: (top.includes(p.key) ? top.filter((x) => x !== p.key) : [...top, p.key].slice(-3)).join(",") || null })}>{p.label}</Chip>)}
          </div>
        </Field>
        <Field label="Wat zei de klant vorige keer als bezwaar?">
          <div className="flex flex-wrap gap-1.5">
            {(M.objections || []).map((o: any) => <Chip key={o.key} on={ob === o.key} onClick={() => set({ ob: ob === o.key ? null : o.key })}>{o.label}</Chip>)}
          </div>
        </Field>
      </Card>

      <Card className="p-5">
        <div className="mb-3 text-[13.5px] font-semibold">Wat weet je al? <span className="font-normal text-ink-muted">Sla over wat je niet weet; dat vraagt de coach straks.</span></div>
        {!disc ? <Skel /> : (
          <div className="divide-y divide-line">
            {shown.map((q: any) => (
              <div key={q.key} className="py-3">
                <div className="mb-1.5 text-[13.5px]">{q.q}</div>
                <Options q={q} a={answers[q.key]} onPick={(v) => setAnswer(q.key, v)} />
              </div>
            ))}
          </div>
        )}
        {qs.length > 5 && <button onClick={() => setMoreQ(!moreQ)} className="mt-2 text-[13.5px] font-semibold text-accent hover:underline">{moreQ ? "Minder vragen" : `Meer vragen (${qs.length - 5})`}</button>}
      </Card>

      <button onClick={() => setMoreK(!moreK)} aria-expanded={moreK} className="flex items-center gap-1 text-[13.5px] font-semibold text-accent">
        Koopstijl en soort klant<ChevronDown className={cn("h-4 w-4 transition-transform", moreK && "rotate-180")} />
      </button>
      {moreK && (
        <Card className="vi-in space-y-4 p-5">
          <Field label="Koopstijl">
            <div className="flex flex-wrap gap-1.5">{M.styles.map((s: any) => <Chip key={s.key} on={style === s.key} onClick={() => set({ st: style === s.key ? null : s.key })}>{s.label}</Chip>)}</div>
          </Field>
          <Field label="Soort klant">
            <div className="flex flex-wrap gap-1.5">{M.profiles.map((p: any) => <Chip key={p.key} on={profile === p.key} onClick={() => set({ pf: profile === p.key ? null : p.key, ...(p.vehicle && profile !== p.key ? { v: p.vehicle === "auto" ? null : p.vehicle } : {}) })}>{p.label}</Chip>)}</div>
          </Field>
        </Card>
      )}
      <div className="flex justify-end">
        <Button variant="primary" onClick={next}>Naar jouw plan <ArrowRight className="h-4 w-4" /></Button>
      </div>
    </div>
  );
}

/** Wat het plan en het oefenen gemeenschappelijk hebben: opening, open vragen, sterkste punten, bezwaar en afsluiting. */
function usePrep({ M, disc, ctx, cname, answers, top, ob, vehicle }: { M: any; disc: any; ctx: any; cname: string; answers: Answers; top: string[]; ob: string; vehicle: string }) {
  const plan = useQuery({ queryKey: ["sales-plan", ctx.situation, ctx.style, "", ctx.pid || null, vehicle, ctx.persona, ctx.top], queryFn: () => api.get("/sales/plan", { situation: ctx.situation, style: ctx.style || undefined, provider_id: ctx.pid || undefined, vehicle, persona: ctx.persona || undefined, priorities: ctx.top || undefined }), placeholderData: (p) => p });
  const cmp = useCompare(ctx);
  const objKey = ob || (ctx.situation === "terugbellen" ? "nadenken" : "");
  const obj = useQuery({ queryKey: ["sales-obj", ctx.pid, objKey, vehicle, ctx.persona, ctx.skip, ctx.situation], queryFn: () => api.get(`/sales/objection/${ctx.pid}`, { key: objKey, vehicle, persona: ctx.persona || undefined, skip: ctx.skip || undefined, situation: ctx.situation }), enabled: !!objKey });
  const prioLabels = top.map((k) => M.priorities.find((p: any) => p.key === k)?.label.toLowerCase()).filter(Boolean) as string[];
  const sum = disc ? summaryText(disc.questions, answers, prioLabels) : "";
  const opening = `Fijn dat ik u weer spreek. ${sum ? sum.replace("Als ik het goed begrijp:", "Vorige keer hoorde ik:").replace("Klopt dat?", "Klopt dat nog?") : "Mag ik kort samenvatten waar we gebleven waren?"} Zullen we kijken wat er nog openstaat?`;
  const open = (disc?.questions || []).filter((q: any) => !answers[q.key]).sort((a: any, b: any) => Number(!!b.focus) - Number(!!a.focus)).slice(0, 3);
  const name = ctx.market ? "de meeste verzekeraars" : cname;
  const { pro, con } = cmp.data ? rankPoints(ctx, cmp.data) : { pro: [], con: [] };
  const points = pro.slice(0, 3).map((x: any) => ({ feature: x.feature, say: `${x.impact ? `${x.impact} ` : ""}Bij Vetera: ${nodot(x.vetera)}; bij ${name}: ${nodot(x.other)}.` }));
  const honest = con[0] ? `Eerlijk is eerlijk: bij ${name} is ${con[0].feature.toLowerCase()} ruimer (${nodot(con[0].other)}; bij Vetera ${nodot(con[0].vetera)}).` : "";
  const closing: string = plan.data?.closing?.[0] || "";
  return { plan, cmp, obj, objKey, opening, open, points, honest, closing };
}

function Block({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="py-4 first:pt-0 last:pb-0">
      <div className="mb-1.5 text-[12px] font-bold uppercase tracking-wide text-ink-faint">{title}</div>
      {children}
    </div>
  );
}

function Plan(props: { M: any; disc: any; ctx: any; cname: string; answers: Answers; top: string[]; ob: string; vehicle: string; copyLink: () => void; practise: () => void }) {
  const P = usePrep(props);
  const [showObj, setShowObj] = React.useState(false);
  return (
    <div className="space-y-4">
      <Card className="divide-y divide-line p-5">
        <Block title="Zo open je"><p className="text-[15px] font-medium leading-relaxed">“{P.opening}”</p></Block>
        <Block title="Dit vraag je nog">
          {P.open.length ? <ol className="space-y-1.5 text-[15px]">{P.open.map((q: any, i: number) => <li key={q.key} className="flex gap-2"><span className="text-ink-faint">{i + 1}.</span>“{q.open}”</li>)}</ol>
            : <p className="text-[13.5px] text-ink-muted">Je weet alles al. Vat samen en ga naar de vergelijking.</p>}
        </Block>
        <Block title={`Jouw sterkste punten${props.ctx.market ? "" : props.cname ? ` tegenover ${props.cname}` : ""}`}>
          {!P.cmp.data ? <Skel rows={2} /> : P.points.length ? (
            <ul className="space-y-1.5 text-[15px]">{P.points.map((p) => <li key={p.feature} className="flex gap-2"><span className="mt-2 h-2 w-2 shrink-0 rounded-full" style={{ background: COL.vetera }} />{p.say}</li>)}</ul>
          ) : <p className="text-[13.5px] text-ink-muted">Nog geen aantoonbaar voordeel vastgelegd.</p>}
          {P.honest && <p className="mt-2 flex gap-2 text-[13.5px] text-ink-soft"><span className="mt-1.5 h-2 w-2 shrink-0 rounded-full" style={{ background: COL.elders }} />Zelf noemen: {P.honest}</p>}
        </Block>
        {P.objKey && (
          <Block title="Als de klant weer zegt">
            <p className="text-[15px] font-medium">“{P.obj.data?.says || "…"}”</p>
            <button onClick={() => setShowObj(!showObj)} className="mt-1 text-[13.5px] font-semibold text-accent hover:underline">{showObj ? "Verberg antwoord" : "Toon antwoord"}</button>
            {showObj && P.obj.data && <div className="vi-in mt-3"><ObjectionAnswer a={P.obj.data} pid={props.ctx.pid} situation={props.ctx.situation} /></div>}
          </Block>
        )}
        {P.closing && <Block title="Zo sluit je af"><p className="text-[15px] font-medium">“{P.closing}”</p></Block>}
      </Card>
      <div className="no-print flex flex-wrap gap-2">
        <Button variant="primary" icon={<Play className="h-4 w-4" />} onClick={props.practise}>Oefen dit gesprek</Button>
        <Button variant="ghost" icon={<Link2 className="h-4 w-4" />} onClick={props.copyLink}>Link bewaren</Button>
        <Button variant="ghost" icon={<Printer className="h-4 w-4" />} onClick={() => window.print()}>Printen</Button>
      </div>
    </div>
  );
}

/** Oefenen: één kaart tegelijk. Eerst zelf hardop zeggen, dan het voorbeeld bekijken. */
function Practise(props: { M: any; disc: any; ctx: any; cname: string; answers: Answers; top: string[]; ob: string; vehicle: string; start: () => void }) {
  const P = usePrep(props);
  const [i, setI] = React.useState(0);
  const [show, setShow] = React.useState(false);
  const cards: { kind: string; prompt: string; answer?: string; obj?: boolean }[] = [
    { kind: "Openen", prompt: "Hoe open je het gesprek, en laat je merken dat je weet waar jullie gebleven waren?", answer: P.opening },
    ...P.open.map((q: any) => ({ kind: "Vragen", prompt: `Vraag open naar: ${q.q.replace(/\?$/, "").toLowerCase()}`, answer: `“${q.open}” Doorvragen: “${q.probe}”` })),
    ...P.points.map((p) => ({ kind: "Vertellen", prompt: `Vertel waarom ${p.feature.toLowerCase()} voor deze klant telt.`, answer: p.say })),
    ...(P.honest ? [{ kind: "Eerlijk zijn", prompt: "Welk punt noem je zelf, omdat de ander daar ruimer is?", answer: P.honest }] : []),
    ...(P.objKey && P.obj.data ? [{ kind: "Bezwaar", prompt: `De klant zegt: “${P.obj.data.says}”`, obj: true }] : []),
    ...(P.closing ? [{ kind: "Afsluiten", prompt: "Hoe stel je de afsluitvraag?", answer: P.closing }] : []),
  ];
  React.useEffect(() => setShow(false), [i]);
  if (!P.plan.data) return <Skel />;
  const done = i >= cards.length;
  const c = cards[Math.min(i, cards.length - 1)];
  return (
    <div className="space-y-4">
      {done ? (
        <Card className="vi-in p-6 text-center">
          <div className="text-[18px] font-extrabold">Goed voorbereid</div>
          <p className="mt-1 text-[13.5px] text-ink-muted">Je hebt alle {cards.length} stappen geoefend.</p>
          <div className="mt-4 flex justify-center gap-2">
            <Button variant="ghost" icon={<RotateCcw className="h-4 w-4" />} onClick={() => setI(0)}>Nog een keer</Button>
            <Button variant="primary" icon={<Play className="h-4 w-4" />} onClick={props.start}>Start het gesprek</Button>
          </div>
        </Card>
      ) : (
        <Card key={i} className="vi-in p-6">
          <div className="mb-2 flex items-center justify-between text-[12px] font-semibold text-ink-muted">
            <span className="uppercase tracking-wide">{c.kind}</span><span className="tabular">{i + 1} van {cards.length}</span>
          </div>
          <p className="text-[18px] font-bold leading-snug">{c.prompt}</p>
          {!show ? (
            <div className="mt-5">
              <p className="mb-3 text-[13.5px] text-ink-muted">Zeg het eerst hardop in je eigen woorden.</p>
              <Button variant="secondary" onClick={() => setShow(true)}>Toon voorbeeld</Button>
            </div>
          ) : (
            <div className="vi-in mt-5 border-t border-line pt-4">
              {c.obj && P.obj.data ? <ObjectionAnswer a={P.obj.data} pid={props.ctx.pid} situation={props.ctx.situation} /> : <p className="text-[15px] leading-relaxed">{c.answer?.startsWith("“") ? c.answer : `“${c.answer}”`}</p>}
            </div>
          )}
          <div className="mt-5 flex justify-between">
            <Button variant="ghost" disabled={i === 0} onClick={() => setI(i - 1)}>Vorige</Button>
            <Button variant="primary" onClick={() => setI(i + 1)}>Volgende <ArrowRight className="h-4 w-4" /></Button>
          </div>
        </Card>
      )}
    </div>
  );
}
