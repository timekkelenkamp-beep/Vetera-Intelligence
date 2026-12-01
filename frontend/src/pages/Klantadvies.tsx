import { useSearchParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { Printer, CheckCircle2, XCircle, HelpCircle, AlertTriangle } from "lucide-react";
import { api } from "@/lib/api";
import { ProviderLogo } from "@/components/common";
import { VehicleIcon, VEHICLE_LABEL } from "@/components/VehicleIcon";
import { Loading } from "@/components/ui/primitives";

const VERDICT: Record<string, { label: string; color: string; icon: any }> = {
  past: { label: "past", color: "#00775f", icon: CheckCircle2 },
  let_op: { label: "past, let op", color: "#9a6300", icon: AlertTriangle },
  onbekend: { label: "nog onbekend", color: "#6b6883", icon: HelpCircle },
  past_niet: { label: "past niet", color: "#c0332b", icon: XCircle },
};

export function adviceParams(p: { vehicle: string; level?: string; year?: string; km?: string; daily?: boolean; age?: string; competitor?: number | null }) {
  return {
    vehicle: p.vehicle, level: p.level || undefined, build_year: Number(p.year) || undefined, km: Number(p.km) || undefined,
    daily: !!p.daily, driver_age: Number(p.age) || undefined, competitor_id: p.competitor || undefined,
  };
}

function Verdict({ r, name }: { r: any; name: string }) {
  if (!r) return null;
  const v = VERDICT[r.verdict];
  return (
    <div className="rounded-[14px] bg-surface p-3">
      <div className="flex items-center gap-1.5 text-[14px] font-bold" style={{ color: v.color }}><v.icon className="h-4 w-4" />{name}: {v.label}</div>
      {[...r.reasons, ...r.warnings].map((x: string) => <div key={x} className="mt-0.5 text-[12.5px] text-ink-soft">• {x}</div>)}
      {r.unknown.length > 0 && <div className="mt-0.5 text-[12px] text-ink-muted">Nog niet vastgesteld: {r.unknown.join(", ")}</div>}
    </div>
  );
}

/** De kern van het klantadvies; gebruikt op het scherm en in de afdrukversie. */
export function AdviceSummary({ data }: { data: any }) {
  const name = data.competitor_name;
  const Row = ({ x }: { x: any }) => <li className="text-[13px] leading-snug"><b>{x.feature}</b>: Vetera {x.vetera}; {name} {x.other}</li>;
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <Verdict r={data.vetera} name="Vetera" />
        {data.competitor ? <Verdict r={data.competitor} name={name} /> : name && <div className="rounded-[14px] bg-surface p-3 text-[13px] text-ink-muted">{name}: geen passend product vastgelegd.</div>}
      </div>
      {data.ready && (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <section>
            <h3 className="mb-1.5 text-[13.5px] font-extrabold text-[#00866f]">Waarom Vetera voor deze klant</h3>
            {data.vetera_better.length ? <ul className="space-y-1">{data.vetera_better.map((x: any) => <Row key={x.key} x={x} />)}</ul> : <p className="text-[13px] text-ink-muted">Geen aantoonbaar voordeel vastgesteld.</p>}
          </section>
          <section>
            <h3 className="mb-1.5 text-[13.5px] font-extrabold text-[#c0332b]">Waar {name} sterker is</h3>
            {data.competitor_better.length ? <ul className="space-y-1">{data.competitor_better.map((x: any) => <Row key={x.key} x={x} />)}</ul> : <p className="text-[13px] text-ink-muted">Niets aantoonbaars vastgesteld.</p>}
          </section>
        </div>
      )}
      {data.answers.length > 0 && (
        <section className="rounded-[14px] bg-[#f4f1ff] p-3">
          <h3 className="mb-1 text-[13.5px] font-extrabold text-[#4b32b8]">Als de klant zegt…</h3>
          {data.answers.map((a: any, i: number) => <p key={i} className="text-[13px] leading-snug"><b>{a.claim}</b> {a.answer}</p>)}
        </section>
      )}
      {data.alternatives.length > 0 && (
        <section>
          <h3 className="mb-1 text-[13.5px] font-extrabold">Andere aanbieders waar dit profiel past</h3>
          <p className="text-[13px] text-ink-soft">{data.alternatives.map((a: any) => a.name + (a.verdict === "let_op" ? " (let op)" : "")).join(", ")}</p>
        </section>
      )}
    </div>
  );
}

/** Afdrukbare samenvatting van het klantgesprek (A4). */
export default function Klantadvies() {
  const [params] = useSearchParams();
  const q = Object.fromEntries(params.entries());
  const { data } = useQuery({ queryKey: ["advice-print", q], queryFn: () => api.get("/insights/advice", q) });
  if (!data) return <Loading />;
  const inp = data.input;
  const profile = [inp.build_year && `bouwjaar ${inp.build_year}`, inp.km && `${Number(inp.km).toLocaleString("nl-NL")} km per jaar`,
    inp.daily && "dagelijks gebruik", inp.driver_age && `bestuurder ${inp.driver_age} jaar`].filter(Boolean).join(" · ");
  return (
    <div className="mx-auto max-w-[800px] bg-white p-8 print:p-0">
      <style>{"@page { size: A4; margin: 14mm } @media print { .no-print { display:none } }"}</style>
      <div className="no-print mb-6 flex justify-end">
        <button onClick={() => window.print()} className="flex h-10 items-center gap-2 rounded-xl bg-[#00866f] px-4 text-[14px] font-bold text-white"><Printer className="h-4 w-4" /> Printen of opslaan als PDF</button>
      </div>
      <header className="mb-5 flex items-center gap-4 border-b border-line pb-4">
        {data.competitor_name && <ProviderLogo name={data.competitor_name} logoUrl={data.competitor_logo} size={44} />}
        <div className="flex-1">
          <div className="text-[12px] font-semibold uppercase tracking-wide text-ink-muted">Gesprekssamenvatting · {new Date(data.date).toLocaleDateString("nl-NL")}</div>
          <h1 className="text-[24px] font-extrabold">{data.competitor_name ? `Vetera en ${data.competitor_name}` : "Past Vetera bij deze klant?"}</h1>
          <div className="flex items-center gap-1.5 text-[13px] text-ink-muted"><VehicleIcon kind={inp.vehicle} /> {VEHICLE_LABEL[inp.vehicle]}{profile && ` · ${profile}`}</div>
        </div>
      </header>
      <AdviceSummary data={data} />
      <p className="mt-6 border-t border-line pt-3 text-[11px] text-ink-muted">{data.note}</p>
    </div>
  );
}
