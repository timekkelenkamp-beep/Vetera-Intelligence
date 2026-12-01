import * as React from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Check, X, SkipForward, Pencil, AlertTriangle, PartyPopper } from "lucide-react";
import { api } from "@/lib/api";
import { cn } from "@/lib/utils";
import { VehicleIcon } from "@/components/VehicleIcon";
import { ProviderLogo, SourceRef } from "@/components/common";
import { Button, Card, EmptyState, Loading, PageHeader } from "@/components/ui/primitives";

const STATUSES = [
  { value: "gedekt", label: "Gedekt" }, { value: "voorwaardelijk", label: "Onder voorwaarden" },
  { value: "aanvullende_clausule", label: "Bij te verzekeren" }, { value: "uitgesloten", label: "Uitgesloten" },
];

/** Snel beoordelen: één bevinding tegelijk, twijfelgevallen eerst. Toetsen: G goedkeuren, X klopt niet, S overslaan, C corrigeren. */
export default function Review() {
  const qc = useQueryClient();
  const [onlyDoubt, setOnlyDoubt] = React.useState(false);
  const [skipped, setSkipped] = React.useState<number[]>([]);
  const [done, setDone] = React.useState(0);
  const [busy, setBusy] = React.useState(false);
  const [edit, setEdit] = React.useState<{ status: string; value: string } | null>(null);
  const { data, isLoading, refetch } = useQuery({ queryKey: ["review", onlyDoubt], queryFn: () => api.get("/insights/review", { only_doubt: onlyDoubt, limit: 60 }) });
  const items = (data?.items || []).filter((x: any) => !skipped.includes(x.id));
  const it = items[0];

  const act = React.useCallback(async (action: "goedkeuren" | "afwijzen" | "corrigeren") => {
    if (!it || busy) return;
    setBusy(true);
    try {
      for (const id of it.ids) {
        const body: any = { action };
        if (action === "afwijzen") body.note = "Klopt niet (snel beoordelen)";
        if (action === "corrigeren" && edit) Object.assign(body, { status: edit.status, value_text: edit.value || null });
        await api.post(`/findings/${id}/review`, body);
      }
      setDone((d) => d + 1);
      setEdit(null);
      toast.success(action === "goedkeuren" ? "Goedgekeurd" : action === "afwijzen" ? "Afgewezen; het kenmerk is weer onbekend" : "Gecorrigeerd en vergrendeld", { duration: 1200 });
      await refetch();
      ["talkcard", "teamlead", "gaps", "findings"].forEach((k) => qc.invalidateQueries({ queryKey: [k] }));
    } catch (e: any) { toast.error(e.message); } finally { setBusy(false); }
  }, [it, busy, edit, refetch, qc]);

  React.useEffect(() => {
    const on = (e: KeyboardEvent) => {
      if (!it || edit || (e.target as HTMLElement)?.closest("input, textarea, [role=dialog]") || e.metaKey || e.ctrlKey) return;
      const k = e.key.toLowerCase();
      if (k === "g" || k === "enter") { e.preventDefault(); act("goedkeuren"); }
      else if (k === "x") { e.preventDefault(); act("afwijzen"); }
      else if (k === "s" || k === "arrowright") { e.preventDefault(); setSkipped((s) => [...s, it.id]); }
      else if (k === "c") { e.preventDefault(); setEdit({ status: it.status, value: it.value || "" }); }
    };
    window.addEventListener("keydown", on);
    return () => window.removeEventListener("keydown", on);
  }, [it, edit, act]);

  if (isLoading || !data) return <Loading />;
  const pct = data.total ? Math.round((data.reviewed / data.total) * 100) : 0;

  return (
    <div className="mx-auto max-w-[820px]">
      <PageHeader module="beoordelen" title="Snel beoordelen" subtitle="Klopt wat de app uit de documenten haalde? Eén bevinding tegelijk; twijfelgevallen eerst. Wat je goedkeurt, krijgt op de gesprekskaart een vinkje." />
      <Card className="mb-5 p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="text-[28px] font-extrabold tabular leading-none">{pct}%</div>
            <div className="mt-1 text-[12.5px] text-ink-muted">{data.reviewed} van {data.total} bevindingen gecontroleerd · nog {data.cards} kaarten{done ? ` · deze sessie ${done}` : ""}</div>
          </div>
          <div className="flex items-center gap-3">
            {data.doubt > 0 && <span className="flex items-center gap-1.5 rounded-full bg-[#fff1d9] px-3 py-1 text-[12.5px] font-semibold text-[#9a6300]"><AlertTriangle className="h-3.5 w-3.5" /> {data.doubt} twijfelgevallen</span>}
            <label className="flex items-center gap-2 text-[13px] font-medium"><input type="checkbox" className="h-4 w-4 accent-[#00866f]" checked={onlyDoubt} onChange={(e) => { setOnlyDoubt(e.target.checked); setSkipped([]); }} /> Alleen twijfel</label>
          </div>
        </div>
        <div className="mt-3 h-2 rounded-full bg-surface"><div className="h-2 rounded-full bg-[#7b5cf0] transition-all" style={{ width: `${pct}%` }} /></div>
      </Card>

      {!it ? (
        <Card><EmptyState icon={<PartyPopper className="h-6 w-6" />} title={skipped.length ? "Alles bekeken (op de overgeslagen kaarten na)" : "Niets meer te beoordelen"}
          description={skipped.length ? `${skipped.length} overgeslagen. Ververs de pagina om ze opnieuw te zien.` : "Alle bevindingen zijn door een mens gecontroleerd."} /></Card>
      ) : (
        <Card className="overflow-hidden">
          <div className="flex items-center gap-3 border-b border-line px-6 py-4">
            <ProviderLogo name={it.provider} logoUrl={it.logo} size={36} id={it.provider_id} isReference={it.is_reference} />
            <div className="min-w-0 flex-1">
              <div className="text-[13px] font-semibold text-ink-muted">{it.provider} · {it.level_label}</div>
              <div className="text-[20px] font-extrabold leading-tight">{it.feature}</div>
            </div>
            <div className="flex gap-1 text-ink-muted" title={it.products.join(", ")}>{it.vehicles.map((v: string) => <VehicleIcon key={v} kind={v} className="h-5 w-5" />)}</div>
          </div>
          {it.contributor && <div className="bg-[#e3f7f1] px-6 py-2 text-[13px] font-semibold text-[#00775f]">Voorstel van {it.contributor} (gatenjacht): bij goedkeuring 3 punten</div>}
          {it.flags.length > 0 && (
            <div className="space-y-1 bg-[#fff1d9] px-6 py-3 text-[13px] font-semibold text-[#9a6300]">
              {it.flags.map((f: any, i: number) => <div key={i} className="flex items-center gap-2"><AlertTriangle className="h-4 w-4 shrink-0" />{f.text}</div>)}
            </div>
          )}
          <div className="space-y-4 px-6 py-5">
            <div>
              <div className="text-[11.5px] font-semibold uppercase tracking-wide text-ink-faint">De app leest</div>
              <div className="mt-1 text-[18px] font-bold">{it.status_label}{it.value && <span className="text-ink-soft">: {it.value}</span>}</div>
              {it.siblings.length > 0 && <div className="mt-1 text-[12.5px] text-ink-muted">Andere niveaus: {it.siblings.map((s: any) => `${s.level_label}: ${s.value || s.status_label.toLowerCase()}`).join(" · ")}</div>}
            </div>
            {it.quote && (
              <div>
                <div className="flex items-center gap-2 text-[11.5px] font-semibold uppercase tracking-wide text-ink-faint">Letterlijk in het document <SourceRef versionId={it.version_id} page={it.page} quote={it.quote} label="open document" /></div>
                <blockquote className="mt-1 rounded-[12px] bg-surface px-4 py-3 text-[13.5px] leading-relaxed">
                  {it.context ? <Highlighted text={it.context} quote={it.quote} /> : <>“{it.quote}”</>}
                </blockquote>
              </div>
            )}
            {it.products.length > 1 && <div className="text-[12px] text-ink-muted">Geldt voor {it.products.length} producten: {it.products.join(", ")}. Je beoordeling geldt voor allemaal.</div>}
            {edit && (
              <div className="space-y-3 rounded-[12px] bg-surface p-4">
                <div className="flex flex-wrap gap-2">{STATUSES.map((s) => (
                  <button key={s.value} onClick={() => setEdit({ ...edit, status: s.value })} className={cn("h-8 rounded-[10px] px-3 text-[12.5px] font-semibold ring-1", edit.status === s.value ? "bg-ink text-white ring-ink" : "bg-white ring-line")}>{s.label}</button>
                ))}</div>
                <input autoFocus value={edit.value} onChange={(e) => setEdit({ ...edit, value: e.target.value })} aria-label="Waarde" placeholder="Korte waarde, bijv. ‘max. 7.500 km’"
                  onKeyDown={(e) => { if (e.key === "Enter") act("corrigeren"); if (e.key === "Escape") setEdit(null); }}
                  className="h-10 w-full rounded-[10px] border-0 bg-white px-3 text-[14px] ring-1 ring-line focus:outline-none focus:ring-2 focus:ring-[#00866f]" />
                <div className="flex justify-end gap-2"><Button variant="ghost" onClick={() => setEdit(null)}>Annuleren</Button><Button variant="primary" loading={busy} onClick={() => act("corrigeren")}>Correctie opslaan</Button></div>
              </div>
            )}
          </div>
          {!edit && (
            <div className="grid grid-cols-2 gap-2 border-t border-line bg-surface/50 p-4 sm:grid-cols-4">
              <Key k="G" label="Klopt" icon={<Check className="h-4 w-4" />} tone="good" onClick={() => act("goedkeuren")} disabled={busy} />
              <Key k="X" label="Klopt niet" icon={<X className="h-4 w-4" />} tone="bad" onClick={() => act("afwijzen")} disabled={busy} />
              <Key k="C" label="Corrigeren" icon={<Pencil className="h-4 w-4" />} onClick={() => setEdit({ status: it.status, value: it.value || "" })} disabled={busy} />
              <Key k="S" label="Overslaan" icon={<SkipForward className="h-4 w-4" />} onClick={() => setSkipped((s) => [...s, it.id])} disabled={busy} />
            </div>
          )}
        </Card>
      )}
      <p className="mt-4 text-[12px] text-ink-muted">‘Klopt niet’ zet de bevinding opzij; het kenmerk wordt dan weer ‘onbekend’ (ontbreken betekent niet ‘niet verzekerd’). Goedgekeurd en gecorrigeerd wordt vergrendeld en nooit automatisch overschreven.</p>
    </div>
  );
}

function Key({ k, label, icon, tone, onClick, disabled }: { k: string; label: string; icon: React.ReactNode; tone?: "good" | "bad"; onClick: () => void; disabled?: boolean }) {
  return (
    <button onClick={onClick} disabled={disabled}
      className={cn("flex h-12 items-center justify-center gap-2 rounded-[12px] text-[14px] font-bold ring-1 transition-colors disabled:opacity-50",
        tone === "good" ? "bg-[#00866f] text-white ring-[#00866f] hover:bg-[#00775f]" : tone === "bad" ? "bg-white text-[#c0332b] ring-line hover:bg-[#fcefed]" : "bg-white text-ink ring-line hover:bg-surface")}>
      {icon}{label}<kbd className={cn("ml-1 rounded px-1.5 font-sans text-[11px]", tone === "good" ? "bg-white/20" : "bg-surface text-ink-muted")}>{k}</kbd>
    </button>
  );
}

/** Context met het citaat gemarkeerd (op de eerste woorden, zodat afbreekstreepjes niet storen). */
function Highlighted({ text, quote }: { text: string; quote: string }) {
  const head = quote.split(/\s+/).slice(0, 5).join(" ");
  const i = text.toLowerCase().indexOf(head.toLowerCase());
  if (i < 0) return <>{text}</>;
  const end = Math.min(text.length, i + quote.length);
  return <>{text.slice(0, i)}<mark className="mark-hit">{text.slice(i, end)}</mark>{text.slice(end)}</>;
}
