import * as React from "react";
import { Link } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Check, Trash2, PhoneCall, MessagesSquare } from "lucide-react";
import { api } from "@/lib/api";
import { cn } from "@/lib/utils";
import { useMyName } from "@/lib/role";
import { Button, Card, EmptyState, Loading, Notice, PageHeader, Segmented } from "@/components/ui/primitives";

/** Opvolglijst zonder persoonsgegevens: eigen referentie, datum, concurrent en bezwaar. */
export default function FollowUps() {
  const qc = useQueryClient();
  const [name, setName] = useMyName();
  const [scope, setScope] = React.useState<"mij" | "iedereen">(name ? "mij" : "iedereen");
  const [status, setStatus] = React.useState<"open" | "afgerond">("open");
  const who = scope === "mij" ? name : "";
  const { data } = useQuery({ queryKey: ["followups", who, status], queryFn: () => api.get("/sales/followups", { adviser: who || undefined, status }) });
  const provs = useQuery({ queryKey: ["providers", "competitors", "oldtimer", "auto"], queryFn: () => api.get<any[]>("/insights/competitors", { segment: "oldtimer", vehicle: "auto" }) });
  const tomorrow = new Date(Date.now() + 86400000).toISOString().slice(0, 10);
  const [form, setForm] = React.useState({ reference: "", due_date: tomorrow, provider_id: "" });
  const refresh = () => qc.invalidateQueries({ queryKey: ["followups"] });
  const add = async () => {
    try { await api.post("/sales/followups", { ...form, provider_id: Number(form.provider_id) || undefined, adviser: name || undefined }); setForm({ ...form, reference: "" }); toast.success("Toegevoegd"); refresh(); }
    catch (e: any) { toast.error(e.message); }
  };
  const done = async (id: number) => { try { await api.patch(`/sales/followups/${id}`, { status: "afgerond" }); refresh(); } catch (e: any) { toast.error(e.message); } };
  const del = async (id: number) => { try { await api.del(`/sales/followups/${id}`); refresh(); } catch (e: any) { toast.error(e.message); } };
  return (
    <div className="mx-auto max-w-[900px]">
      <PageHeader module="opvolgen" title="Opvolgen" subtitle="Wie moet je terugbellen? Alleen met een eigen referentie (bijv. offertenummer), nooit met naam, telefoon of e-mail van de klant." />
      {!name && (
        <Notice tone="info" className="mb-4" title="Vul je voornaam in om je eigen lijst te zien">
          <NameInput onSave={(n) => { setName(n); setScope("mij"); }} />
        </Notice>
      )}
      <Card className="mb-4 p-4">
        <div className="flex flex-wrap items-center gap-2">
          <input value={form.reference} onChange={(e) => setForm({ ...form, reference: e.target.value })} placeholder="Offertenummer of eigen code" aria-label="Referentie" className="h-10 w-[200px] rounded-[10px] border-0 bg-surface px-3 text-[14px] ring-1 ring-line" />
          <input type="date" value={form.due_date} onChange={(e) => setForm({ ...form, due_date: e.target.value })} aria-label="Terugbeldatum" className="h-10 rounded-[10px] border-0 bg-surface px-3 text-[14px] ring-1 ring-line" />
          <select value={form.provider_id} onChange={(e) => setForm({ ...form, provider_id: e.target.value })} aria-label="Huidige verzekeraar" className="h-10 rounded-[10px] border-0 bg-surface px-3 text-[14px] ring-1 ring-line">
            <option value="">Huidige verzekeraar (optioneel)</option>
            {(provs.data || []).map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
          </select>
          <Button variant="primary" disabled={!form.reference} onClick={add}>Toevoegen</Button>
        </div>
      </Card>
      <div className="mb-3 flex flex-wrap items-center gap-2">
        {name && <Segmented value={scope} onChange={(v) => setScope(v)} options={[{ value: "mij", label: `Mijn lijst (${name})` }, { value: "iedereen", label: "Iedereen" }]} />}
        <Segmented value={status} onChange={(v) => setStatus(v)} options={[{ value: "open", label: "Open" }, { value: "afgerond", label: "Afgerond" }]} />
        {data && status === "open" && data.today > 0 && <span className="ml-auto flex items-center gap-1.5 text-[14px] font-bold text-[#c0332b]"><PhoneCall className="h-4 w-4" /> Vandaag terugbellen: {data.today}</span>}
      </div>
      {!data ? <Loading /> : !data.items.length ? (
        <Card><EmptyState icon={<PhoneCall className="h-6 w-6" />} title={status === "open" ? "Niemand om terug te bellen" : "Nog niets afgerond"} description="Leg een terugbelafspraak vast bij Afsluiten in de gesprekscoach, of hierboven." /></Card>
      ) : (
        <Card className="divide-y divide-line">
          {data.items.map((f: any) => (
            <div key={f.id} className="flex flex-wrap items-center gap-3 px-4 py-3">
              <div className={cn("w-[96px] shrink-0 text-[13px] font-bold tabular", f.overdue ? "text-[#c0332b]" : f.today ? "text-[#9a6300]" : "text-ink-soft")}>
                {f.today ? "Vandaag" : new Date(f.due_date).toLocaleDateString("nl-NL", { weekday: "short", day: "numeric", month: "short" })}{f.overdue ? " (te laat)" : ""}
              </div>
              <div className="min-w-0 flex-1">
                <div className="text-[14px] font-bold">{f.reference}</div>
                <div className="text-[12.5px] text-ink-muted">{[f.provider && `zit bij ${f.provider}`, f.objection_label && `bezwaar: ${f.objection_label}`, scope === "iedereen" && f.adviser].filter(Boolean).join(" · ") || "—"}</div>
              </div>
              {f.provider_id && <Link to={`/?c=${f.provider_id}&fase=${f.objection ? "bezwaren" : "opening"}`}><Button size="sm" variant="secondary" icon={<MessagesSquare className="h-3.5 w-3.5" />}>Coach</Button></Link>}
              {f.status === "open" && <Button size="sm" variant="primary" icon={<Check className="h-3.5 w-3.5" />} onClick={() => done(f.id)}>Gebeld</Button>}
              <button onClick={() => del(f.id)} aria-label="Verwijderen" className="rounded-md p-1.5 text-ink-faint hover:bg-surface hover:text-[#c0332b]"><Trash2 className="h-4 w-4" /></button>
            </div>
          ))}
        </Card>
      )}
      <p className="mt-3 text-[12px] text-ink-muted">{data?.note}</p>
    </div>
  );
}

export function NameInput({ onSave }: { onSave: (n: string) => void }) {
  const [v, setV] = React.useState("");
  return (
    <div className="mt-2 flex gap-2">
      <input value={v} onChange={(e) => setV(e.target.value)} onKeyDown={(e) => e.key === "Enter" && v.trim() && onSave(v)} placeholder="Je voornaam" aria-label="Je voornaam" className="h-9 w-[200px] rounded-[10px] border-0 bg-white px-3 text-[13px] ring-1 ring-line" />
      <Button size="sm" variant="primary" disabled={!v.trim()} onClick={() => onSave(v)}>Opslaan</Button>
    </div>
  );
}
