import * as React from "react";
import { useSearchParams } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Check, X, Trophy, Send, Flag, Sparkles, RotateCcw } from "lucide-react";
import { api } from "@/lib/api";
import { cn } from "@/lib/utils";
import { useAiAction, useAiStatus } from "@/components/AiAction";
import { useAiAllowed } from "@/lib/role";
import { TabPanel, Tabs } from "@/components/ui/overlay";
import Quiz from "./Quiz";
import { Button, Card, EmptyState, Loading, Notice, PageHeader } from "@/components/ui/primitives";

/** Oefenen: bezwarenquiz en ‘klant herkennen’ (zonder AI), en een rollenspel met een AI-klant in een gekozen
 *  situatie en koopstijl (alleen teamleider; met preview en kostenraming). */
export default function Practice() {
  const [params, setParams] = useSearchParams();
  const ai = useAiAllowed();
  const t = params.get("tab") || "quiz";
  const tab = t === "rollenspel" && !ai ? "quiz" : t;
  return (
    <div className="mx-auto max-w-[900px]">
      <PageHeader module="oefenen" title="Oefenen" subtitle={ai ? "Train het salesgesprek: herken de beste reactie op een bezwaar, of oefen een heel gesprek met een AI-klant." : "Train het salesgesprek: herken de beste reactie op een bezwaar."} />
      <Tabs value={tab} onValueChange={(t) => setParams({ tab: t }, { replace: true })} tabs={[{ value: "quiz", label: "Bezwarenquiz" }, { value: "stijl", label: "Klant herkennen" }, { value: "concurrent", label: "Ken je concurrent" }, ...(ai ? [{ value: "rollenspel", label: "Rollenspel (AI)" }] : [])]}>
        <TabPanel value="quiz"><ObjectionQuiz /></TabPanel>
        <TabPanel value="stijl"><ObjectionQuiz kind="stijl" /></TabPanel>
        <TabPanel value="concurrent"><Quiz embedded /></TabPanel>
        {ai && <TabPanel value="rollenspel"><Roleplay /></TabPanel>}
      </Tabs>
    </div>
  );
}

function ObjectionQuiz({ kind = "bezwaren" }: { kind?: "bezwaren" | "stijl" }) {
  const qc = useQueryClient();
  const [round, setRound] = React.useState(0);
  const { data, isLoading } = useQuery({ queryKey: ["practice", kind, round], queryFn: () => api.get<any[]>("/sales/practice", { n: 8, kind: kind === "stijl" ? "stijl" : undefined }), staleTime: Infinity });
  const board = useQuery({ queryKey: ["quiz-board", kind], queryFn: () => api.get<any[]>("/insights/quiz/board", { kind }) });
  const [i, setI] = React.useState(0), [pick, setPick] = React.useState<number | null>(null), [score, setScore] = React.useState(0), [name, setName] = React.useState("");
  const [saved, setSaved] = React.useState(false);
  const restart = () => { setRound(round + 1); setI(0); setPick(null); setScore(0); setSaved(false); };
  if (isLoading || !data) return <Loading />;
  if (!data.length) return <Card><EmptyState title="Nog te weinig gegevens" description="Laad eerst het startpakket." /></Card>;
  const q = data[i];
  const done = i >= data.length;
  const save = async () => {
    try { await api.post("/insights/quiz/results", { name, score, total: data.length, kind }); setSaved(true); qc.invalidateQueries({ queryKey: ["quiz-board", kind] }); } catch (e: any) { toast.error(e.message); }
  };
  return (
    <div className="grid grid-cols-1 gap-5 lg:grid-cols-[1.6fr_1fr]">
      {done ? (
        <Card className="p-6 text-center">
          <Trophy className="mx-auto h-10 w-10 text-[#e0a800]" />
          <div className="mt-2 text-[28px] font-extrabold">{score} van {data.length}</div>
          <p className="text-[13.5px] text-ink-muted">{score === data.length ? (kind === "stijl" ? "Foutloos! Jij herkent elke klant." : "Foutloos! Jij kunt elk bezwaar aan.") : "Bekijk de uitleg bij je fouten en probeer het nog eens."}</p>
          {!saved ? (
            <div className="mx-auto mt-4 flex max-w-[320px] gap-2">
              <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Je voornaam" aria-label="Je voornaam" className="h-10 flex-1 rounded-[10px] border-0 bg-surface px-3 ring-1 ring-line" />
              <Button variant="primary" disabled={!name.trim()} onClick={save}>Op de ranglijst</Button>
            </div>
          ) : <p className="mt-3 text-[13px] font-semibold text-[#00775f]">Opgeslagen.</p>}
          <Button className="mt-4" variant="ghost" icon={<RotateCcw className="h-4 w-4" />} onClick={restart}>Nieuwe ronde</Button>
        </Card>
      ) : (
        <Card className="p-5">
          <div className="flex items-center justify-between text-[12.5px] text-ink-muted"><span>Vraag {i + 1} van {data.length} · {q.kind === "kenmerk" ? "feiten" : q.kind === "stijl" ? "koopstijl" : q.kind === "situatie" ? "gesprekssituatie" : "gesprekstechniek"}</span><span className="tabular">{score} goed</span></div>
          <div className="mt-2 text-[12px] font-bold uppercase tracking-wide text-ink-faint">{q.kind === "situatie" ? "Situatie" : "De klant zegt"}</div>
          <div className="text-[19px] font-extrabold leading-snug">{q.kind === "stijl" || q.kind === "situatie" ? q.says : `“${q.says}”`}</div>
          <div className="mt-1 text-[13px] text-ink-muted">{q.q || "Wat is de beste reactie?"}</div>
          <div className="mt-3 space-y-2">
            {q.options.map((o: string, j: number) => {
              const right = pick !== null && j === q.answer, wrong = pick === j && j !== q.answer;
              return (
                <button key={j} disabled={pick !== null} onClick={() => { setPick(j); if (j === q.answer) setScore(score + 1); }}
                  className={cn("flex w-full items-center gap-2 rounded-[12px] px-4 py-3 text-left text-[14px] font-semibold ring-1 transition-colors", right ? "bg-[#e3f7f1] text-[#00553f] ring-[#00a383]" : wrong ? "bg-[#ffeceb] text-[#9b2620] ring-[#e8544e]" : "bg-white ring-line hover:bg-surface")}>
                  {right ? <Check className="h-4 w-4 shrink-0" /> : wrong ? <X className="h-4 w-4 shrink-0" /> : <span className="h-4 w-4 shrink-0" />}“{o}”
                </button>
              );
            })}
          </div>
          {pick !== null && (
            <div className="mt-3 rounded-[12px] bg-surface p-3 text-[13.5px]"><b>{pick === q.answer ? "Goed!" : "Niet de beste."}</b> {q.explain}
              <div className="mt-2 text-right"><Button variant="primary" onClick={() => { setI(i + 1); setPick(null); }}>{i + 1 < data.length ? "Volgende" : "Uitslag"}</Button></div>
            </div>
          )}
        </Card>
      )}
      <Card className="p-5">
        <div className="mb-2 flex items-center gap-2 text-[15px] font-extrabold"><Trophy className="h-5 w-5 text-[#e0a800]" /> Ranglijst {kind === "stijl" ? "klant herkennen" : "bezwaren"} (90 dagen)</div>
        {!board.data?.length ? <p className="text-[13px] text-ink-muted">Nog niemand. Wees de eerste!</p> : (
          <ol className="space-y-1.5">{board.data.slice(0, 10).map((b, k) => <li key={b.name} className="flex justify-between text-[13.5px]"><span><b className="tabular text-ink-faint">{k + 1}.</b> {b.name}</span><span className="tabular font-semibold">{b.pct}% · {b.rounds}×</span></li>)}</ol>
        )}
      </Card>
    </div>
  );
}

type Msg = { role: "adviseur" | "klant"; text: string };

function Roleplay() {
  const ai = useAiStatus();
  const provs = useQuery({ queryKey: ["providers", "competitors", "oldtimer", "auto"], queryFn: () => api.get<any[]>("/insights/competitors", { segment: "oldtimer", vehicle: "auto" }) });
  const personas = useQuery({ queryKey: ["personas-list"], queryFn: () => api.get<any[]>("/insights/personas/list"), staleTime: Infinity });
  const meta = useQuery({ queryKey: ["sales-meta"], queryFn: () => api.get("/sales/meta"), staleTime: Infinity });
  const [pid, setPid] = React.useState<number | null>(null), [persona, setPersona] = React.useState("");
  const [sit, setSit] = React.useState("overstap"), [style, setStyle] = React.useState("");
  const [msgs, setMsgs] = React.useState<Msg[]>([]), [text, setText] = React.useState(""), [busy, setBusy] = React.useState(false);
  const [ok, setOk] = React.useState(false), [feedback, setFeedback] = React.useState<any>(null), [cost, setCost] = React.useState(0);
  const end = React.useRef<HTMLDivElement>(null);
  React.useEffect(() => { end.current?.scrollIntoView({ behavior: "smooth", block: "nearest" }); }, [msgs]);
  const body = (m: Msg[], finish = false) => ({ provider_id: pid, vehicle: "auto", persona: persona || undefined, situation: sit, style: style || undefined, messages: m, finish });
  const onReply = (r: any, m: Msg[]) => { setCost((c) => c + (r.cost_eur || 0)); if (r.feedback) setFeedback(r.feedback); else setMsgs([...m, { role: "klant", text: r.reply }]); };
  const first = useAiAction("/ai/roleplay", { onDone: (r: any) => { setOk(true); onReply(r, []); } });
  const send = async (finish = false) => {
    const m = finish || !text.trim() ? msgs : [...msgs, { role: "adviseur" as const, text: text.trim() }];
    if (!finish) { if (!text.trim()) return; setMsgs(m); setText(""); }
    setBusy(true);
    try { onReply(await api.post("/ai/roleplay", body(m, finish)), m); } catch (e: any) { toast.error(e.message); } finally { setBusy(false); }
  };
  const reset = () => { setMsgs([]); setFeedback(null); setOk(false); setCost(0); };
  if (!ai.data) return <Loading />;
  return (
    <div className="space-y-4">
      {!ai.data.configured && <Notice tone="caution" title="AI is niet ingesteld">Het rollenspel heeft een API-sleutel nodig (Instellingen). De bezwarenquiz werkt wel zonder.</Notice>}
      <Card className="p-4">
        <div className="flex flex-wrap items-center gap-2">
          <select aria-label="Concurrent van de klant" value={pid || ""} onChange={(e) => { setPid(Number(e.target.value) || null); reset(); }} className="h-10 min-w-[220px] rounded-[12px] border-0 bg-surface px-3 text-[14px] font-semibold ring-1 ring-line">
            <option value="">Verzekeraar in het gesprek…</option>
            {(provs.data || []).map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
          </select>
          <select aria-label="Situatie" value={sit} onChange={(e) => { setSit(e.target.value); reset(); }} className="h-10 rounded-[12px] border-0 bg-surface px-3 text-[14px] font-semibold ring-1 ring-line">
            {(meta.data?.situations || []).filter((s: any) => s.sales !== false).map((s: any) => <option key={s.key} value={s.key}>{s.label}</option>)}
          </select>
          <select aria-label="Koopstijl" value={style} onChange={(e) => { setStyle(e.target.value); reset(); }} className="h-10 rounded-[12px] border-0 bg-surface px-3 text-[14px] font-semibold ring-1 ring-line">
            <option value="">Koopstijl: verrassing</option>
            {(meta.data?.styles || []).map((s: any) => <option key={s.key} value={s.key}>{s.label}</option>)}
          </select>
          {(personas.data || []).map((p) => <button key={p.key} onClick={() => { setPersona(persona === p.key ? "" : p.key); reset(); }} className={cn("rounded-full px-3 py-1 text-[12.5px] font-semibold ring-1", persona === p.key ? "bg-[#2a78d6] text-white ring-[#2a78d6]" : "bg-white text-ink-muted ring-line")}>{p.label}</button>)}
          {!ok && <Button variant="primary" className="ml-auto" disabled={!pid || !ai.data.configured} loading={first.busy} icon={<Sparkles className="h-4 w-4" />} onClick={() => first.start(body([]))}>Start oefengesprek</Button>}
          {ok && <Button variant="ghost" className="ml-auto" icon={<RotateCcw className="h-4 w-4" />} onClick={reset}>Opnieuw</Button>}
        </div>
        <p className="mt-2 text-[12px] text-ink-muted">De AI speelt een klant en gebruikt alleen de vastgelegde, publieke voorwaarden. Je ziet eerst wat er verstuurd wordt en wat het kost; daarna kost elk antwoord ongeveer hetzelfde{cost ? ` (tot nu toe € ${cost.toFixed(2)})` : ""}.</p>
      </Card>
      {ok && (
        <Card className="p-4">
          <div className="max-h-[420px] space-y-2 overflow-y-auto pr-1">
            {msgs.map((m, k) => (
              <div key={k} className={cn("flex", m.role === "adviseur" ? "justify-end" : "justify-start")}>
                <div className={cn("max-w-[78%] rounded-[16px] px-4 py-2.5 text-[14px]", m.role === "adviseur" ? "bg-[#00866f] text-white" : "bg-surface")}>{m.text}</div>
              </div>
            ))}
            {busy && <div className="text-[12.5px] text-ink-muted">Klant denkt na…</div>}
            <div ref={end} />
          </div>
          {!feedback && (
            <div className="mt-3 flex gap-2">
              <input value={text} onChange={(e) => setText(e.target.value)} onKeyDown={(e) => e.key === "Enter" && !busy && send()} placeholder="Jouw antwoord als adviseur…" aria-label="Jouw antwoord" className="h-11 flex-1 rounded-[12px] border-0 bg-surface px-3 text-[14px] ring-1 ring-line focus:outline-none focus:ring-2 focus:ring-[#00866f]" />
              <Button variant="primary" disabled={busy || !text.trim()} icon={<Send className="h-4 w-4" />} onClick={() => send()}>Stuur</Button>
              <Button variant="secondary" disabled={busy || msgs.length < 3} icon={<Flag className="h-4 w-4" />} onClick={() => send(true)}>Afronden + feedback</Button>
            </div>
          )}
        </Card>
      )}
      {feedback && (
        <Card className="p-5">
          <div className="mb-3 text-[16px] font-extrabold">Feedback van de coach</div>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            <FbList title="Ging goed" color="#00775f" items={feedback.good} />
            <FbList title="Gemist" color="#9a6300" items={(feedback.missed || []).map((m: any) => m.text)} />
            <FbList title="Niet onderbouwd" color="#c0332b" items={feedback.unsupported_claims} />
          </div>
          {feedback.tip && <p className="mt-4 rounded-[12px] bg-surface p-3 text-[14px]"><b>Tip:</b> {feedback.tip}</p>}
        </Card>
      )}
      {first.dialog}
    </div>
  );
}

function FbList({ title, color, items }: { title: string; color: string; items: string[] }) {
  return (
    <div>
      <div className="mb-1 text-[12px] font-bold uppercase tracking-wide" style={{ color }}>{title}</div>
      {items?.length ? <ul className="list-disc space-y-1 pl-4 text-[13.5px]">{items.map((x, i) => <li key={i}>{x}</li>)}</ul> : <p className="text-[13px] text-ink-muted">–</p>}
    </div>
  );
}
