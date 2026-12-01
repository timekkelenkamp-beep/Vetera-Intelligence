import * as React from "react";
import { useQuery } from "@tanstack/react-query";
import { CheckCircle2, XCircle, HelpCircle, AlertTriangle, Printer } from "lucide-react";
import { AdviceSummary, adviceParams } from "@/pages/Klantadvies";
import { api } from "@/lib/api";
import { cn } from "@/lib/utils";
import { ProviderLogo } from "./common";
import { Button, Card, Loading } from "./ui/primitives";

const V: Record<string, { label: string; icon: any; color: string; bg: string }> = {
  past: { label: "Past", icon: CheckCircle2, color: "#00775f", bg: "color-mix(in srgb, #00775f 13%, var(--mix-base))" },
  let_op: { label: "Past, let op", icon: AlertTriangle, color: "#9a6300", bg: "color-mix(in srgb, #9a6300 13%, var(--mix-base))" },
  onbekend: { label: "Nog onbekend", icon: HelpCircle, color: "#6b6883", bg: "color-mix(in srgb, #6b6883 13%, var(--mix-base))" },
  past_niet: { label: "Past niet", icon: XCircle, color: "#c0332b", bg: "color-mix(in srgb, #c0332b 13%, var(--mix-base))" },
};

/** Past deze klant? Acceptatiecheck op basis van de vastgelegde voorwaarden. */
export function FitCheck({ vehicle, level, onOpen }: { vehicle: string; level: string; onOpen: (pid: number) => void }) {
  const thisYear = new Date().getFullYear();
  const [year, setYear] = React.useState(String(thisYear - 35));
  const [km, setKm] = React.useState("5000");
  const [daily, setDaily] = React.useState(false);
  const [age, setAge] = React.useState("");
  const [competitor, setCompetitor] = React.useState<number | null>(null);
  const comps = useQuery({ queryKey: ["competitors", vehicle], queryFn: () => api.get<any[]>("/insights/competitors", { vehicle }) });
  const ap = adviceParams({ vehicle, level, year, km, daily, age, competitor });
  const advice = useQuery({ queryKey: ["advice", ap], queryFn: () => api.get("/insights/advice", ap), enabled: !!competitor, placeholderData: (p) => p });
  const printAdvice = () => {
    const qs = new URLSearchParams(Object.entries(ap).filter(([, v]) => v !== undefined && v !== false).map(([k, v]) => [k, String(v)]));
    window.open(`/klantadvies?${qs}`, "_blank");
  };
  const params = { vehicle, level: level || undefined, build_year: Number(year) || undefined, km: Number(km) || undefined, daily, driver_age: Number(age) || undefined };
  const { data, isFetching } = useQuery({ queryKey: ["fit", params], queryFn: () => api.get("/insights/fit", params), placeholderData: (p) => p });
  const field = "h-11 w-full rounded-[12px] border-0 bg-white px-3 text-[15px] font-semibold ring-1 ring-line focus:outline-none focus:ring-2 focus:ring-[#00866f]";
  const res = data?.results || [];
  const vet = res.find((r: any) => r.is_reference);
  const counts = res.filter((r: any) => !r.is_reference).reduce((a: any, r: any) => ({ ...a, [r.verdict]: (a[r.verdict] || 0) + 1 }), {});
  return (
    <div className="space-y-5">
      <Card className="p-5">
        <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
          <label className="text-[12.5px] font-semibold text-ink-muted">Bouwjaar<input className={cn(field, "mt-1")} inputMode="numeric" value={year} onChange={(e) => setYear(e.target.value)} /></label>
          <label className="text-[12.5px] font-semibold text-ink-muted">Kilometers per jaar<input className={cn(field, "mt-1")} inputMode="numeric" value={km} onChange={(e) => setKm(e.target.value)} /></label>
          <label className="text-[12.5px] font-semibold text-ink-muted">Leeftijd bestuurder<input className={cn(field, "mt-1")} inputMode="numeric" placeholder="optioneel" value={age} onChange={(e) => setAge(e.target.value)} /></label>
          <div className="text-[12.5px] font-semibold text-ink-muted">Dagelijks gebruik?
            <div className="mt-1 flex h-11 gap-1 rounded-[12px] bg-surface p-1">
              {[false, true].map((v) => (
                <button key={String(v)} onClick={() => setDaily(v)} className={cn("flex-1 rounded-[9px] text-[14px] font-semibold", daily === v ? "bg-white text-ink shadow-soft" : "text-ink-muted")}>{v ? "Ja" : "Nee"}</button>
              ))}
            </div>
          </div>
        </div>
        <div className="mt-4 flex flex-wrap items-end gap-3">
          <label className="flex flex-col text-[12.5px] font-semibold text-ink-muted">Noemt de klant een concurrent?
            <select value={competitor ?? ""} onChange={(e) => setCompetitor(e.target.value ? Number(e.target.value) : null)} aria-label="Genoemde concurrent"
              className={cn(field, "mt-1 w-[260px] cursor-pointer")}>
              <option value="">Nee / weet ik niet</option>
              {(comps.data || []).map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
          </label>
          <Button variant="outline" icon={<Printer className="h-4 w-4" />} onClick={printAdvice} className="h-11">Samenvatting afdrukken</Button>
        </div>
        <p className="mt-3 text-[12px] text-ink-muted">Voertuig is {Number(year) ? thisYear - Number(year) : "?"} jaar oud. Getoetst aan minimale leeftijd, kilometergrens, dagelijks gebruik en leeftijd bestuurder uit de voorwaarden.</p>
      </Card>
      {competitor && advice.data && (
        <Card className="p-5">
          <div className="mb-3 text-[15px] font-extrabold">Klantadvies: Vetera en {advice.data.competitor_name}</div>
          <AdviceSummary data={advice.data} />
        </Card>
      )}
      {!data ? <Loading /> : (
        <>
          <div className="flex flex-wrap gap-2 text-[13px] font-semibold">
            {vet && <span className="rounded-full px-3 py-1.5" style={{ background: V[vet.verdict].bg, color: V[vet.verdict].color }}>Vetera: {V[vet.verdict].label.toLowerCase()}</span>}
            {Object.entries(V).map(([k, v]) => counts[k] ? <span key={k} className="rounded-full px-3 py-1.5" style={{ background: v.bg, color: v.color }}>{counts[k]} × {v.label.toLowerCase()}</span> : null)}
            {isFetching && <span className="px-2 py-1.5 text-ink-faint">bijwerken…</span>}
          </div>
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
            {res.map((r: any) => {
              const v = V[r.verdict];
              return (
                <button key={r.provider_id} onClick={() => !r.is_reference && onOpen(r.provider_id)}
                  className={cn("flex items-start gap-3 rounded-[18px] bg-white p-4 text-left shadow-soft ring-1 transition-all", r.is_reference ? "ring-2 ring-[#00866f]" : "ring-line hover:-translate-y-[1px] hover:shadow-lift")}>
                  <ProviderLogo name={r.name} logoUrl={r.logo} size={36} id={r.provider_id} isReference={r.is_reference} />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="truncate text-[14.5px] font-bold">{r.name}</span>
                      <span className="flex shrink-0 items-center gap-1 rounded-full px-2 py-0.5 text-[11.5px] font-bold" style={{ background: v.bg, color: v.color }}><v.icon className="h-3.5 w-3.5" />{v.label}</span>
                    </div>
                    {r.reasons.map((x: string) => <div key={x} className="mt-1 text-[12.5px] text-[#c0332b]">• {x}</div>)}
                    {r.warnings.map((x: string) => <div key={x} className="mt-1 text-[12.5px] text-[#9a6300]">• {x}</div>)}
                    {r.unknown.length > 0 && <div className="mt-1 text-[12px] text-ink-muted">Onbekend: {r.unknown.join(", ")}</div>}
                  </div>
                </button>
              );
            })}
          </div>
          <p className="text-[12px] text-ink-muted">Dit is een eerste indicatie op basis van de openbare voorwaarden; de verzekeraar beslist over acceptatie. ‘Nog onbekend’ betekent dat de regel niet is vastgelegd.</p>
        </>
      )}
    </div>
  );
}
