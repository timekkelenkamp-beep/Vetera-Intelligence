import * as React from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { ArrowUp, ArrowDown, Minus, HelpCircle, ExternalLink, Upload } from "lucide-react";
import { api } from "@/lib/api";
import { cn } from "@/lib/utils";
import { ProviderLogo } from "@/components/common";
import { VehicleIcon, VEHICLE_LABEL } from "@/components/VehicleIcon";
import { TabPanel, Tabs } from "@/components/ui/overlay";
import { Card, EmptyState, Loading, PageHeader, Segmented } from "@/components/ui/primitives";

const VEHICLE_OPTIONS = ["auto", "motor", "bromfiets"].map((v) => ({ value: v, label: <><VehicleIcon kind={v} className="h-4 w-4" />{VEHICLE_LABEL[v]}</> }));

/** Marktinzicht voor de teamleider: klanttypes, marktstandaard, verliezen, ontwikkeling, documenten en weging. */
export default function MarketInsight() {
  const [params, setParams] = useSearchParams();
  const tab = params.get("tab") || "klanttypes";
  const [vehicle, setVehicle] = React.useState("auto");
  return (
    <div>
      <PageHeader module="marktinzicht" title="Marktinzicht" subtitle="Waar staat Vetera, voor welke klant, en waarom winnen of verliezen we? Alles op basis van vastgelegde voorwaarden; onbekend blijft onbekend."
        actions={<Segmented value={vehicle} onChange={setVehicle} options={VEHICLE_OPTIONS} />} />
      <Tabs value={tab} onValueChange={(t) => setParams({ tab: t }, { replace: true })} tabs={[
        { value: "klanttypes", label: "Per klanttype" }, { value: "standaard", label: "Marktstandaard" },
        { value: "verlies", label: "Waarom verliezen we" }, { value: "ontwikkeling", label: "Marktontwikkeling" },
        { value: "documenten", label: "Ontbrekende documenten" }, { value: "weging", label: "Weging" }, { value: "bezwaren", label: "Bezwaren" },
      ]}>
        <TabPanel value="klanttypes"><Personas vehicle={vehicle} /></TabPanel>
        <TabPanel value="standaard"><Standard vehicle={vehicle} /></TabPanel>
        <TabPanel value="verlies"><Losses vehicle={vehicle} /></TabPanel>
        <TabPanel value="ontwikkeling"><Trends /></TabPanel>
        <TabPanel value="documenten"><MissingDocs /></TabPanel>
        <TabPanel value="weging"><Weights /></TabPanel>
        <TabPanel value="bezwaren"><ObjectionBoard /></TabPanel>
      </Tabs>
    </div>
  );
}

function Personas({ vehicle }: { vehicle: string }) {
  const nav = useNavigate();
  const { data } = useQuery({ queryKey: ["personas", vehicle], queryFn: () => api.get("/insights/personas", { vehicle }) });
  const [sel, setSel] = React.useState("standaard");
  if (!data) return <Loading />;
  if (!data.personas.length) return <Card><EmptyState title="Nog geen Vetera-product" /></Card>;
  const p = data.personas.find((x: any) => x.key === sel) || data.personas[0];
  const max = Math.max(1, ...p.rows.map((r: any) => Math.abs(r.net)));
  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
        {data.personas.map((x: any) => (
          <button key={x.key} onClick={() => setSel(x.key)} className={cn("rounded-[18px] bg-white p-4 text-left shadow-soft ring-1 transition-all hover:-translate-y-[1px]", sel === x.key ? "ring-2 ring-[#7b5cf0]" : "ring-line")}>
            <div className="text-[13.5px] font-extrabold leading-tight">{x.label}</div>
            <div className="mt-2 text-[26px] font-extrabold tabular leading-none text-[#00866f]">{x.better}<span className="text-[14px] text-ink-faint">/{x.total}</span></div>
            <div className="mt-1 text-[11.5px] text-ink-muted">Vetera beter{x.worse ? ` · ${x.worse}× concurrent sterker` : ""}</div>
          </button>
        ))}
      </div>
      <Card className="p-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="text-[17px] font-extrabold">{p.label}</div>
            <div className="text-[13px] text-ink-muted">{p.hint}{p.focus.length ? ` · telt zwaar: ${p.focus.join(", ").toLowerCase()}` : ""}</div>
          </div>
          <div className="flex gap-6 text-[13px]">
            <div><div className="text-[11.5px] font-semibold uppercase tracking-wide text-ink-faint">Sterk voor deze klant</div><div className="font-semibold text-[#00775f]">{p.strengths.join(", ") || "–"}</div></div>
            <div><div className="text-[11.5px] font-semibold uppercase tracking-wide text-ink-faint">Zwak voor deze klant</div><div className="font-semibold text-[#c0332b]">{p.weaknesses.join(", ") || "–"}</div></div>
          </div>
        </div>
        <ul className="mt-4 space-y-1.5">
          {p.rows.map((r: any) => (
            <li key={r.provider_id}>
              <button onClick={() => nav(`/?c=${r.provider_id}${sel !== "standaard" ? `&k=${sel}` : ""}${vehicle !== "auto" ? `&v=${vehicle}` : ""}`)} className="grid w-full grid-cols-[200px_1fr_120px] items-center gap-3 rounded-[10px] px-2 py-1 text-left text-[13px] hover:bg-surface">
                <span className="flex items-center gap-2 truncate font-semibold"><ProviderLogo name={r.name} logoUrl={r.logo} size={22} id={r.provider_id} />{r.name}</span>
                <div className="relative h-3">
                  <div className="absolute left-1/2 top-0 h-3 w-px bg-line-strong" />
                  {r.net !== 0 && <div className="absolute top-0 h-3 rounded-full" style={r.net > 0 ? { left: "50%", width: `${(r.net / max) * 50}%`, background: "#00a383" } : { right: "50%", width: `${(-r.net / max) * 50}%`, background: "#e8544e" }} />}
                </div>
                <span className={cn("text-right tabular font-semibold", r.net > 0 ? "text-[#00775f]" : r.net < 0 ? "text-[#c0332b]" : "text-ink-muted")}>
                  {r.net > 0 ? `Vetera +${r.net}` : r.net < 0 ? `${r.name.split(" ")[0]} +${-r.net}` : "gelijk"}
                  {r.known < 40 && <span className="ml-1 text-[11px] font-normal text-ink-faint" title="Minder dan 40% van de kenmerken bekend">*</span>}
                </span>
              </button>
            </li>
          ))}
        </ul>
        <p className="mt-3 text-[11.5px] text-ink-muted">Gewogen punten op aantoonbare verschillen. Rood = concurrent sterker voor dit klanttype. * = weinig gegevens. Klik voor de gesprekskaart met dit klanttype.</p>
      </Card>
    </div>
  );
}

const POS: Record<string, { label: string; color: string; bg: string; icon: any }> = {
  boven: { label: "boven de markt", color: "#00775f", bg: "#e3f7f1", icon: ArrowUp },
  op: { label: "marktstandaard", color: "#6f6c88", bg: "#f3f2f9", icon: Minus },
  onder: { label: "onder de markt", color: "#c0332b", bg: "#ffeceb", icon: ArrowDown },
  onbekend: { label: "Vetera onbekend", color: "#9a6300", bg: "#fff1d9", icon: HelpCircle },
  te_weinig: { label: "te weinig gegevens", color: "#8f8ca6", bg: "#f3f2f9", icon: HelpCircle },
};

function Standard({ vehicle }: { vehicle: string }) {
  const nav = useNavigate();
  const { data } = useQuery({ queryKey: ["market-standard", vehicle], queryFn: () => api.get<any[]>("/insights/market-standard", { vehicle }) });
  const [only, setOnly] = React.useState("");
  if (!data) return <Loading />;
  const counts = data.reduce((a: any, x) => ({ ...a, [x.position]: (a[x.position] || 0) + 1 }), {});
  const rows = data.filter((x) => !only || x.position === only);
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2">
        {["boven", "op", "onder", "onbekend", "te_weinig"].map((k) => counts[k] ? (
          <button key={k} onClick={() => setOnly(only === k ? "" : k)} className={cn("flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[13px] font-semibold ring-1", only === k ? "ring-2 ring-ink" : "ring-transparent")} style={{ background: `color-mix(in srgb, ${POS[k].color} 12%, var(--mix-base))`, color: POS[k].color }}>
            {React.createElement(POS[k].icon, { className: "h-3.5 w-3.5" })}{counts[k]} × {POS[k].label}
          </button>
        ) : null)}
      </div>
      <Card className="divide-y divide-line">
        {rows.map((x) => {
          const pz = POS[x.position];
          return (
            <div key={x.key} className="grid grid-cols-1 gap-2 px-5 py-3 md:grid-cols-[230px_1fr_1fr_160px] md:items-center">
              <div><div className="text-[14px] font-bold">{x.feature}</div><div className="text-[11.5px] text-ink-faint">{x.known} van {x.total} aanbieders bekend</div></div>
              <div className="text-[13px]"><span className="text-[11px] font-semibold uppercase tracking-wide text-ink-faint">Markt</span><div className="font-semibold">{x.standard ?? "–"}{x.share != null && <span className="font-normal text-ink-muted"> · {x.share}%</span>}</div></div>
              <div className="text-[13px]"><span className="text-[11px] font-semibold uppercase tracking-wide text-ink-faint">Vetera</span><div className="font-semibold">{x.vetera ?? <button onClick={() => nav("/vetera")} className="font-semibold text-[#9a6300] hover:underline">onbekend: invullen</button>}</div></div>
              <span className="flex w-fit items-center gap-1 rounded-full px-2.5 py-1 text-[12px] font-bold" style={{ background: `color-mix(in srgb, ${pz.color} 12%, var(--mix-base))`, color: pz.color }}>{React.createElement(pz.icon, { className: "h-3.5 w-3.5" })}{pz.label}</span>
            </div>
          );
        })}
      </Card>
      <p className="text-[12px] text-ink-muted">Marktstandaard = wat de meeste Nederlandse aanbieders doen (bij getallen: de mediaan). Pas vanaf 3 bekende aanbieders. ‘Onder de markt’ is een aandachtspunt voor de Verbeterradar, geen productbesluit.</p>
    </div>
  );
}

function Losses({ vehicle }: { vehicle: string }) {
  const { data } = useQuery({ queryKey: ["losses", vehicle], queryFn: () => api.get("/insights/losses", { vehicle }) });
  if (!data) return <Loading />;
  if (!data.lost) return (
    <Card><EmptyState title="Nog geen verloren klanten vastgelegd" description={`Adviseurs geven na ‘Klant noemde …’ op de gesprekskaart aan hoe het afliep. ${data.kept ? `${data.kept} keer behouden; ` : ""}zodra er verloren gesprekken zijn, zie je hier per concurrent waarom.`} /></Card>
  );
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <Card className="p-4"><div className="text-[12px] text-ink-muted">Verloren (12 mnd)</div><div className="text-[28px] font-extrabold tabular text-[#c0332b]">{data.lost}</div></Card>
        <Card className="p-4"><div className="text-[12px] text-ink-muted">Behouden</div><div className="text-[28px] font-extrabold tabular text-[#00775f]">{data.kept}</div></Card>
        <Card className="p-4"><div className="text-[12px] text-ink-muted">Meest genoemde reden</div><div className="text-[18px] font-extrabold">{data.reasons[0]?.label || "–"}</div></Card>
      </div>
      <Card className="divide-y divide-line">
        {data.providers.map((p: any) => (
          <div key={p.provider_id} className="flex flex-wrap items-start gap-4 px-5 py-4">
            <ProviderLogo name={p.name} logoUrl={p.logo} size={32} id={p.provider_id} />
            <div className="min-w-0 flex-1">
              <div className="text-[14.5px] font-bold">{p.name} <span className="font-normal text-ink-muted">· {p.lost}× verloren</span></div>
              <div className="mt-0.5 text-[13px] text-ink-soft">{p.conclusion}</div>
              <div className="mt-1.5 flex flex-wrap gap-1.5">{p.reasons.map((r: any) => <span key={r.key} className="rounded-full bg-surface px-2 py-0.5 text-[11.5px] font-semibold text-ink-muted">{r.label} {r.count}×</span>)}</div>
            </div>
          </div>
        ))}
      </Card>
    </div>
  );
}

function Trends() {
  const { data } = useQuery({ queryKey: ["trends"], queryFn: () => api.get("/insights/trends") });
  if (!data) return <Loading />;
  if (!data.features.length && !data.documents_changed.length) return (
    <Card><EmptyState title="Nog geen ontwikkeling te zien" description="Zodra de broncontrole nieuwe versies van voorwaarden ophaalt, verschijnt hier per kenmerk wat er in de markt verandert (bijv. ‘3 aanbieders verhoogden het eigen risico’)." /></Card>
  );
  return (
    <div className="grid grid-cols-1 gap-5 lg:grid-cols-[1.4fr_1fr]">
      <Card className="p-5">
        <div className="mb-3 text-[15px] font-extrabold">Gewijzigde kenmerken (12 mnd)</div>
        {data.features.length ? data.features.map((f: any) => (
          <div key={f.feature} className="mb-3">
            <div className="text-[14px] font-bold">{f.feature} <span className="font-normal text-ink-muted">· {f.count}×</span></div>
            {f.changes.map((c: any, i: number) => <div key={i} className="text-[12.5px] text-ink-soft">{c.provider}: {c.from} → <b>{c.to}</b></div>)}
          </div>
        )) : <p className="text-[13px] text-ink-muted">Nieuwe documentversies gevonden, maar nog geen vastgelegde kenmerken gewijzigd.</p>}
      </Card>
      <Card className="p-5">
        <div className="mb-3 text-[15px] font-extrabold">Nieuwe documentversies</div>
        <ul className="space-y-1.5">{data.documents_changed.map((d: any) => <li key={d.name} className="flex justify-between text-[13px]"><span>{d.name}</span><b className="tabular">{d.count}</b></li>)}</ul>
      </Card>
    </div>
  );
}

function MissingDocs() {
  const nav = useNavigate();
  const { data } = useQuery({ queryKey: ["missing-docs"], queryFn: () => api.get<any[]>("/insights/documents/missing") });
  if (!data) return <Loading />;
  const lacking = data.filter((x) => x.missing.length);
  return (
    <div className="space-y-4">
      <p className="text-[13px] text-ink-muted">{lacking.length ? `${lacking.length} aanbieder(s) missen een verzekeringskaart of polisvoorwaarden. Met die documenten vult de app de meeste lege vakjes. Upload ze bij de aanbieder (Documenten) als de website automatisch ophalen niet toestaat.` : "Van alle aanbieders hebben we een verzekeringskaart en polisvoorwaarden."}</p>
      <Card className="divide-y divide-line">
        {data.map((x) => (
          <div key={x.provider_id} className="flex flex-wrap items-center gap-3 px-5 py-3">
            <ProviderLogo name={x.name} logoUrl={x.logo} size={28} id={x.provider_id} isReference={x.is_reference} />
            <div className="min-w-[160px] flex-1 text-[14px] font-bold">{x.name}</div>
            <div className="flex flex-wrap gap-1.5">
              {["verzekeringskaart", "polisvoorwaarden", "productinformatie"].map((t) => (
                <span key={t} className={cn("rounded-full px-2 py-0.5 text-[11.5px] font-semibold", x.types[t] ? "bg-[#e3f7f1] text-[#00775f]" : x.missing.includes(t) ? "bg-[#ffeceb] text-[#c0332b]" : "bg-surface text-ink-faint")}>
                  {t === "productinformatie" ? "productpagina" : t}{x.types[t] ? ` ${x.types[t]}` : x.missing.includes(t) ? " ontbreekt" : ""}
                </span>
              ))}
            </div>
            {x.missing.length > 0 && (
              <span className="flex gap-2">
                {x.website && <a href={x.website} target="_blank" rel="noreferrer" className="flex items-center gap-1 text-[12px] font-semibold text-accent hover:underline"><ExternalLink className="h-3.5 w-3.5" /> website</a>}
                <button onClick={() => nav(`/concurrenten/${x.provider_id}`)} className="flex items-center gap-1 text-[12px] font-semibold text-accent hover:underline"><Upload className="h-3.5 w-3.5" /> uploaden</button>
              </span>
            )}
          </div>
        ))}
      </Card>
    </div>
  );
}

function Weights() {
  const qc = useQueryClient();
  const { data } = useQuery({ queryKey: ["features"], queryFn: () => api.get<any[]>("/features") });
  if (!data) return <Loading />;
  const save = async (f: any, w: number) => {
    try {
      await api.patch(`/features/${f.id}`, { weight: w });
      qc.invalidateQueries({ queryKey: ["features"] });
      ["talkcard", "personas", "teamlead"].forEach((k) => qc.invalidateQueries({ queryKey: [k] }));
      toast.success(`${f.label}: ${["", "detail", "normaal", "belangrijk"][w]}`, { duration: 1200 });
    } catch (e: any) { toast.error(e.message); }
  };
  const cats = [...new Set(data.map((f) => f.category))];
  return (
    <div className="space-y-4">
      <p className="text-[13px] text-ink-muted">Hoe zwaar telt een kenmerk in het scorebord en de ranglijsten? Belangrijk = 3 punten, normaal = 2, detail = 1. Klanttypes passen dit per type nog aan.</p>
      {cats.map((c) => (
        <Card key={c} className="divide-y divide-line">
          <div className="px-5 py-2.5 text-[12px] font-bold uppercase tracking-wide text-ink-faint">{c}</div>
          {data.filter((f) => f.category === c).map((f) => (
            <div key={f.id} className="flex items-center justify-between gap-3 px-5 py-2.5">
              <span className="text-[14px] font-semibold">{f.label}</span>
              <div className="flex gap-1 rounded-[11px] bg-surface p-1">
                {[1, 2, 3].map((w) => (
                  <button key={w} onClick={() => save(f, w)} className={cn("h-8 rounded-[8px] px-3 text-[12.5px] font-semibold", (f.weight ?? 2) === w ? "bg-white text-ink shadow-soft" : "text-ink-muted hover:text-ink")}>
                    {["", "Detail", "Normaal", "Belangrijk"][w]}
                  </button>
                ))}
              </div>
            </div>
          ))}
        </Card>
      ))}
    </div>
  );
}

/** Welke bezwaren horen adviseurs, hoe vaak blijft de klant, en welke antwoorden zet de teamleider vast. */
function ObjectionBoard() {
  const qc = useQueryClient();
  const { data } = useQuery({ queryKey: ["sales-stats"], queryFn: () => api.get<any[]>("/sales/stats") });
  const meta = useQuery({ queryKey: ["sales-meta"], queryFn: () => api.get("/sales/meta"), staleTime: Infinity });
  const [draft, setDraft] = React.useState<{ key: string; text: string; situation: string } | null>(null);
  if (!data) return <Loading />;
  const sitLabel = (k: string) => meta.data?.situations.find((x: any) => x.key === k)?.short || k;
  const refresh = () => qc.invalidateQueries({ queryKey: ["sales-stats"] });
  const status = async (id: number, s: string) => { try { await api.patch(`/sales/scripts/${id}`, { status: s }); refresh(); } catch (e: any) { toast.error(e.message); } };
  const add = async () => {
    if (!draft) return;
    try { const r = await api.post("/sales/scripts", { objection_key: draft.key, text: draft.text, author: "teamleider", situation: draft.situation || undefined }); await api.patch(`/sales/scripts/${r.id}`, { status: "goedgekeurd" }); setDraft(null); refresh(); toast.success("Vastgezet"); } catch (e: any) { toast.error(e.message); }
  };
  return (
    <div className="space-y-4">
      <SituationStats />
      <p className="text-[13px] text-ink-muted">Bezwaren uit de Gesprekscoach, met hoe vaak de klant daarna bij Vetera bleef of koos. Zet antwoorden die werken vast: adviseurs zien ze dan bovenaan bij dat bezwaar.</p>
      <Card className="divide-y divide-line">
        {data.map((o) => (
          <div key={o.key} className="px-5 py-3">
            <div className="flex flex-wrap items-center gap-3">
              <div className="min-w-[200px] flex-1 text-[14px] font-bold">{o.label}</div>
              <div className="text-[12.5px] text-ink-muted tabular">{o.used}× gebruikt · {o.kept} behouden · {o.lost} verloren</div>
              <div className="w-[140px]">
                {o.rate == null ? <span className="text-[12px] text-ink-faint">nog geen afloop</span> : (
                  <div className="flex items-center gap-2"><div className="h-2 flex-1 rounded-full bg-surface"><div className="h-2 rounded-full bg-[#00a383]" style={{ width: `${o.rate}%` }} /></div><b className="text-[12.5px] tabular">{o.rate}%</b></div>
                )}
              </div>
              <button onClick={() => setDraft(draft?.key === o.key ? null : { key: o.key, text: "", situation: "" })} className="text-[12.5px] font-semibold text-accent hover:underline">Antwoord vastzetten</button>
            </div>
            {o.scripts.map((s: any) => (
              <div key={s.id} className="mt-2 flex flex-wrap items-start gap-2 rounded-[10px] bg-surface px-3 py-2 text-[13px]">
                <span className={cn("rounded-full px-2 py-0.5 text-[11px] font-bold", s.status === "goedgekeurd" ? "bg-[#e3f7f1] text-[#00775f]" : "bg-[#fff1d9] text-[#9a6300]")}>{s.status === "goedgekeurd" ? "vastgezet" : "voorstel"}</span>
                <span className="min-w-0 flex-1">“{s.text}”{s.author && <span className="text-ink-faint"> ({s.author})</span>}{s.situation && <span className="ml-1 rounded-full bg-white px-1.5 text-[11px] font-bold text-ink-muted">alleen: {sitLabel(s.situation)}</span>}</span>
                {s.status !== "goedgekeurd" && <button onClick={() => status(s.id, "goedgekeurd")} className="font-semibold text-[#00775f] hover:underline">Vastzetten</button>}
                <button onClick={() => status(s.id, "afgewezen")} className="font-semibold text-[#c0332b] hover:underline">{s.status === "goedgekeurd" ? "Weghalen" : "Afwijzen"}</button>
              </div>
            ))}
            {draft?.key === o.key && (
              <div className="mt-2 flex gap-2">
                <input autoFocus value={draft?.text || ""} onChange={(e) => setDraft({ ...draft!, text: e.target.value })} placeholder="Het antwoord dat adviseurs bovenaan zien" aria-label="Antwoord" className="h-9 flex-1 rounded-[10px] border-0 bg-surface px-3 text-[13px] ring-1 ring-line" />
                <select aria-label="Voor situatie" value={draft?.situation || ""} onChange={(e) => setDraft({ ...draft!, situation: e.target.value })} className="h-9 rounded-[10px] border-0 bg-surface px-2 text-[13px] ring-1 ring-line">
                  <option value="">Alle situaties</option>
                  {(meta.data?.situations || []).map((x: any) => <option key={x.key} value={x.key}>{x.short}</option>)}
                </select>
                <button onClick={add} className="rounded-[10px] bg-[#00866f] px-3 text-[13px] font-bold text-white">Opslaan</button>
              </div>
            )}
          </div>
        ))}
      </Card>
    </div>
  );
}

function SituationStats() {
  const { data } = useQuery({ queryKey: ["situation-stats"], queryFn: () => api.get("/sales/situation-stats") });
  if (!data) return <Loading />;
  const Block = ({ title, rows, empty }: { title: string; rows: any[]; empty: string }) => (
    <Card className="p-5">
      <div className="mb-2 text-[15px] font-extrabold">{title}</div>
      {!rows.length ? <p className="text-[13px] text-ink-muted">{empty}</p> : (
        <ul className="space-y-2">
          {rows.map((r) => (
            <li key={r.key} className="grid grid-cols-[1fr_120px] items-center gap-3 text-[13px]">
              <div className="min-w-0"><div className="truncate font-semibold">{r.label}</div><div className="text-[12px] text-ink-muted">{r.used}× · {r.kept} gekozen · {r.lost} elders{r.top_objection ? ` · vaakst: ${r.top_objection.toLowerCase()}` : ""}</div></div>
              {r.rate == null ? <span className="text-right text-[12px] text-ink-faint">nog geen afloop</span> : (
                <div className="flex items-center gap-2"><div className="h-2 flex-1 rounded-full bg-surface"><div className="h-2 rounded-full bg-[#00a383]" style={{ width: `${r.rate}%` }} /></div><b className="text-[12.5px] tabular">{r.rate}%</b></div>
              )}
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
      <Block title="Per gesprekssituatie" rows={data.situations} empty="Nog geen gesprekken met een situatie vastgelegd." />
      <Block title="Per koopstijl" rows={data.styles} empty="Nog geen gesprekken met een koopstijl vastgelegd." />
      <p className="text-[12px] text-ink-muted lg:col-span-2">Laatste {data.days} dagen, uit ‘Hoe liep het af?’ in de Gesprekscoach. Alleen situatie, koopstijl, bezwaar en afloop; nooit klantgegevens. Bij weinig gesprekken: lees dit als eerste indicatie.</p>
    </div>
  );
}
