import * as React from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { CheckCircle2, XCircle, Trophy, RotateCcw } from "lucide-react";
import { api } from "@/lib/api";
import { cn } from "@/lib/utils";
import { VehicleIcon, VEHICLE_LABEL } from "@/components/VehicleIcon";
import { ProviderLogo, SourceRef } from "@/components/common";
import { Button, Card, EmptyState, Loading, PageHeader, Segmented } from "@/components/ui/primitives";

const NAME_KEY = "vi-quiz-name";
const VEHICLE_OPTIONS = ["auto", "motor", "bromfiets"].map((v) => ({ value: v, label: <><VehicleIcon kind={v} className="h-4 w-4" />{VEHICLE_LABEL[v]}</> }));

/** Ken je concurrent: korte quiz uit de vastgelegde voorwaarden, met scorebord voor de teamleider. */
export default function Quiz({ embedded }: { embedded?: boolean } = {}) {
  const qc = useQueryClient();
  const [vehicle, setVehicle] = React.useState("auto");
  const [round, setRound] = React.useState(0);
  const { data, isLoading } = useQuery({ queryKey: ["quiz", vehicle, round], queryFn: () => api.get<any[]>("/insights/quiz", { vehicle, n: 8 }), staleTime: Infinity });
  const [i, setI] = React.useState(0);
  const [picked, setPicked] = React.useState<number | null>(null);
  const [score, setScore] = React.useState(0);
  const [name, setName] = React.useState(() => { try { return localStorage.getItem(NAME_KEY) || ""; } catch { return ""; } });
  const [saved, setSaved] = React.useState(false);
  React.useEffect(() => { setI(0); setPicked(null); setScore(0); setSaved(false); }, [vehicle, round]);

  if (isLoading) return <Loading />;
  const qs = data || [];
  const done = qs.length > 0 && i >= qs.length;
  const q = qs[i];
  const choose = (k: number) => { if (picked !== null) return; setPicked(k); if (k === q.answer) setScore((s) => s + 1); };
  const save = async () => {
    try {
      localStorage.setItem(NAME_KEY, name);
    } catch { /* geen opslag beschikbaar */ }
    try {
      await api.post("/insights/quiz/results", { name, score, total: qs.length });
      setSaved(true);
      toast.success("Score opgeslagen");
      qc.invalidateQueries({ queryKey: ["quiz-board"] });
    } catch (e: any) { toast.error(e.message); }
  };

  return (
    <div className={embedded ? "" : "mx-auto max-w-[760px]"}>
      {!embedded && <PageHeader module="quiz" title="Ken je concurrent" subtitle="Acht vragen uit de vastgelegde voorwaarden. Na elke vraag zie je de passage uit het document." />}
      <div className="mb-5"><Segmented value={vehicle} onChange={setVehicle} options={VEHICLE_OPTIONS} /></div>
      {!qs.length ? <Card><EmptyState title="Nog te weinig gegevens" description="Er zijn meer vastgelegde kenmerken nodig om vragen te maken." /></Card> : done ? (
        <Card className="p-8 text-center">
          <Trophy className="mx-auto h-10 w-10 text-[#e0a800]" />
          <div className="mt-3 text-[40px] font-extrabold tabular leading-none">{score} / {qs.length}</div>
          <p className="mt-2 text-ink-muted">{score === qs.length ? "Foutloos, knap!" : score >= qs.length * 0.75 ? "Sterk, je kent de markt." : score >= qs.length / 2 ? "Goed bezig. Nog een rondje?" : "Er valt nog wat te leren. Probeer het nog eens."}</p>
          {!saved ? (
            <div className="mx-auto mt-5 flex max-w-[380px] gap-2">
              <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Je voornaam" aria-label="Je voornaam" maxLength={60}
                className="h-10 flex-1 rounded-[10px] border-0 bg-white px-3 text-[14px] ring-1 ring-line focus:outline-none focus:ring-2 focus:ring-[#00866f]" />
              <Button variant="primary" disabled={!name.trim()} onClick={save}>Opslaan</Button>
            </div>
          ) : <p className="mt-4 text-[13px] text-ink-muted">Opgeslagen. Je teamleider ziet het op het scorebord.</p>}
          <Button className="mt-5" variant="outline" icon={<RotateCcw className="h-4 w-4" />} onClick={() => setRound((r) => r + 1)}>Nieuwe ronde</Button>
        </Card>
      ) : (
        <Card className="p-6">
          <div className="mb-4 flex items-center justify-between text-[12.5px] font-semibold text-ink-muted">
            <span>Vraag {i + 1} van {qs.length}</span><span className="tabular">Score {score}</span>
          </div>
          <div className="mb-4 h-1.5 rounded-full bg-surface"><div className="h-1.5 rounded-full bg-[#00a383] transition-all" style={{ width: `${(i / qs.length) * 100}%` }} /></div>
          <div className="mb-5 flex items-center gap-3">
            <ProviderLogo name={q.provider} logoUrl={q.logo} size={40} id={q.provider_id} isReference={q.is_reference} />
            <div className="text-[18px] font-extrabold leading-snug">{q.question}</div>
          </div>
          <div className="grid gap-2">
            {q.options.map((o: string, k: number) => {
              const right = picked !== null && k === q.answer;
              const wrong = picked === k && k !== q.answer;
              return (
                <button key={k} onClick={() => choose(k)} disabled={picked !== null}
                  className={cn("flex items-center justify-between rounded-[14px] px-4 py-3 text-left text-[14.5px] font-semibold ring-1 transition-colors",
                    right ? "bg-[#e3f7f1] text-[#00775f] ring-[#00866f]" : wrong ? "bg-[#fcefed] text-[#c0332b] ring-[#e8544e]" : "bg-white ring-line hover:bg-surface")}>
                  <span>{o}</span>
                  {right && <CheckCircle2 className="h-5 w-5" />}{wrong && <XCircle className="h-5 w-5" />}
                </button>
              );
            })}
          </div>
          {picked !== null && (
            <div className="mt-5 space-y-3">
              {q.quote && <blockquote className="rounded-[12px] bg-surface px-4 py-3 text-[13px] italic leading-relaxed text-ink-soft">“{q.quote}”{q.source && <span className="not-italic"> <SourceRef versionId={q.source.version_id} page={q.source.page} quote={q.quote} /></span>}</blockquote>}
              <div className="flex justify-end"><Button variant="primary" onClick={() => { setI((x) => x + 1); setPicked(null); }}>{i + 1 === qs.length ? "Uitslag" : "Volgende"}</Button></div>
            </div>
          )}
        </Card>
      )}
    </div>
  );
}

/** Scorebord voor de teamleider (laatste 90 dagen). */
export function QuizBoard() {
  const { data } = useQuery({ queryKey: ["quiz-board"], queryFn: () => api.get<any[]>("/insights/quiz/board") });
  return (
    <Card className="p-5">
      <div className="mb-1 flex items-center gap-2 text-[15px] font-extrabold"><Trophy className="h-5 w-5 text-[#e0a800]" /> Ken je concurrent: scorebord</div>
      {!data?.length ? <p className="text-[13px] text-ink-muted">Nog geen quizrondes gespeeld (laatste 90 dagen). Adviseurs vinden de quiz onder ‘Meer’ → Quiz.</p> : (
        <ol className="mt-2 divide-y divide-line">
          {data.map((r, k) => (
            <li key={r.name} className="flex items-center gap-3 py-2 text-[13.5px]">
              <span className={cn("flex h-6 w-6 items-center justify-center rounded-full text-[12px] font-bold", k === 0 ? "bg-[#e0a800] text-white" : "bg-surface text-ink-muted")}>{k + 1}</span>
              <span className="flex-1 font-semibold">{r.name}</span>
              <span className="text-[12px] text-ink-muted">{r.rounds} {r.rounds === 1 ? "ronde" : "rondes"} · beste {r.best}%</span>
              <span className="w-12 text-right font-extrabold tabular">{r.pct}%</span>
            </li>
          ))}
        </ol>
      )}
    </Card>
  );
}
