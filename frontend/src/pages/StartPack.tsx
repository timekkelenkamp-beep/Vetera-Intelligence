import * as React from "react";
import { useNavigate } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { RefreshCw, Sparkles, CheckCircle2, CircleDashed, Ban, Trash2, ArrowRight } from "lucide-react";
import { api } from "@/lib/api";
import { eur } from "@/lib/utils";
import { useAiAction, AiOff } from "@/components/AiAction";
import { JobProgress, useJob } from "@/components/Job";
import { ProviderLogo } from "@/components/common";
import { Dialog } from "@/components/ui/overlay";
import { Button, Card, Input, Loading, Notice, PageHeader } from "@/components/ui/primitives";

/** Startpakket: Vetera en vaste concurrenten klaarzetten, voorwaarden ophalen, daarna (na akkoord) AI-vergelijking. */
export default function StartPack() {
  const nav = useNavigate();
  const qc = useQueryClient();
  const st = useQuery({ queryKey: ["startpack"], queryFn: () => api.get("/startpack/status"), refetchInterval: 15_000 });
  const [jobId, setJobId] = React.useState<number | null>(null);
  const [aiJobId, setAiJobId] = React.useState<number | null>(null);
  const [result, setResult] = React.useState<any>(null);
  const [aiResult, setAiResult] = React.useState<any>(null);
  const [confirmReset, setConfirmReset] = React.useState(false);
  const [word, setWord] = React.useState("");
  const refresh = () => ["startpack", "providers", "teamlead", "talkcard", "overview", "dashboard", "documents"].forEach((k) => qc.invalidateQueries({ queryKey: [k] }));
  const job = useJob(jobId, (j) => { setJobId(null); refresh(); j.status === "klaar" ? setResult(j.result) : toast.error(j.error || "Ophalen mislukt"); });
  const aiJob = useJob(aiJobId, (j) => { setAiJobId(null); refresh(); j.status === "klaar" ? setAiResult(j.result) : toast.error(j.error || "Vergelijking mislukt"); });
  const ai = useAiAction("/startpack/analyze", { onDone: (r: any) => setAiJobId(r.job_id) });

  const fetchAll = async (reset: boolean) => {
    try {
      const r = await api.post("/startpack/fetch", reset ? { reset: true, confirm: word } : {});
      setConfirmReset(false); setWord(""); setResult(null); setJobId(r.job_id);
    } catch (e: any) { toast.error(e.message); }
  };
  const rows = st.data?.providers || [];
  const active = rows.filter((r: any) => r.status === "actief");
  const docs = active.reduce((a: number, r: any) => a + r.documents, 0);
  const finds = active.reduce((a: number, r: any) => a + r.findings, 0);
  const busy = !!jobId || !!aiJobId;

  return (
    <div>
      <PageHeader module="startpakket" title="Startpakket" subtitle="Vetera en de belangrijkste concurrenten met hun actuele voorwaarden, rechtstreeks van hun eigen websites." />
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <StepCard n={1} title="Concurrenten klaarzetten" done={active.length > 1} color="#7b5cf0"
          text={`${active.length} actieve aanbieders, waaronder Vetera.`} />
        <StepCard n={2} title="Voorwaarden ophalen" done={docs > 0} color="#2a78d6"
          text={docs ? `${docs} documenten opgehaald (verzekeringskaarten, voorwaarden, productpagina's).` : "Nog niets opgehaald."}
          action={<Button variant={docs ? "outline" : "primary"} icon={<RefreshCw className="h-4 w-4" />} disabled={busy} onClick={() => fetchAll(false)}>{docs ? "Opnieuw ophalen" : "Alles ophalen"}</Button>} />
        <StepCard n={3} title="Vergelijking maken" done={finds > 0} color="#00a383"
          text={finds ? `${finds} bevindingen vastgelegd. Nieuwe documenten kun je hier opnieuw laten lezen.` : "AI leest de korte documenten en vult de vergelijking. Je ziet eerst de kosten."}
          action={ai.allowed ? <Button variant={finds ? "outline" : "primary"} icon={<Sparkles className="h-4 w-4" />} disabled={busy || !docs} loading={ai.busy} onClick={() => ai.start({})}>Vergelijking maken</Button> : <AiOff />} />
      </div>

      {jobId && <Card className="mt-5 p-5"><JobProgress job={job} title="Voorwaarden ophalen" /></Card>}
      {aiJobId && <Card className="mt-5 p-5"><JobProgress job={aiJob} title="Vergelijking maken met AI" /></Card>}
      {result && (
        <Notice tone="positive" className="mt-5" icon={<CheckCircle2 />} title="Ophalen klaar">
          {result.providers.filter((p: any) => p.ok).length} van {result.providers.length} aanbieders gelukt{result.reset ? `; back-up gemaakt (${result.reset.backup})` : ""}. Volgende stap: vergelijking maken.
        </Notice>
      )}
      {aiResult && (
        <Notice tone="positive" className="mt-5" icon={<CheckCircle2 />} title="Vergelijking klaar">
          {aiResult.ok} documenten gelezen{aiResult.failed ? `, ${aiResult.failed} mislukt` : ""} · kosten ≈ {eur(aiResult.cost_eur)}.{" "}
          <button className="font-semibold underline" onClick={() => nav("/")}>Bekijk het overzicht</button>
        </Notice>
      )}

      <Card className="mt-6 overflow-hidden">
        <div className="px-5 pt-4 pb-2 text-[15px] font-extrabold">Aanbieders</div>
        {st.isLoading ? <Loading /> : (
          <table className="w-full text-[13.5px]">
            <thead><tr className="text-left text-[11.5px] font-semibold uppercase tracking-wide text-ink-faint">
              <th className="px-5 py-2">Aanbieder</th><th className="px-3 py-2">Website</th><th className="px-3 py-2 text-right">Producten</th><th className="px-3 py-2 text-right">Documenten</th><th className="px-5 py-2 text-right">Bevindingen</th>
            </tr></thead>
            <tbody>
              {rows.map((r: any) => (
                <tr key={r.id} className="cursor-pointer border-t border-line hover:bg-surface/60" onClick={() => nav(`/concurrenten/${r.id}`)}>
                  <td className="px-5 py-2.5">
                    <div className="flex items-center gap-2.5 font-semibold">
                      <ProviderLogo name={r.name} logoUrl={r.logo} size={26} id={r.id} isReference={r.is_reference} />
                      {r.name}
                      {r.market !== "NL" && <span className="rounded bg-surface px-1.5 text-[11px] font-bold text-ink-muted">{r.market}</span>}
                      {r.segments?.filter((x: string) => x !== "oldtimer").map((x: string) => <span key={x} className="rounded-full bg-[#f4f1ff] px-2 py-0.5 text-[11px] font-semibold text-[#6a4be6]">{x}</span>)}
                      {r.status === "afgewezen" && <span className="inline-flex items-center gap-1 rounded-full bg-surface px-2 py-0.5 text-[11px] font-medium text-ink-muted" title={r.note}><Ban className="h-3 w-3" /> niet vergeleken</span>}
                    </div>
                    {r.status === "afgewezen" && <div className="mt-0.5 pl-9 text-[11.5px] text-ink-muted">{r.note}</div>}
                  </td>
                  <td className="max-w-[260px] truncate px-3 py-2.5 text-ink-muted">{r.website?.replace(/^https?:\/\/(www\.)?/, "")}</td>
                  <td className="px-3 py-2.5 text-right tabular">{r.products}</td>
                  <td className="px-3 py-2.5 text-right tabular">{r.documents}</td>
                  <td className="px-5 py-2.5 text-right tabular">{r.findings || <span className="text-ink-faint">–</span>}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Card>

      {st.data?.not_included?.length > 0 && (
        <Card className="mt-6 p-5">
          <div className="text-[15px] font-extrabold">Gezocht, maar niet opgenomen</div>
          <ul className="mt-2 space-y-1 text-[13px]">
            {st.data.not_included.map((n: any) => <li key={n.name}><b>{n.name}</b> <span className="text-ink-muted">· {n.reason}</span></li>)}
          </ul>
        </Card>
      )}

      <Card className="mt-6 p-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="text-[15px] font-extrabold">Opnieuw beginnen</div>
            <p className="mt-0.5 max-w-2xl text-[13px] text-ink-muted">Wist alle concurrenten, documenten, bevindingen, premies en analyses en haalt daarna alles opnieuw op. Er wordt eerst automatisch een back-up gemaakt. Je instellingen en kenmerken blijven staan.</p>
          </div>
          <Button variant="danger" icon={<Trash2 className="h-4 w-4" />} disabled={busy} onClick={() => setConfirmReset(true)}>Opnieuw beginnen</Button>
        </div>
      </Card>

      <Dialog open={confirmReset} onOpenChange={setConfirmReset} title="Alles wissen en opnieuw ophalen?"
        description="Er wordt eerst een back-up gemaakt (Instellingen → Back-ups). Typ WISSEN om te bevestigen."
        footer={<><Button variant="ghost" onClick={() => setConfirmReset(false)}>Annuleren</Button><Button variant="danger" disabled={word !== "WISSEN"} onClick={() => fetchAll(true)}>Wissen en ophalen</Button></>}>
        <Input value={word} onChange={(e) => setWord(e.target.value)} placeholder="WISSEN" aria-label="Bevestiging" autoFocus />
      </Dialog>
      {ai.dialog}
      <div className="mt-6"><Button variant="ghost" onClick={() => nav("/")}>Naar het overzicht <ArrowRight className="h-3.5 w-3.5" /></Button></div>
    </div>
  );
}

function StepCard({ n, title, text, done, color, action }: { n: number; title: string; text: string; done: boolean; color: string; action?: React.ReactNode }) {
  return (
    <Card className="flex flex-col p-5">
      <div className="flex items-center gap-3">
        <span className="flex h-9 w-9 items-center justify-center rounded-[11px] text-[15px] font-extrabold text-white" style={{ background: color }}>{n}</span>
        <span className="flex-1 text-[15px] font-extrabold">{title}</span>
        {done ? <CheckCircle2 className="h-5 w-5 text-positive" /> : <CircleDashed className="h-5 w-5 text-ink-faint" />}
      </div>
      <p className="mt-3 flex-1 text-[13px] text-ink-muted">{text}</p>
      {action && <div className="mt-4">{action}</div>}
    </Card>
  );
}


