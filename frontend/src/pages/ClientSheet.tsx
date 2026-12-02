import { useSearchParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { Printer, CheckCircle2, Info, Scale } from "lucide-react";
import { api } from "@/lib/api";
import { VehicleIcon, VEHICLE_LABEL } from "@/components/VehicleIcon";
import { Loading, Notice } from "@/components/ui/primitives";

/** Klantvergelijking: één A4 in klanttaal, als bijlage bij de vervolgmail. Geen naam van de klant. */
export default function ClientSheet() {
  const [params] = useSearchParams();
  const pid = Number(params.get("c")) || 0;  // 0 = geen concurrent: vergelijking met de meeste verzekeraars
  const q = { vehicle: params.get("v") || "auto", persona: params.get("k") || undefined, relevant: params.get("relevant") || undefined,
    skip: params.get("skip") || undefined, answers: params.get("answers") || undefined, priorities: params.get("top") || undefined };
  const { data, error } = useQuery({ queryKey: ["client-sheet", pid, q], queryFn: () => api.get(`/sales/client-sheet/${pid}`, q) });
  if (error) return <div className="mx-auto max-w-[800px] p-8"><Notice tone="caution">{(error as Error).message}</Notice></div>;
  if (!data) return <Loading />;
  const c = data.competitor;
  const Row = ({ x }: { x: any }) => (
    <tr className="border-t border-line align-top">
      <td className="py-2 pr-3"><div className="text-[13.5px] font-bold">{x.feature}</div>{x.impact && <div className="text-[12px] leading-snug text-ink-muted">{x.impact}</div>}</td>
      <td className="py-2 pr-3 text-[13px]">{x.vetera}</td>
      <td className="py-2 text-[13px]">{x.other}</td>
    </tr>
  );
  const Table = ({ rows }: { rows: any[] }) => (
    <table className="w-full table-fixed border-collapse">
      <thead><tr className="text-left text-[11.5px] font-bold uppercase tracking-wide text-ink-faint"><th className="w-[46%] pb-1">Onderwerp</th><th className="w-[27%] pb-1">Vetera</th><th className="w-[27%] pb-1">{data.market ? "Meestal elders" : c}</th></tr></thead>
      <tbody>{rows.map((x) => <Row key={x.key} x={x} />)}</tbody>
    </table>
  );
  return (
    <div className="mx-auto max-w-[800px] bg-white p-8 print:p-0">
      <style>{"@page { size: A4; margin: 14mm } @media print { .no-print { display:none } }"}</style>
      <div className="no-print mb-6 flex items-center justify-between gap-3">
        <p className="text-[12.5px] text-ink-muted">Controleer het overzicht voordat je het meestuurt. {data.left_out > 0 && `${data.left_out} punt(en) zonder gecontroleerde bron zijn weggelaten.`}</p>
        <button onClick={() => window.print()} className="flex h-10 shrink-0 items-center gap-2 rounded-xl bg-[#00866f] px-4 text-[14px] font-bold text-white"><Printer className="h-4 w-4" /> Opslaan als pdf</button>
      </div>
      <header className="mb-5 border-b border-line pb-4">
        <div className="text-[12px] font-semibold uppercase tracking-wide text-ink-muted">Vergelijking · {new Date(data.date).toLocaleDateString("nl-NL")}</div>
        <h1 className="text-[24px] font-extrabold">{data.market ? "Uw klassieker verzekerd: wat Vetera biedt, naast wat de meeste verzekeraars doen" : `Uw klassieker verzekerd: Vetera naast ${c}`}</h1>
        <div className="flex items-center gap-1.5 text-[13px] text-ink-muted"><VehicleIcon kind={data.vehicle} /> {VEHICLE_LABEL[data.vehicle]}</div>
      </header>
      {(data.situation.length > 0 || data.priorities.length > 0) && (
        <section className="mb-5 rounded-[14px] bg-surface p-4">
          {data.priorities.length > 0 && <>
            <h2 className="mb-1 text-[14px] font-extrabold">Wat u het belangrijkst vindt</h2>
            <ol className="mb-2 list-decimal pl-5 text-[13px]">{data.priorities.map((p: string) => <li key={p}>{p}</li>)}</ol>
          </>}
          {data.situation.length > 0 && <>
            <h2 className="mb-1 text-[14px] font-extrabold">Wat u ons vertelde</h2>
            <ul className="grid grid-cols-1 gap-x-6 gap-y-0.5 sm:grid-cols-2">{data.situation.map((s: string) => <li key={s} className="text-[13px]">• {s[0].toUpperCase() + s.slice(1)}</li>)}</ul>
          </>}
        </section>
      )}
      {data.better.length > 0 && (
        <section className="mb-5">
          <h2 className="mb-1 flex items-center gap-1.5 text-[15px] font-extrabold text-[#00775f]"><CheckCircle2 className="h-4 w-4" /> Waar Vetera ruimer is</h2>
          <Table rows={data.better} />
        </section>
      )}
      {data.same.length > 0 && (
        <section className="mb-5">
          <h2 className="mb-1 flex items-center gap-1.5 text-[15px] font-extrabold text-[#2a78d6]"><Scale className="h-4 w-4" /> Vergelijkbaar of anders geregeld</h2>
          <Table rows={data.same} />
        </section>
      )}
      {data.honest.length > 0 && (
        <section className="mb-5">
          <h2 className="mb-1 flex items-center gap-1.5 text-[15px] font-extrabold"><Info className="h-4 w-4" /> Eerlijk is eerlijk: hier {data.market ? "zijn de meeste verzekeraars" : `is ${c}`} ruimer</h2>
          <Table rows={data.honest} />
        </section>
      )}
      {!data.better.length && !data.honest.length && !data.same.length && <p className="text-[13px] text-ink-muted">Er zijn nog geen gecontroleerde verschillen om te tonen.</p>}
      <p className="mt-6 border-t border-line pt-3 text-[11px] leading-relaxed text-ink-muted">{data.note}</p>
    </div>
  );
}
