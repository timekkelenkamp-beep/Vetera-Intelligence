import * as React from "react";
import { Link } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { ExternalLink, ScatterChart, Check } from "lucide-react";
import { api } from "@/lib/api";
import { cn } from "@/lib/utils";
import { ProviderLogo } from "@/components/common";
import { Button, Card, EmptyState, Loading, PageHeader } from "@/components/ui/primitives";

const eur = (n: number) => n.toLocaleString("nl-NL", { style: "currency", currency: "EUR", maximumFractionDigits: 0 });

/** Halfjaarlijkse prijscheck: per voorbeeldprofiel handmatig de jaarpremie overnemen uit openbare rekenmodules.
 *  Nooit automatisch: de app vraagt geen offertes op. */
export default function PriceCheck() {
  const qc = useQueryClient();
  const { data: profiles } = useQuery({ queryKey: ["profiles"], queryFn: () => api.get<any[]>("/profiles") });
  const [pid, setPid] = React.useState<number | null>(null);
  React.useEffect(() => { if (!pid && profiles?.length) setPid(profiles[0].id); }, [profiles, pid]);
  const { data } = useQuery({ queryKey: ["price-check", pid], queryFn: () => api.get("/insights/price-check", { profile_id: pid }), enabled: !!pid });
  const [vals, setVals] = React.useState<Record<number, string>>({});
  const [busy, setBusy] = React.useState(false);

  if (!profiles) return <Loading />;
  const filled = Object.entries(vals).filter(([, v]) => Number(v.replace(",", ".")) > 0);

  const save = async () => {
    if (!data) return;
    setBusy(true);
    try {
      for (const [prov, v] of filled) {
        const r = data.rows.find((x: any) => x.provider_id === Number(prov));
        await api.post("/premiums", {
          provider_id: r.provider_id, product_id: r.product_id, profile_id: pid, amount: Number(v.replace(",", ".")), period: "jaar",
          observation_type: "proefberekening", source_description: "Openbare rekenmodule (handmatig ingevoerd, prijscheck)",
        });
      }
      toast.success(`${filled.length} premie(s) vastgelegd`);
      setVals({});
      ["price-check", "premiums", "profiles", "positioning"].forEach((k) => qc.invalidateQueries({ queryKey: [k] }));
    } catch (e: any) { toast.error(e.message); } finally { setBusy(false); }
  };

  return (
    <div className="mx-auto max-w-[980px]">
      <PageHeader module="prijscheck" title="Prijscheck" subtitle="Eens per half jaar: reken het voorbeeldprofiel na in de openbare rekenmodule van elke aanbieder en neem de jaarpremie hier over. Zo zie je prijs naast dekking."
        actions={<Link to="/voorwaarden?view=positionering"><Button variant="secondary"><ScatterChart className="h-4 w-4" /> Prijs vs dekking</Button></Link>} />
      {!profiles.length ? <Card><EmptyState title="Nog geen rekenprofielen" description="Maak eerst een profiel aan bij Premies." /></Card> : (
        <>
          <div className="mb-4 flex flex-wrap gap-2">
            {profiles.map((p) => (
              <button key={p.id} onClick={() => { setPid(p.id); setVals({}); }} className={cn("rounded-full px-3.5 py-1.5 text-[13px] font-semibold ring-1", pid === p.id ? "bg-ink text-white ring-ink" : "bg-white ring-line hover:bg-surface")}>{p.name}</button>
            ))}
          </div>
          {!data ? <Loading /> : (
            <Card className="overflow-hidden">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line px-5 py-3 text-[13px]">
                <span className="text-ink-muted">{data.due ? `${data.due} aanbieder(s) langer dan een half jaar niet nagerekend` : "Alles is het afgelopen half jaar nagerekend"}</span>
                <Button variant="primary" disabled={!filled.length} loading={busy} onClick={save}><Check className="h-4 w-4" /> {filled.length || ""} opslaan</Button>
              </div>
              <div className="divide-y divide-line">
                {data.rows.map((r: any) => (
                  <div key={r.provider_id} className={cn("grid grid-cols-[1fr_auto] items-center gap-3 px-5 py-2.5 sm:grid-cols-[1fr_180px_150px]", !r.product_id && "opacity-50")}>
                    <div className="flex min-w-0 items-center gap-2.5">
                      <ProviderLogo name={r.name} logoUrl={r.logo} size={28} id={r.provider_id} isReference={r.is_reference} />
                      <div className="min-w-0">
                        <div className="truncate text-[14px] font-bold">{r.name}{r.website && <a href={r.website} target="_blank" rel="noreferrer" className="ml-1.5 inline-flex text-ink-faint hover:text-accent" title="Website openen"><ExternalLink className="h-3.5 w-3.5" /></a>}</div>
                        <div className="truncate text-[11.5px] text-ink-faint">{r.product || "geen product voor dit voertuig"}</div>
                      </div>
                    </div>
                    <div className="hidden text-[12.5px] sm:block">
                      {r.last ? <><b className="tabular">{r.last.annual != null ? eur(r.last.annual) : "n.v.t."}</b> <span className={cn(r.due ? "text-[#9a6300]" : "text-ink-muted")}>· {new Date(r.last.date).toLocaleDateString("nl-NL", { month: "short", year: "numeric" })}</span></> : <span className="text-ink-faint">nog nooit</span>}
                    </div>
                    {r.product_id ? (
                      <input inputMode="decimal" aria-label={`Jaarpremie ${r.name}`} placeholder="€ per jaar" value={vals[r.provider_id] || ""}
                        onChange={(e) => setVals({ ...vals, [r.provider_id]: e.target.value.replace(/[^\d.,]/g, "") })}
                        className="h-9 w-full rounded-[10px] border-0 bg-surface px-3 text-right text-[14px] tabular ring-1 ring-line focus:outline-none focus:ring-2 focus:ring-[#00866f]" />
                    ) : <span />}
                  </div>
                ))}
              </div>
            </Card>
          )}
          <p className="mt-4 text-[12px] text-ink-muted">Vastgelegd als ‘proefberekening’ met de datum van vandaag. Neem alleen bedragen over die je zelf in een openbare rekenmodule hebt berekend; de app vraagt nooit zelf offertes op. Leeg laten = niet vastleggen (nooit schatten).</p>
        </>
      )}
    </div>
  );
}
