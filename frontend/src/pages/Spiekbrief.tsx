import { useParams, useSearchParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { Printer } from "lucide-react";
import { api } from "@/lib/api";
import { COVERAGE_LEVELS } from "@/lib/labels";
import { ProviderLogo } from "@/components/common";
import { VehicleIcon, VEHICLE_LABEL } from "@/components/VehicleIcon";
import { Loading } from "@/components/ui/primitives";

/** Spiekbrief: gespreksplan (situatie × koopstijl) plus de gesprekskaart op één A4, om te printen of naast het gesprek
 *  te houden. Met id 0: geen concurrent, vergelijking met wat de meeste verzekeraars doen. */
export default function Spiekbrief() {
  const { id } = useParams();
  const [params] = useSearchParams();
  const pid = Number(id) || 0;
  const vehicle = params.get("v") || "auto";
  const level = params.get("level") || "";
  const persona = params.get("k") || "";
  const sit = params.get("s") || "";
  const cheat = useQuery({ queryKey: ["sales-cheat", pid, vehicle, persona, level, sit], queryFn: () => api.get(`/sales/cheat/${pid}`, { vehicle, persona: persona || undefined, level: level || undefined, situation: sit || undefined }), retry: false });
  const plan = useQuery({ queryKey: ["sales-plan-print", sit, params.toString(), pid], enabled: !!sit, queryFn: () => api.get("/sales/plan", { situation: sit, style: params.get("st") || undefined, profile: params.get("pf") || undefined, provider_id: pid || undefined, vehicle, persona: persona || undefined, priorities: params.get("top") || undefined }) });
  const tc = useQuery({ queryKey: ["talkcard", pid, level, vehicle, "oldtimer"], enabled: !!pid,
    queryFn: () => api.get(`/insights/talkcard/${pid}`, { level: level || undefined, vehicle }) });
  const cmp = useQuery({ queryKey: ["sales-compare", 0, vehicle, persona], enabled: !pid, queryFn: () => api.get("/sales/compare/0", { vehicle, persona: persona || undefined }) });
  const data = pid ? tc.data : cmp.data && { provider: { name: "de meeste verzekeraars", id: 0 }, vetera_better: cmp.data.vetera_better, competitor_better: cmp.data.competitor_better, different: [], answers: [] };
  if (!data || (sit && !plan.data)) return <Loading />;
  const name = data.provider.name;
  const P = plan.data;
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
      {P && (
        <section className="mb-6 break-inside-avoid rounded-xl border border-line p-4">
          <div className="text-[12px] font-semibold uppercase tracking-wide text-ink-muted">Gespreksplan · {new Date().toLocaleDateString("nl-NL")}</div>
          <h1 className="text-[22px] font-extrabold">{P.situation.label}{P.style ? ` · ${P.style.label}` : ""}{P.profile ? ` · ${P.profile.label}` : ""}</h1>
          <p className="text-[13px] text-ink-soft"><b>Doel:</b> {P.situation.goal}</p>
          <div className="mt-3 grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <h2 className="mb-1 text-[14px] font-extrabold text-[#00866f]">1. Opening en agenda</h2>
              <p className="text-[13px] italic">“{P.opening}”</p>
              <p className="mt-1 text-[12.5px]">{P.agenda.join(" → ")}</p>
              {P.situation.sales && <p className="mt-1 text-[12.5px]"><b>Prijs vroeg?</b> “Daar kom ik zeker op. Eerst wil ik weten wat bij u past.”</p>}
            </div>
            <div>
              <h2 className="mb-1 text-[14px] font-extrabold text-[#c76a12]">2. Bezwaren vóór zijn</h2>
              <ul className="space-y-1 text-[12.5px]">{P.prevent.map((p: any) => <li key={p.key}><b>{p.label}:</b> “{p.q}”</li>)}</ul>
            </div>
            {P.priorities.length > 0 && (
              <div>
                <h2 className="mb-1 text-[14px] font-extrabold text-[#9a6300]">3. Top 3 van de klant</h2>
                <ol className="list-decimal space-y-0.5 pl-5 text-[12.5px]">{P.priorities.map((p: any) => <li key={p.key}>{p.label}: “{p.ladder}”</li>)}</ol>
              </div>
            )}
            {(P.style || P.profile) && (
              <div>
                <h2 className="mb-1 text-[14px] font-extrabold text-[#4b32b8]">Zo pak je deze klant aan</h2>
                <ul className="space-y-0.5 text-[12.5px]">{[...(P.style?.how || []), ...(P.profile?.tips || [])].map((h: string) => <li key={h}>• {h}</li>)}</ul>
                {P.style && <p className="mt-1 text-[12.5px] text-[#9b2620]"><b>Niet:</b> {P.style.dont}</p>}
              </div>
            )}
            <div>
              <h2 className="mb-1 text-[14px] font-extrabold text-[#2a78d6]">Afsluiten</h2>
              {P.trial_close && <p className="text-[12.5px]"><b>Halverwege:</b> “{P.trial_close}”</p>}
              <ul className="space-y-0.5 text-[12.5px]">{P.closing.map((c: string) => <li key={c}>“{c}”</li>)}</ul>
            </div>
            <div>
              <h2 className="mb-1 text-[14px] font-extrabold text-[#9b2620]">Niet doen</h2>
              <ul className="space-y-0.5 text-[12.5px]">{P.donts.map((d: string) => <li key={d}>• {d}</li>)}</ul>
              {P.early_honest.map((x: any) => <p key={x.feature} className="mt-1 rounded-lg bg-[#fff1ef] p-1.5 text-[12px] text-[#9b2620]">Noem zelf: {x.say}</p>)}
            </div>
          </div>
        </section>
      )}
      <header className="mb-5 flex items-center gap-4 border-b border-line pb-4">
        {pid ? <ProviderLogo name={name} logoUrl={data.provider.logo} size={48} id={data.provider.id} /> : null}
        <div className="flex-1">
          <div className="text-[12px] font-semibold uppercase tracking-wide text-ink-muted">Spiekbrief · {new Date().toLocaleDateString("nl-NL")}</div>
          <h1 className="text-[24px] font-extrabold">{pid ? `Vetera vs ${name}` : "Vetera vs de markt"}</h1>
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
      {cheat.data && (
        <>
          <div className="mt-6 grid grid-cols-1 gap-6 sm:grid-cols-2">
            <section className="break-inside-avoid">
              <h2 className="mb-2 text-[15px] font-extrabold text-[#4b32b8]">Stel deze vragen</h2>
              <ol className="list-decimal space-y-1.5 pl-5 text-[13px]">{cheat.data.questions.map((q: any) => <li key={q.key}>“{q.q}” <span className="text-ink-faint">({q.tag === "kans" ? "kans" : "let op"}: {q.facts.map((f: any) => f.feature.toLowerCase()).join(", ")})</span></li>)}</ol>
            </section>
            <section className="break-inside-avoid">
              <h2 className="mb-2 text-[15px] font-extrabold text-[#00866f]">Sterkste punten</h2>
              <ul className="space-y-1.5 text-[13px]">{cheat.data.strengths.map((x: any) => <li key={x.feature}><b>{x.feature}</b>: Vetera {x.vetera}; {name} {x.other}{x.careful ? " *" : ""}</li>)}</ul>
              {cheat.data.honest && <p className="mt-3 rounded-lg bg-[#fff1ef] p-2 text-[13px] text-[#9b2620]"><b>Eerlijk punt:</b> {cheat.data.honest.feature}: bij {name} {cheat.data.honest.other}, bij Vetera {cheat.data.honest.vetera}. Vraag: speelt dit voor de klant?</p>}
            </section>
          </div>
          <section className="mt-6 break-inside-avoid">
            <h2 className="mb-2 text-[15px] font-extrabold text-[#c76a12]">Meest gehoorde bezwaren</h2>
            {cheat.data.objections.map((o: any) => (
              <p key={o.key} className="mb-2 text-[13px]"><b>“{o.says}”</b>{o.heard ? <span className="text-ink-faint"> ({o.heard}× gehoord)</span> : null} {o.script || o.answer}</p>
            ))}
          </section>
          {cheat.data.scenario && (
            <section className="mt-6 break-inside-avoid rounded-xl bg-[#f6f0fc] p-4">
              <h2 className="mb-1 text-[15px] font-extrabold text-[#7a32ad]">Schadeverhaal: {cheat.data.scenario.title}</h2>
              <p className="text-[13px] italic">“{cheat.data.scenario.story}”</p>
              <ul className="mt-1 text-[12.5px]">{cheat.data.scenario.rows.map((r: any) => <li key={r.feature}>{r.feature}: Vetera {r.vetera} · {name} {r.other}</li>)}</ul>
            </section>
          )}
        </>
      )}
      <p className="mt-6 text-[11px] text-ink-muted">* bron nog niet door een mens gecontroleerd: zeg ‘volgens onze gegevens’. De polisvoorwaarden zijn leidend. Alleen aantoonbare verschillen uit de openbare voorwaarden. Onbekend betekent: nog niet vastgesteld. Interne informatie voor adviseurs van Vetera.</p>
    </div>
  );
}
