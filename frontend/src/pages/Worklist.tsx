import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { ArrowRight, CheckCircle2, ClipboardList } from "lucide-react";
import { api } from "@/lib/api";
import { Card, EmptyState, Loading, PageHeader } from "@/components/ui/primitives";

const COLOR: Record<string, string> = { voorstellen: "#7b5cf0", uitzoeken: "#e8544e", scripts: "#e8476a", vetera: "#00a383", beoordelen: "#2a78d6", documenten: "#f2994a", aicode: "#6a4be6" };
const DONE: Record<string, string> = { voorstellen: "Geen voorstellen van adviseurs open", uitzoeken: "Alle ‘Uitzoeken’-vragen beantwoord", scripts: "Geen bezwaarantwoorden te beoordelen", vetera: "Vetera-gegevens compleet", beoordelen: "Alles gecontroleerd", documenten: "Van iedereen documenten", aicode: "Teamleidercode ingesteld" };

export function WorklistItems({ data, compact }: { data: any; compact?: boolean }) {
  const items = compact ? data.items.slice(0, 4) : data.items;
  return (
    <ul className="space-y-2">
      {items.map((i: any) => (
        <li key={i.key}>
          <Link to={i.link} className="flex items-center gap-3 rounded-[14px] bg-surface px-4 py-3 transition-colors hover:bg-surface-sunken">
            <span className="flex h-9 min-w-9 items-center justify-center rounded-[10px] px-2 text-[14px] font-extrabold tabular text-white" style={{ background: COLOR[i.key] || "#6f6c88" }}>{i.key === "aicode" ? "!" : i.count}</span>
            <span className="min-w-0 flex-1"><span className="block text-[14px] font-bold">{i.label}</span>{!compact && <span className="block text-[12.5px] text-ink-muted">{i.why}</span>}</span>
            <ArrowRight className="h-4 w-4 shrink-0 text-ink-faint" />
          </Link>
        </li>
      ))}
    </ul>
  );
}

/** Werklijst teamleider: wat moet er nog gebeuren, belangrijkste eerst. */
export default function Worklist() {
  const { data } = useQuery({ queryKey: ["worklist"], queryFn: () => api.get("/insights/worklist") });
  return (
    <div className="mx-auto max-w-[900px]">
      <PageHeader module="werklijst" title="Wat moet er nog gebeuren?" subtitle="Belangrijkste eerst: wat adviseurs vroegen of voorstelden, daarna wat de vergelijkingen completer en betrouwbaarder maakt." />
      {!data ? <Loading /> : !data.items.length ? (
        <Card><EmptyState icon={<ClipboardList className="h-6 w-6" />} title="Alles bijgewerkt" description="Er staat niets meer open." /></Card>
      ) : (
        <Card className="p-4"><WorklistItems data={data} /></Card>
      )}
      {data?.done?.length > 0 && (
        <div className="mt-4 flex flex-wrap gap-2">
          {data.done.map((k: string) => <span key={k} className="flex items-center gap-1.5 rounded-full bg-surface px-3 py-1 text-[12.5px] font-semibold text-ink-muted"><CheckCircle2 className="h-3.5 w-3.5 text-[#00866f]" />{DONE[k] || k}</span>)}
        </div>
      )}
    </div>
  );
}
