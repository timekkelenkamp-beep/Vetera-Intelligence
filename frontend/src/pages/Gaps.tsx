import * as React from "react";
import { VehicleIcon, VEHICLE_LABEL } from "@/components/VehicleIcon";

const VEHICLE_OPTIONS = ["auto", "motor", "bromfiets"].map((v) => ({ value: v, label: <><VehicleIcon kind={v} className="h-4 w-4" />{VEHICLE_LABEL[v]}</> }));
import { useNavigate } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Check, Search, MessageSquareWarning, ArrowRight } from "lucide-react";
import { api } from "@/lib/api";
import { useRole } from "@/lib/role";
import { cn, relative } from "@/lib/utils";
import { ProviderLogo } from "@/components/common";
import { Dialog } from "@/components/ui/overlay";
import { Button, Card, EmptyState, Loading, Notice, PageHeader, Segmented, Textarea } from "@/components/ui/primitives";

const STATUSES = [
  { value: "gedekt", label: "Gedekt" }, { value: "voorwaardelijk", label: "Onder voorwaarden" },
  { value: "aanvullende_clausule", label: "Bij te verzekeren" }, { value: "uitgesloten", label: "Uitgesloten" },
];

/** Wat ontbreekt nog: per aanbieder en kenmerk, met gratis passagezoeker om gaten snel te vullen. */
export default function Gaps() {
  const nav = useNavigate();
  const [vehicle, setVehicle] = React.useState("auto");
  const [onlyCore, setOnlyCore] = React.useState(false);
  const [cell, setCell] = React.useState<any>(null);
  const { data, isLoading } = useQuery({ queryKey: ["gaps", vehicle], queryFn: () => api.get("/insights/gaps", { vehicle }), placeholderData: (p) => p });
  if (isLoading || !data) return <Loading />;
  const rows = data.features.filter((r: any) => !onlyCore || r.feature.core);
  const cols = data.providers;
  const pct = cols.length ? Math.round((cols.reduce((a: number, c: any) => a + c.known_count, 0) / (cols.length * data.total)) * 100) : 0;

  return (
    <div>
      <PageHeader module="ontbreekt" title="Wat ontbreekt" subtitle={`${pct}% van alle kenmerken is bekend. Klik op een leeg vakje: de app zoekt gratis in de opgeslagen documenten naar de passage. Adviseurs verdienen punten in de gatenjacht.`} />
      {data.feedback.length > 0 && (
        <Card className="mb-5 p-5">
          <div className="mb-2 flex items-center gap-2 text-[15px] font-extrabold"><MessageSquareWarning className="h-5 w-5 text-[#e8544e]" /> Meldingen van adviseurs</div>
          <ul className="divide-y divide-line">
            {data.feedback.map((f: any) => (
              <li key={f.id} className="flex items-center justify-between gap-3 py-2 text-[13px]">
                <span className="min-w-0"><b>{f.title}</b> <span className="text-ink-muted">· {f.body}</span></span>
                <span className="flex shrink-0 items-center gap-2 text-[12px] text-ink-muted">{relative(f.created_at)}
                  <Button size="sm" variant="ghost" onClick={() => nav(f.link)}>Bekijken <ArrowRight className="h-3.5 w-3.5" /></Button></span>
              </li>
            ))}
          </ul>
        </Card>
      )}
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <Segmented value={vehicle} onChange={setVehicle} options={VEHICLE_OPTIONS} />
        <label className="flex items-center gap-2 text-[13px] font-medium"><input type="checkbox" className="h-4 w-4 accent-[#00866f]" checked={onlyCore} onChange={(e) => setOnlyCore(e.target.checked)} /> Alleen kernkenmerken</label>
      </div>
      {!cols.length ? <Card><EmptyState title="Nog geen aanbieders" /></Card> : (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="border-collapse text-[12.5px]">
              <thead>
                <tr>
                  <th className="sticky left-0 z-10 min-w-[220px] bg-white px-4 py-2 text-left text-[11.5px] font-semibold uppercase tracking-wide text-ink-faint">Kenmerk</th>
                  {cols.map((c: any) => (
                    <th key={c.provider_id} className={cn("min-w-[64px] px-1 py-2 align-bottom", c.is_reference && "bg-[#e3f7f1]")} title={`${c.name} · ${c.product}`}>
                      <div className="flex flex-col items-center gap-1">
                        <ProviderLogo name={c.name} logoUrl={c.logo} size={24} id={c.provider_id} isReference={c.is_reference} />
                        <span className="max-w-[64px] truncate text-[10.5px] font-semibold">{c.name}</span>
                        <span className="text-[10px] font-normal text-ink-muted">{c.known_count}/{data.total}</span>
                      </div>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {rows.map((r: any) => (
                  <tr key={r.feature.id} className="border-t border-line">
                    <td className="sticky left-0 z-10 bg-white px-4 py-1.5">
                      <div className="font-semibold">{r.feature.label}</div>
                      <div className="text-[10.5px] text-ink-faint">{r.known} van {cols.length} bekend</div>
                    </td>
                    {cols.map((c: any) => {
                      const known = c.known.includes(r.feature.id);
                      return (
                        <td key={c.provider_id} className={cn("px-1 py-1 text-center", c.is_reference && "bg-[#f1fbf8]")}>
                          <button onClick={() => !known && setCell({ col: c, feature: r.feature })} disabled={known}
                            aria-label={`${r.feature.label} bij ${c.name}: ${known ? "bekend" : "onbekend, zoek passage"}`}
                            className={cn("inline-flex h-7 w-7 items-center justify-center rounded-lg", known ? "bg-[#d9f5ec] text-[#00775f]" : "bg-surface text-ink-faint hover:bg-[#fff1d9] hover:text-[#9a6300]")}>
                            {known ? <Check className="h-3.5 w-3.5" strokeWidth={3} /> : <Search className="h-3 w-3" />}
                          </button>
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}
      {cell && <SuggestDialog cell={cell} onClose={() => setCell(null)} />}
    </div>
  );
}

function SuggestDialog({ cell, onClose }: { cell: any; onClose: () => void }) {
  const qc = useQueryClient();
  const { data, isLoading } = useQuery({ queryKey: ["suggest", cell.col.product_id, cell.feature.id],
    queryFn: () => api.get<any[]>("/insights/gaps/suggest", { product_id: cell.col.product_id, feature_id: cell.feature.id }) });
  const [pick, setPick] = React.useState<number | null>(null);
  const [quote, setQuote] = React.useState("");
  const [status, setStatus] = React.useState("gedekt");
  const [value, setValue] = React.useState("");
  const [busy, setBusy] = React.useState(false);
  const [role] = useRole();
  const advisor = role === "adviseur";
  const [who, setWho] = React.useState(() => { try { return localStorage.getItem("vi-quiz-name") || ""; } catch { return ""; } });
  const choose = (i: number) => { setPick(i); setQuote((data![i].snippet || "").slice(0, 300)); };
  const save = async () => {
    const s = data![pick!];
    setBusy(true);
    try {
      if (advisor) {
        try { localStorage.setItem("vi-quiz-name", who); } catch { /* geen opslag beschikbaar */ }
        await api.post("/insights/gaps/propose", { product_id: cell.col.product_id, feature_id: cell.feature.id, status, value_text: value || null,
          quote, document_version_id: s.version_id, page_number: s.page_number, article: s.article, contributor: who });
        toast.success("Voorstel ingediend: de teamleider beoordeelt het. +1 punt, +3 na goedkeuring");
      } else {
        await api.post("/findings", { product_id: cell.col.product_id, feature_id: cell.feature.id, status, value_text: value || null,
          quote, document_version_id: s.version_id, page_number: s.page_number, article: s.article,
          explanation: "Overgenomen via ‘Wat ontbreekt’ (passagezoeker) en door een mens beoordeeld." });
        toast.success("Bevinding vastgelegd");
      }
      ["hunt-board", "review", "gaps", "talkcard", "teamlead", "overview", "findings"].forEach((k) => qc.invalidateQueries({ queryKey: [k] }));
      onClose();
    } catch (e: any) { toast.error(e.message); } finally { setBusy(false); }
  };
  return (
    <Dialog open onOpenChange={(v) => !v && onClose()} size="lg" title={`${cell.feature.label} · ${cell.col.name}`}
      description="Gevonden passages in de opgeslagen documenten. Kies de juiste, maak het citaat korter als dat nodig is en geef aan wat er staat."
      footer={<><Button variant="ghost" onClick={onClose}>Annuleren</Button><Button variant="primary" disabled={pick === null || quote.length < 8 || (advisor && !who.trim())} loading={busy} onClick={save}>{advisor ? "Voorstel indienen" : "Vastleggen"}</Button></>}>
      {isLoading ? <Loading /> : !data?.length ? (
        <Notice tone="neutral">Geen passage gevonden in de opgeslagen documenten. Mogelijk staat het alleen in de polisvoorwaarden die nog niet zijn opgehaald, of het staat er niet in. Ontbreken betekent niet ‘niet verzekerd’.</Notice>
      ) : (
        <div className="space-y-4">
          <ul className="max-h-[300px] space-y-2 overflow-y-auto pr-1">
            {data.map((s: any, i: number) => (
              <li key={i}>
                <button onClick={() => choose(i)} className={cn("w-full rounded-xl p-3 text-left text-[12.5px] ring-1 transition-colors", pick === i ? "bg-[#e3f7f1] ring-[#00866f]" : "bg-white ring-line hover:bg-surface")}>
                  <div className="mb-1 text-[11.5px] font-semibold text-ink-muted">{s.document} · p. {s.page_number}{s.article ? ` · art. ${s.article}` : ""}</div>
                  <div className="leading-relaxed text-ink-soft">{s.snippet}</div>
                </button>
              </li>
            ))}
          </ul>
          {pick !== null && (
            <div className="space-y-3 rounded-xl bg-surface p-3">
              <div>
                <div className="mb-1 text-[12px] font-semibold">Citaat (letterlijk uit het document)</div>
                <Textarea rows={3} value={quote} onChange={(e) => setQuote(e.target.value)} aria-label="Citaat" />
              </div>
              <div className="flex flex-wrap gap-2">{STATUSES.map((s) => (
                <button key={s.value} onClick={() => setStatus(s.value)} className={cn("h-8 rounded-[10px] px-3 text-[12.5px] font-semibold ring-1", status === s.value ? "bg-ink text-white ring-ink" : "bg-white ring-line")}>{s.label}</button>
              ))}</div>
              {advisor && <input value={who} onChange={(e) => setWho(e.target.value)} placeholder="Je voornaam (voor de gatenjacht)" aria-label="Je voornaam" maxLength={60}
                className="h-9 w-full rounded-[10px] border-0 bg-white px-3 text-[13px] ring-1 ring-line focus:outline-none focus:ring-2 focus:ring-[#00866f]" />}
              <input value={value} onChange={(e) => setValue(e.target.value)} placeholder="Korte waarde, bijv. ‘€ 150’ of ‘max. 7.500 km’ (optioneel)" aria-label="Waarde"
                className="h-9 w-full rounded-[10px] border-0 bg-white px-3 text-[13px] ring-1 ring-line focus:outline-none focus:ring-2 focus:ring-[#00866f]" />
            </div>
          )}
        </div>
      )}
    </Dialog>
  );
}
