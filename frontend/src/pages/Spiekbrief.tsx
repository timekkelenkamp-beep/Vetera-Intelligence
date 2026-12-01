import { useParams, useSearchParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { Printer } from "lucide-react";
import { api } from "@/lib/api";
import { COVERAGE_LEVELS } from "@/lib/labels";
import { ProviderLogo } from "@/components/common";
import { VehicleIcon, VEHICLE_LABEL } from "@/components/VehicleIcon";
import { Loading } from "@/components/ui/primitives";

/** Spiekbrief: de gesprekskaart op één A4 (of telefoonscherm), om te printen of naast het gesprek te houden. */
export default function Spiekbrief() {
  const { id } = useParams();
  const [params] = useSearchParams();
  const vehicle = params.get("v") || "auto";
  const level = params.get("level") || "";
  const { data } = useQuery({ queryKey: ["talkcard", Number(id), level, vehicle, "oldtimer"],
    queryFn: () => api.get(`/insights/talkcard/${id}`, { level: level || undefined, vehicle }) });
  if (!data) return <Loading />;
  const name = data.provider.name;
  const lv = COVERAGE_LEVELS.find((l) => l.key === level)?.label || "alle dekkingen";
  const List = ({ title, items, color, side }: { title: string; items: any[]; color: string; side: "vetera" | "other" }) => (
    <section className="break-inside-avoid">
      <h2 className="mb-2 flex items-center gap-2 text-[15px] font-extrabold" style={{ color }}><span className="h-2.5 w-2.5 rounded-full" style={{ background: color }} />{title}</h2>
      {items.length ? (
        <ul className="space-y-1.5">
          {items.slice(0, 6).map((x) => (
            <li key={x.key} className="text-[13px] leading-snug">
              <b>{x.feature}</b> — Vetera: {x.vetera}; {name}: {x.other}
              {side === "other" && x.other_source?.page ? <span className="text-ink-faint"> (bron p. {x.other_source.page})</span> : null}
            </li>
          ))}
        </ul>
      ) : <p className="text-[13px] text-ink-muted">Niets aantoonbaars vastgesteld.</p>}
    </section>
  );
  return (
    <div className="mx-auto max-w-[800px] bg-white p-8 print:p-0">
      <style>{"@page { size: A4; margin: 14mm } @media print { .no-print { display:none } }"}</style>
      <div className="no-print mb-6 flex justify-end">
        <button onClick={() => window.print()} className="flex h-10 items-center gap-2 rounded-xl bg-[#00866f] px-4 text-[14px] font-bold text-white"><Printer className="h-4 w-4" /> Printen of opslaan als PDF</button>
      </div>
      <header className="mb-5 flex items-center gap-4 border-b border-line pb-4">
        <ProviderLogo name={name} logoUrl={data.provider.logo} size={48} id={data.provider.id} />
        <div className="flex-1">
          <div className="text-[12px] font-semibold uppercase tracking-wide text-ink-muted">Spiekbrief · {new Date().toLocaleDateString("nl-NL")}</div>
          <h1 className="text-[24px] font-extrabold">Vetera vs {name}</h1>
          <div className="flex items-center gap-1.5 text-[13px] text-ink-muted"><VehicleIcon kind={vehicle} /> {VEHICLE_LABEL[vehicle]} · {lv}</div>
        </div>
        <div className="text-right">
          <div className="text-[34px] font-extrabold leading-none"><span className="text-[#00866f]">{data.vetera_better.length}</span><span className="text-ink-faint"> – </span><span className="text-[#c0332b]">{data.competitor_better.length}</span></div>
          <div className="text-[11px] text-ink-muted">Vetera – {name}</div>
        </div>
      </header>
      <div className="grid grid-cols-1 gap-6 sm:grid-cols-2">
        <List title="Vetera is beter" items={data.vetera_better} color="#00866f" side="vetera" />
        <List title={`${name} is beter`} items={data.competitor_better} color="#c0332b" side="other" />
      </div>
      {data.different.length > 0 && <div className="mt-6"><List title="Anders geregeld" items={data.different} color="#2a78d6" side="other" /></div>}
      {data.answers.length > 0 && (
        <section className="mt-6 break-inside-avoid rounded-xl bg-[#f4f1ff] p-4">
          <h2 className="mb-2 text-[15px] font-extrabold text-[#4b32b8]">Als de klant zegt…</h2>
          {data.answers.map((a: any, i: number) => <p key={i} className="mb-2 text-[13px]"><b>{a.claim}</b> {a.answer}</p>)}
        </section>
      )}
      <p className="mt-6 text-[11px] text-ink-muted">Alleen aantoonbare verschillen uit de openbare voorwaarden. Onbekend betekent: nog niet vastgesteld. Interne informatie voor adviseurs van Vetera.</p>
    </div>
  );
}
