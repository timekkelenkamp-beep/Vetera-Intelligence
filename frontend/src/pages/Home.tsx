import * as React from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { ThumbsUp, ThumbsDown, ArrowLeftRight, MessageCircleQuestion, Megaphone, ArrowRight, Rocket, FileText, MessagesSquare,
  TrendingDown, TrendingUp, ShieldCheck, Sparkles, CheckCircle2, Search, ExternalLink, Bell, ClipboardList, CalendarDays } from "lucide-react";
import { api } from "@/lib/api";
import { cn, relative } from "@/lib/utils";
import { COVERAGE_LEVELS } from "@/lib/labels";
import { useRole } from "@/lib/role";
import SalesCoach from "./SalesCoach";
import { WorklistItems } from "./Worklist";
import { VehicleIcon, VEHICLE_LABEL } from "@/components/VehicleIcon";
import { ProviderLogo, SourceRef } from "@/components/common";
import { FitCheck } from "@/components/FitCheck";
import { QuizBoard } from "@/pages/Quiz";
import { Button, Card, EmptyState, Loading, Notice } from "@/components/ui/primitives";

const LEVEL_SHORT: Record<string, string> = { "": "Alle dekkingen", ...Object.fromEntries(COVERAGE_LEVELS.map((l) => [l.key, l.short])) };

function VehiclePicker({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  return (
    <div className="inline-flex gap-1 rounded-[14px] bg-white p-1 shadow-soft ring-1 ring-line" role="tablist" aria-label="Voertuig">
      {["auto", "motor", "bromfiets"].map((k) => (
        <button key={k} role="tab" aria-selected={value === k} onClick={() => onChange(k)}
          className={cn("h-8 rounded-[10px] px-3 text-[13px] font-semibold transition-colors", value === k ? "bg-[#2a78d6] text-white" : "text-ink-muted hover:bg-surface hover:text-ink")}>
          <span className="flex items-center gap-1.5"><VehicleIcon kind={k} className="h-5 w-5" />{VEHICLE_LABEL[k]}</span>
        </button>
      ))}
    </div>
  );
}

function LevelPicker({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  return (
    <div className="inline-flex flex-wrap gap-1 rounded-[14px] bg-white p-1 shadow-soft ring-1 ring-line">
      {Object.entries(LEVEL_SHORT).map(([k, label]) => (
        <button key={k} onClick={() => onChange(k)}
          className={cn("h-8 rounded-[10px] px-3 text-[13px] font-semibold transition-colors", value === k ? "bg-ink text-white" : "text-ink-muted hover:bg-surface hover:text-ink")}>
          {label}
        </button>
      ))}
    </div>
  );
}

export default function Home() {
  const [role] = useRole();
  return role === "teamleider" ? <TeamleadHome /> : <AdvisorHome />;
}

/* ================================================================== Adviseur */
function AdvisorHome() {
  const [params, setParams] = useSearchParams();
  const pid = Number(params.get("c")) || null;
  const level = params.get("level") || "";
  const vehicle = params.get("v") || "auto";
  const mode = params.get("mode") || "";
  const persona = params.get("k") || "";
  const personas = useQuery({ queryKey: ["personas-list"], queryFn: () => api.get<any[]>("/insights/personas/list"), staleTime: Infinity });
  const set = (k: string, v: string | null) => { const p = new URLSearchParams(params); v ? p.set(k, v) : p.delete(k); setParams(p, { replace: true }); };
  const [q, setQ] = React.useState("");
  const provs = useQuery({ queryKey: ["providers", "competitors", "oldtimer", vehicle], queryFn: () => api.get<any[]>("/insights/competitors", { segment: "oldtimer", vehicle }), placeholderData: (p) => p });
  const list = provs.data || [];
  const shown = list.filter((p) => !q || p.name.toLowerCase().includes(q.toLowerCase()));
  const searchRef = React.useRef<HTMLInputElement>(null);
  const toggle = (
    <div className="inline-flex gap-1 rounded-[14px] bg-white p-1 shadow-soft ring-1 ring-line">
      {[["", "Gesprek"], ["fit", "Past deze klant?"]].map(([k, l]) => (
        <button key={k} onClick={() => set("mode", k || null)} className={cn("h-9 rounded-[10px] px-4 text-[13.5px] font-bold", mode === k ? "bg-[#00866f] text-white" : "text-ink-muted hover:text-ink")}>{l}</button>
      ))}
    </div>
  );
  // Eén gespreksscherm: de gesprekscoach ís de startpagina van de adviseur
  if (mode !== "fit") {
    if (provs.isLoading) return <Loading />;
    if (!list.length) return <StartHint />;
    return <div className="space-y-5">{toggle}<SalesCoach embedded /></div>;
  }
  if (provs.isLoading) return <Loading />;
  if (!list.length) return <StartHint />;
  return (
    <div className="space-y-6">
      {toggle}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="text-[13px] font-semibold text-[#00866f]">{mode === "fit" ? "Acceptatiecheck" : "Gesprekshulp"}</div>
          <h1 className="text-[32px] font-extrabold tracking-tightest text-ink">{mode === "fit" ? "Bij wie past deze klant?" : "Welke concurrent noemt de klant?"}</h1>
          <p className="mt-1 text-[14px] text-ink-muted">{mode === "fit" ? "Vul bouwjaar en kilometers in en zie direct wie de klant accepteert, en of Vetera past." : "Eén klik en je ziet waar Vetera beter en slechter is, met de bron erbij."}</p>
          {mode !== "fit" && <p className="mt-1 hidden text-[12px] text-ink-faint md:block">Sneltoetsen: begin te typen om te zoeken · <kbd className="rounded bg-surface px-1">Enter</kbd> opent · <kbd className="rounded bg-surface px-1">1</kbd><kbd className="ml-0.5 rounded bg-surface px-1">2</kbd><kbd className="ml-0.5 rounded bg-surface px-1">3</kbd> auto/motor/bromfiets · <kbd className="rounded bg-surface px-1">Esc</kbd> terug</p>}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <VehiclePicker value={vehicle} onChange={(v) => set("v", v === "auto" ? null : v)} />
          <LevelPicker value={level} onChange={(v) => set("level", v || null)} />
        </div>
      </div>
      {mode === "fit" ? <FitCheck vehicle={vehicle} level={level} onOpen={(id) => { const p = new URLSearchParams(params); p.delete("mode"); p.set("c", String(id)); setParams(p); }} /> : <>
      <div className="flex flex-wrap items-center gap-2.5">
        <div className="relative">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-faint" />
          <input ref={searchRef} value={q} onChange={(e) => setQ(e.target.value)} placeholder="Typ een naam…" aria-label="Zoek concurrent"
            onKeyDown={(e) => {
              if (e.key === "Enter" && shown[0]) { set("c", String(shown[0].id)); setQ(""); (e.target as HTMLInputElement).blur(); }
              if (e.key === "Escape") { setQ(""); (e.target as HTMLInputElement).blur(); }
            }}
            className="h-11 w-[200px] rounded-[14px] border-0 bg-white pl-9 pr-3 text-[14px] shadow-soft ring-1 ring-line focus:outline-none focus:ring-2 focus:ring-[#00866f]" />
        </div>
        {shown.map((p) => (
          <button key={p.id} onClick={() => set("c", String(p.id))}
            className={cn("flex h-11 items-center gap-2.5 rounded-[14px] bg-white pl-1.5 pr-4 text-[14px] font-semibold shadow-soft ring-1 transition-all hover:-translate-y-[1px] hover:shadow-lift",
              pid === p.id ? "ring-2 ring-[#00866f] text-ink" : "ring-line text-ink-soft")}>
            <ProviderLogo name={p.name} logoUrl={p.logo} size={32} id={p.id} />
            {p.name}
          </button>
        ))}
      </div>
      <div className="flex flex-wrap items-center gap-1.5">
        <span className="mr-1 text-[12.5px] font-semibold text-ink-muted">Wat voor klant?</span>
        {[{ key: "", label: "Iedereen", hint: "Standaardweging" }, ...(personas.data || [])].map((p) => (
          <button key={p.key} title={p.hint} onClick={() => set("k", p.key || null)}
            className={cn("h-8 rounded-full px-3 text-[12.5px] font-semibold ring-1 transition-colors", persona === p.key ? "bg-[#7b5cf0] text-white ring-[#7b5cf0]" : "bg-white text-ink-soft ring-line hover:bg-surface")}>{p.label}</button>
        ))}
      </div>
      {pid && provs.data && !provs.isFetching && !list.some((p) => p.id === pid) && <Notice tone="neutral">Deze aanbieder verzekert geen {VEH[vehicle].toLowerCase()} als oldtimer.</Notice>}
      {pid && list.some((p) => p.id === pid) ? <TalkCard pid={pid} level={level} vehicle={vehicle} persona={persona} onVehicle={(v) => set("v", v)} /> : !pid && (
        <Card className="p-10 text-center">
          <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-[#e3f7f1] text-[#00866f]"><MessageCircleQuestion className="h-6 w-6" /></div>
          <div className="text-[16px] font-bold">Kies hierboven een concurrent</div>
          <p className="mt-1 text-[13.5px] text-ink-muted">Tip: met Ctrl+K kun je overal snel zoeken.</p>
        </Card>
      )}
      </>}
    </div>
  );
}

function Point({ item, tone, other, pid }: { item: any; tone: "good" | "bad" | "diff"; other: string; pid: number }) {
  const [open, setOpen] = React.useState(false);
  const [sent, setSent] = React.useState(false);
  const report = async () => {
    try {
      await api.post("/insights/feedback", { provider_id: pid, feature: item.feature, finding_id: item.other_finding_id,
        note: `Volgens de adviseur klopt dit niet (Vetera: ${item.vetera}; ${other}: ${item.other}).` });
      setSent(true);
      toast.success("Gemeld bij de teamleider");
    } catch (e: any) { toast.error(e.message); }
  };
  const color = tone === "good" ? "#00866f" : tone === "bad" ? "#d9443c" : "#2a78d6";
  return (
    <li className="rounded-[14px] bg-white ring-1 ring-line">
      <button onClick={() => setOpen((v) => !v)} className="w-full px-4 py-3 text-left">
        <div className="flex items-center gap-2 text-[14.5px] font-bold text-ink">
          <span className="h-2 w-2 shrink-0 rounded-full" style={{ background: color }} />
          <span className="flex-1">{item.feature}</span>
          {item.weight !== undefined && <WeightDots w={item.weight} />}
        </div>
        <div className="mt-1.5 grid grid-cols-2 gap-2 text-[13px]">
          <div><div className="text-[11px] font-semibold uppercase tracking-wide text-ink-faint">Vetera</div><div className={cn("font-semibold", tone === "good" && "text-[#00775f]")}>{item.vetera}</div></div>
          <div><div className="text-[11px] font-semibold uppercase tracking-wide text-ink-faint">{other}</div><div className={cn("font-semibold", tone === "bad" && "text-[#c0332b]")}>{item.other}</div></div>
        </div>
      </button>
      {item.hint && <div className="mx-4 mb-3 rounded-[10px] bg-[#fff1d9] px-3 py-1.5 text-[12px] text-[#9a6300]">{item.hint}</div>}
      {open && (
        <div className="space-y-2 border-t border-line px-4 py-3 text-[12.5px]">
          {item.impact && <p className="rounded-[10px] bg-surface px-3 py-2 text-[12.5px] leading-relaxed text-ink-soft"><b>Wat betekent dit?</b> {item.impact}</p>}
          {[["Vetera", item.vetera_source], [other, item.other_source]].map(([n, s]: any) => s && (
            <div key={n}>
              <div className="flex items-center gap-2 font-semibold">{n} <SourceRef versionId={s.version_id} page={s.page} quote={s.quote} />{s.reviewed ? <span className="flex items-center gap-0.5 text-[11px] font-semibold text-[#00775f]"><CheckCircle2 className="h-3 w-3" />gecontroleerd</span> : <span className="text-[11px] font-normal text-ink-faint">nog niet gecontroleerd</span>}</div>
              {s.quote && <p className="mt-0.5 italic text-ink-muted">“{s.quote}”</p>}
            </div>
          ))}
          <button onClick={report} disabled={sent} className="text-[12px] font-semibold text-[#c0332b] hover:underline disabled:text-ink-faint disabled:no-underline">
            {sent ? "Gemeld bij de teamleider" : "Klopt niet? Meld het"}
          </button>
        </div>
      )}
    </li>
  );
}

function WeightDots({ w }: { w: number }) {
  const label = ["telt niet mee", "detail", "normaal", "belangrijk"][w] || "";
  return (
    <span className="flex shrink-0 items-center gap-0.5" title={`Gewicht: ${label}`} aria-label={`Gewicht: ${label}`}>
      {[1, 2, 3].map((i) => <span key={i} className={cn("h-1.5 w-1.5 rounded-full", i <= w ? "bg-ink-soft" : "bg-ink/10")} />)}
    </span>
  );
}

function Reliability({ r }: { r: any }) {
  if (!r) return null;
  const tone = r.level === "goed" ? "#00a383" : r.level === "matig" ? "#e0a800" : "#e8544e";
  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 border-t border-line px-6 py-2.5 text-[12px] text-ink-muted">
      <span className="font-semibold text-ink-soft">Betrouwbaarheid</span>
      <span className="flex items-center gap-2"><span className="h-1.5 w-28 overflow-hidden rounded-full bg-surface"><span className="block h-1.5 rounded-full" style={{ width: `${r.pct_known}%`, background: tone }} /></span>{r.known} van {r.total} kenmerken bekend</span>
      <span>{r.reviewed_pct}% door een mens gecontroleerd</span>
      {r.level === "laag" && <span className="font-semibold text-[#c0332b]">Voorzichtig: weinig gegevens, de score kan nog flink veranderen.</span>}
    </div>
  );
}

function Column({ title, icon, items, tone, other, empty, accent, pid }: { title: string; icon: React.ReactNode; items: any[]; tone: "good" | "bad" | "diff"; other: string; empty: string; accent: string; pid: number }) {
  return (
    <div className="rounded-[22px] p-4" style={{ background: `color-mix(in srgb, ${accent} 9%, var(--mix-base))` }}>
      <div className="mb-3 flex items-center gap-2.5 px-1">
        <span className="flex h-8 w-8 items-center justify-center rounded-[10px] text-white" style={{ background: accent }}>{icon}</span>
        <span className="text-[15px] font-extrabold text-ink">{title}</span>
        <span className="ml-auto rounded-full bg-white px-2 text-[12px] font-bold tabular text-ink-soft">{items.length}</span>
      </div>
      {items.length ? <ul className="space-y-2">{items.slice(0, 6).map((x) => <Point key={x.key} item={x} tone={tone} other={other} pid={pid} />)}</ul>
        : <p className="px-1 py-3 text-[13px] text-ink-muted">{empty}</p>}
      {items.length > 6 && <p className="mt-2 px-1 text-[12px] text-ink-muted">+{items.length - 6} meer onder ‘Vergelijken’</p>}
    </div>
  );
}

export function TalkCard({ pid, level, vehicle, onVehicle, segment = "oldtimer", persona = "", inCoach }: { pid: number; level: string; vehicle: string; onVehicle: (v: string) => void; segment?: string; persona?: string; inCoach?: boolean }) {
  const nav = useNavigate();
  const { data, isLoading } = useQuery({ queryKey: ["talkcard", pid, level, vehicle, segment, persona], queryFn: () => api.get(`/insights/talkcard/${pid}`, { level: level || undefined, vehicle: vehicle || undefined, segment, persona: persona || undefined }), placeholderData: (p) => p });
  const [logged, setLogged] = React.useState<string | null>(null);
  const [mention, setMention] = React.useState<{ id: number; outcome?: string; argument?: string } | null>(null);
  React.useEffect(() => { setLogged(null); setMention(null); }, [pid]);
  const follow = async (patch: { outcome?: string; argument?: string }) => {
    if (!mention) return;
    try { await api.patch(`/insights/mentions/${mention.id}`, patch); setMention({ ...mention, ...patch }); } catch (e: any) { toast.error(e.message); }
  };
  if (isLoading || !data) return <Loading />;
  const name = data.provider.name;
  const log = async (reason: string) => {
    try {
      const r = await api.post("/insights/mentions", { provider_id: pid, level: level || null, reason });
      setLogged(reason);
      setMention({ id: r.id });
      toast.success(`Vastgelegd: ${name} genoemd (${r.count_30d}× in 30 dagen)`);
    } catch (e: any) { toast.error(e.message); }
  };
  if (!data.ready) return <Notice tone="caution" title="Nog geen vergelijking">{data.message}</Notice>;
  const notOffered = data.level_info?.offered === false;
  const price = data.price;
  const empty = data.unknown === data.total;
  return (
    <div className="space-y-5">
      {empty && <NotYetCompared />}
      <Card className="overflow-hidden">
        <div className="soft-hero flex flex-wrap items-center gap-4 px-6 py-5" style={{ background: "linear-gradient(120deg,#f0fbf8 0%,#f4f1ff 100%)" }}>
          <ProviderLogo name={name} logoUrl={data.provider.logo} size={52} id={pid} />
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2 text-[22px] font-extrabold tracking-tight">Vetera vs {name}{data.market !== "NL" && <span className="rounded-md bg-white px-1.5 text-[12px] font-bold text-ink-muted ring-1 ring-line">{data.market}</span>}</div>
            {false && data.vehicles.length > 0 && (
              <div className="mb-1 mt-1 inline-flex gap-1 rounded-[10px] bg-white/80 p-0.5 ring-1 ring-line">
                {data.vehicles.map((v: string) => (
                  <button key={v} onClick={() => onVehicle(v)} className={cn("h-7 rounded-[8px] px-2.5 text-[12.5px] font-semibold", data.vehicle === v ? "bg-ink text-white" : "text-ink-muted hover:text-ink")}>{VEH[v]}</button>
                ))}
              </div>
            )}
            <div className="text-[13px] text-ink-muted">{data.product.name}{level ? ` · ${LEVEL_SHORT[level]}` : ""}{data.level_info?.local_name ? ` · bij ${name}: ‘${data.level_info.local_name}’` : ""}</div>
          </div>
          <div className="flex items-center gap-3">
            <Scoreboard a={data.score?.vetera ?? data.vetera_better.length} b={data.score?.other ?? data.competitor_better.length} name={name}
              sub={`gewogen punten · ${data.vetera_better.length} beter, ${data.competitor_better.length} slechter`} />
            <Stat2 label="Prijs" value={price.avg_diff_pct == null ? "–" : `${price.avg_diff_pct > 0 ? "+" : ""}${price.avg_diff_pct.toFixed(0)}%`} color="#f2994a" hint={price.avg_diff_pct == null ? "geen premies" : price.avg_diff_pct > 0 ? "duurder" : "goedkoper"} />
          </div>
        </div>
        <Reliability r={data.reliability} />
        {notOffered && <Notice tone="caution" className="m-4">{name} biedt deze dekking volgens de voorwaarden niet aan.</Notice>}
      </Card>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <Column title="Vetera is beter" icon={<ThumbsUp className="h-4 w-4" />} items={data.vetera_better} tone="good" other={name} pid={pid} accent="#00a383" empty="Nog geen aantoonbaar voordeel vastgesteld." />
        <Column title={`${name} is beter`} icon={<ThumbsDown className="h-4 w-4" />} items={data.competitor_better} tone="bad" other={name} pid={pid} accent="#e8544e" empty="Nog geen aantoonbaar nadeel vastgesteld." />
        <Column title="Anders geregeld" icon={<ArrowLeftRight className="h-4 w-4" />} items={data.different} tone="diff" other={name} pid={pid} accent="#2a78d6" empty="Geen afwijkingen gevonden." />
      </div>

      {inCoach ? (
        <Card className="p-5">
          <div className="mb-1 flex items-center gap-2 text-[15px] font-extrabold"><Megaphone className="h-5 w-5 text-[#f2994a]" /> Offerte van {name} gezien?</div>
          <p className="text-[12.5px] text-ink-muted">Leg de premie vast; zo groeit het prijsbeeld. Bezwaren en de afloop leg je vast bij de stappen Bezwaren en Afsluiten.</p>
          <OfferForm pid={pid} name={name} level={level} vehicle={vehicle} />
        </Card>
      ) : (
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[1.4fr_1fr]">
        <Card className="p-5">
          <div className="mb-3 flex items-center gap-2 text-[15px] font-extrabold"><MessageCircleQuestion className="h-5 w-5 text-[#7b5cf0]" /> Als de klant zegt…</div>
          {data.answers.length ? (
            <ul className="space-y-3">
              {data.answers.map((a: any, i: number) => (
                <li key={i} className="rounded-[14px] bg-[#f4f1ff] px-4 py-3">
                  <div className="text-[13.5px] font-bold text-[#4b32b8]">{a.claim}</div>
                  <div className="mt-1 text-[13.5px] leading-relaxed text-ink-soft">{a.answer}</div>
                </li>
              ))}
            </ul>
          ) : <p className="text-[13px] text-ink-muted">Nog geen bezwaren af te leiden; er zijn geen punten waar {name} aantoonbaar beter is.</p>}
        </Card>
        <Card className="p-5">
          <div className="mb-1 flex items-center gap-2 text-[15px] font-extrabold"><Megaphone className="h-5 w-5 text-[#f2994a]" /> Klant noemde {name}</div>
          <p className="mb-3 text-[12.5px] text-ink-muted">Leg met één klik vast waarom. De teamleider ziet zo welke concurrenten vaak langskomen. Er worden geen klantgegevens opgeslagen.</p>
          <div className="flex flex-wrap gap-2">
            {[["prijs", "Om de prijs"], ["dekking", "Om de dekking"], ["voorwaarden", "Km / leeftijd / gebruik"], ["service", "Service / bekendheid"], ["overig", "Anders"]].map(([k, l]) => (
              <button key={k} onClick={() => log(k)} className={cn("flex h-9 items-center gap-1.5 rounded-[10px] px-3 text-[13px] font-semibold ring-1 transition-colors",
                logged === k ? "bg-[#f2994a] text-white ring-[#f2994a]" : "bg-white text-ink-soft ring-line hover:bg-[#fff4ea]")}>
                {logged === k && <CheckCircle2 className="h-3.5 w-3.5" />}{l}
              </button>
            ))}
          </div>
          {mention && (
            <div className="mt-3 space-y-2 rounded-[12px] bg-surface p-3">
              <div className="text-[12.5px] font-bold">Welk argument gebruikte je?</div>
              <div className="flex flex-wrap gap-1.5">
                {[...data.vetera_better.slice(0, 4).map((x: any) => [x.key, x.feature]), ["prijs", "Prijs"], ["geen", "Geen"]].map(([k, l]: any) => (
                  <Chip key={k} on={mention.argument === k} onClick={() => follow({ argument: k })}>{l}</Chip>
                ))}
              </div>
              <div className="text-[12.5px] font-bold">Hoe liep het af?</div>
              <div className="flex flex-wrap gap-1.5">
                {[["behouden", "Klant blijft / kiest Vetera"], ["verloren", "Klant gaat naar " + name], ["onbekend", "Nog niet bekend"]].map(([k, l]) => (
                  <Chip key={k} on={mention.outcome === k} onClick={() => follow({ outcome: k })}>{l}</Chip>
                ))}
              </div>
              {mention.outcome && mention.argument && <div className="text-[12px] text-[#00775f]">Dank je! De teamleider ziet zo welke argumenten werken.</div>}
            </div>
          )}
          <OfferForm pid={pid} name={name} level={level} vehicle={vehicle} />
          <div className="mt-4 flex flex-wrap gap-2 border-t border-line pt-4">
            <Button size="sm" variant="primary" icon={<MessagesSquare className="h-3.5 w-3.5" />} onClick={() => nav(`/gesprek?c=${pid}${vehicle !== "auto" ? `&v=${vehicle}` : ""}${persona ? `&k=${persona}` : ""}`)}>Gesprekscoach</Button>
            <Button size="sm" variant="outline" icon={<FileText className="h-3.5 w-3.5" />} onClick={() => window.open(`/spiek/${pid}?v=${vehicle}${level ? `&level=${level}` : ""}`, "_blank")}>Spiekbrief</Button>
            <Button size="sm" variant="outline" onClick={() => nav(`/concurrenten/${pid}`)}>Alles over {name}</Button>
            {data.provider.website && <a href={data.provider.website} target="_blank" rel="noreferrer"><Button size="sm" variant="ghost" icon={<ExternalLink className="h-3.5 w-3.5" />}>Website</Button></a>}
          </div>
        </Card>
      </div>
      )}
      <p className="text-[12px] text-ink-muted">{data.note} {data.unknown} van {data.total} kenmerken nog onbekend. Klik op een punt voor de bron.</p>
    </div>
  );
}

function Chip({ on, onClick, children }: { on: boolean; onClick: () => void; children: React.ReactNode }) {
  return <button onClick={onClick} className={cn("h-8 rounded-[9px] px-2.5 text-[12.5px] font-semibold ring-1", on ? "bg-ink text-white ring-ink" : "bg-white text-ink-soft ring-line hover:bg-surface")}>{children}</button>;
}

function WhatWorksCard() {
  const { data } = useQuery({ queryKey: ["argument-stats"], queryFn: () => api.get<any[]>("/insights/arguments/stats") });
  return (
    <Card className="p-5">
      <div className="mb-1 text-[15px] font-extrabold">Wat werkt in gesprekken</div>
      {!data?.length ? <p className="text-[13px] text-ink-muted">Nog geen gesprekken met afloop vastgelegd (laatste 180 dagen). Adviseurs geven na ‘Klant noemde…’ aan welk argument ze gebruikten en hoe het afliep.</p> : (
        <ul className="mt-2 space-y-2">
          {data.map((r) => (
            <li key={r.key} className="grid grid-cols-[150px_1fr_90px] items-center gap-3 text-[13px]">
              <span className="truncate font-semibold">{r.label}</span>
              <div className="flex h-3 overflow-hidden rounded-full bg-surface">
                <div className="bg-[#00a383]" style={{ width: `${r.rate}%` }} />
                <div className="bg-[#e8544e]/70" style={{ width: `${100 - r.rate}%` }} />
              </div>
              <span className="text-right tabular"><b>{r.rate}%</b> <span className="text-ink-muted">behouden · {r.total}×</span></span>
            </li>
          ))}
        </ul>
      )}
      {data && data.length > 0 && data.reduce((a, r) => a + r.total, 0) < 20 && <p className="mt-3 text-[11.5px] text-ink-faint">Nog weinig gesprekken: lees dit als eerste indicatie.</p>}
    </Card>
  );
}

function HuntBoard() {
  const { data } = useQuery({ queryKey: ["hunt-board"], queryFn: () => api.get<any[]>("/insights/gaps/board") });
  return (
    <Card className="p-5">
      <div className="mb-1 text-[15px] font-extrabold">Gatenjacht</div>
      {!data?.length ? <p className="text-[13px] text-ink-muted">Nog geen voorstellen. Adviseurs vullen lege vakjes via Meer → Wat ontbreekt; jij keurt goed bij Snel beoordelen. 3 punten per goedgekeurd voorstel.</p> : (
        <ol className="mt-2 divide-y divide-line">
          {data.map((r, k) => (
            <li key={r.name} className="flex items-center gap-3 py-2 text-[13.5px]">
              <span className={cn("flex h-6 w-6 items-center justify-center rounded-full text-[12px] font-bold", k === 0 ? "bg-[#00a383] text-white" : "bg-surface text-ink-muted")}>{k + 1}</span>
              <span className="flex-1 font-semibold">{r.name}</span>
              <span className="text-[12px] text-ink-muted">{r.approved} goedgekeurd{r.pending ? ` · ${r.pending} wacht` : ""}</span>
              <span className="w-14 text-right font-extrabold tabular">{r.points} pt</span>
            </li>
          ))}
        </ol>
      )}
    </Card>
  );
}

function OfferForm({ pid, name, level, vehicle }: { pid: number; name: string; level: string; vehicle: string }) {
  const qc = useQueryClient();
  const [amount, setAmount] = React.useState("");
  const [period, setPeriod] = React.useState("maand");
  const [year, setYear] = React.useState("");
  const [done, setDone] = React.useState(false);
  const save = async () => {
    try {
      await api.post("/insights/offers", { provider_id: pid, amount, period, level: level || null, vehicle, build_year: year || null });
      setDone(true); setAmount(""); setYear("");
      toast.success(`Offerte van ${name} vastgelegd`);
      ["premiums", "talkcard", "teamlead"].forEach((k) => qc.invalidateQueries({ queryKey: [k] }));
    } catch (e: any) { toast.error(e.message); }
  };
  return (
    <div className="mt-4 border-t border-line pt-4">
      <div className="mb-1 text-[13px] font-bold">Offerte van de klant</div>
      <p className="mb-2 text-[12px] text-ink-muted">Noemt de klant een premie van {name}? Leg die vast; zo ontstaat een echte prijsvergelijking.{level ? "" : " Kies bovenaan de dekking voor een zuivere vergelijking."}</p>
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-ink-muted">€</span>
        <input aria-label="Premie" inputMode="decimal" value={amount} onChange={(e) => { setAmount(e.target.value); setDone(false); }} placeholder="bedrag"
          className="h-9 w-[90px] rounded-[10px] border-0 bg-white px-2.5 text-[13px] ring-1 ring-line focus:outline-none focus:ring-2 focus:ring-[#f2994a]" />
        <select aria-label="Periode" value={period} onChange={(e) => setPeriod(e.target.value)} className="h-9 rounded-[10px] border-0 bg-white px-2 text-[13px] ring-1 ring-line">
          <option value="maand">per maand</option><option value="jaar">per jaar</option>
        </select>
        <input aria-label="Bouwjaar" inputMode="numeric" value={year} onChange={(e) => setYear(e.target.value)} placeholder="bouwjaar"
          className="h-9 w-[90px] rounded-[10px] border-0 bg-white px-2.5 text-[13px] ring-1 ring-line focus:outline-none focus:ring-2 focus:ring-[#f2994a]" />
        <Button size="sm" variant="outline" disabled={!amount} onClick={save}>{done ? "Opgeslagen" : "Vastleggen"}</Button>
      </div>
    </div>
  );
}

const VEH: Record<string, string> = { auto: "Auto", motor: "Motor", bromfiets: "Bromfiets" };

function NotYetCompared() {
  const nav = useNavigate();
  return (
    <Notice tone="attention" icon={<Sparkles />} title="De vergelijking is nog niet gemaakt">
      De voorwaarden zijn opgehaald, maar nog niet gelezen. Laat AI ze lezen in het startpakket (stap 3; je ziet eerst de kosten).{" "}
      <button className="font-semibold underline" onClick={() => nav("/start")}>Naar het startpakket</button>
    </Notice>
  );
}

function CountUp({ to }: { to: number }) {
  const [n, setN] = React.useState(0);
  React.useEffect(() => {
    const reduce = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    if (reduce || to === 0) { setN(to); return; }
    let i = 0;
    const t = setInterval(() => { i += 1; setN(i); if (i >= to) clearInterval(t); }, Math.max(40, 500 / to));
    return () => clearInterval(t);
  }, [to]);
  return <>{n}</>;
}

function Scoreboard({ a, b, name, sub }: { a: number; b: number; name: string; sub?: string }) {
  const lead = a > b ? "Vetera voor" : a < b ? `${name} voor` : "Gelijk";
  return (
    <div className="rounded-[16px] bg-ink px-5 py-2.5 text-center text-white shadow-lift">
      <div className="flex items-baseline justify-center gap-3 font-extrabold tabular leading-none">
        <span className="text-[34px] text-[#5fe0bf]"><CountUp to={a} /></span>
        <span className="text-[20px] text-white/40">–</span>
        <span className="text-[34px] text-[#ff8a80]"><CountUp to={b} /></span>
      </div>
      <div className="mt-1 text-[10.5px] font-semibold uppercase tracking-wider text-white/70">Vetera · {lead} · {name}</div>
      {sub && <div className="mt-0.5 text-[10px] text-white/50">{sub}</div>}
    </div>
  );
}

function ChangesCard() {
  const nav = useNavigate();
  const qc = useQueryClient();
  const { data } = useQuery({ queryKey: ["changes"], queryFn: () => api.get<any[]>("/notifications", { type: "voorwaarden_gewijzigd", status: "open" }) });
  const items = (data || []).filter((n) => n.title.startsWith("Mogelijk gewijzigd")).slice(0, 6);
  if (!items.length) return null;
  const done = async (id: number) => { await api.patch(`/notifications/${id}`, { status: "gearchiveerd" }); qc.invalidateQueries({ queryKey: ["changes"] }); };
  return (
    <Card className="p-5 ring-2 ring-[#e8544e]/40">
      <div className="mb-1 flex items-center gap-2 text-[15px] font-extrabold"><Bell className="h-5 w-5 text-[#e8544e]" /> Mogelijk gewijzigde voorwaarden</div>
      <p className="mb-3 text-[12.5px] text-ink-muted">Bij een nieuwe documentversie staat de passage niet meer letterlijk in de tekst. Controleer of de regel is aangepast; de vastgelegde waarde blijft staan tot iemand hem wijzigt.</p>
      <ul className="divide-y divide-line">
        {items.map((n) => (
          <li key={n.id} className="flex items-center justify-between gap-3 py-2 text-[13px]">
            <span className="min-w-0"><b>{n.title.replace("Mogelijk gewijzigd: ", "")}</b> <span className="text-ink-muted">· {relative(n.created_at)}</span></span>
            <span className="flex shrink-0 gap-1">
              <Button size="sm" variant="ghost" onClick={() => n.link && nav(n.link)}>Bekijken <ArrowRight className="h-3.5 w-3.5" /></Button>
              <Button size="sm" variant="ghost" onClick={() => done(n.id)}>Gecontroleerd</Button>
            </span>
          </li>
        ))}
      </ul>
    </Card>
  );
}

function ArgumentsCard({ vehicle, level }: { vehicle: string; level: string }) {
  const { data } = useQuery({ queryKey: ["arguments", vehicle, level], queryFn: () => api.get<any[]>("/insights/arguments", { vehicle, level: level || undefined }) });
  const copy = async (t: string) => { try { await navigator.clipboard.writeText(t); toast.success("Gekopieerd"); } catch { toast.error("Kopiëren lukt niet in deze browser"); } };
  if (!data?.length) return null;
  return (
    <Card className="p-5" id="verkoopargumenten">
      <div className="mb-1 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-[15px] font-extrabold"><Megaphone className="h-5 w-5 text-[#00a383]" /> Verkoopargumenten</div>
        <Button size="sm" variant="outline" onClick={() => copy(data.map((a) => `• ${a.sentence}`).join("\n"))}>Alles kopiëren</Button>
      </div>
      <p className="mb-3 text-[12.5px] text-ink-muted">Waar Vetera aantoonbaar ruimer is, klaar voor website, folder of training.</p>
      <ul className="space-y-2">
        {data.slice(0, 6).map((a) => (
          <li key={a.key} className="flex items-start gap-3 rounded-[14px] bg-[#f0fbf8] px-4 py-3">
            <span className="mt-0.5 rounded-full bg-[#00a383] px-2 text-[11px] font-bold leading-[18px] text-white tabular">{a.count}/{a.total}</span>
            <span className="flex-1 text-[13.5px] leading-relaxed">{a.sentence}</span>
            <button onClick={() => copy(a.sentence)} className="text-[12px] font-semibold text-[#00775f] hover:underline">Kopieer</button>
          </li>
        ))}
      </ul>
    </Card>
  );
}

function OffersCard({ vehicle }: { vehicle: string }) {
  const { data } = useQuery({ queryKey: ["offers", vehicle], queryFn: () => api.get<any[]>("/insights/offers", { vehicle }) });
  const max = Math.max(1, ...(data || []).map((o) => o.max));
  return (
    <Card className="p-5">
      <div className="mb-1 text-[15px] font-extrabold">Prijsbeeld uit offertes van klanten</div>
      {!data?.length ? <p className="text-[13px] text-ink-muted">Nog geen offertes. Adviseurs leggen ze vast op de gesprekskaart (‘Offerte van de klant’); hier verschijnt dan per aanbieder en dekking de mediane jaarpremie.</p> : (
        <ul className="mt-3 space-y-2">
          {data.map((o, i) => (
            <li key={i} className="grid grid-cols-[160px_1fr_110px] items-center gap-3 text-[13px]">
              <span className="truncate font-semibold">{o.provider} <span className="font-normal text-ink-muted">· {o.coverage}</span></span>
              <div className="relative h-3 rounded-full bg-surface">
                <div className="absolute h-3 rounded-full bg-[#f2994a]/30" style={{ left: `${(o.min / max) * 100}%`, width: `${Math.max(2, ((o.max - o.min) / max) * 100)}%` }} />
                <div className="absolute top-[-2px] h-4 w-1.5 rounded bg-[#f2994a]" style={{ left: `${(o.median / max) * 100}%` }} />
              </div>
              <span className="text-right tabular font-semibold">€ {o.median.toLocaleString("nl-NL")} <span className="font-normal text-ink-muted">({o.count}×)</span></span>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}

function Stat2({ label, value, color, hint }: { label: string; value: React.ReactNode; color: string; hint?: string }) {
  return (
    <div className="min-w-[96px] rounded-[14px] bg-white px-3.5 py-2 shadow-soft ring-1 ring-line">
      <div className="text-[11px] font-semibold text-ink-muted">{label}</div>
      <div className="text-[22px] font-extrabold tabular leading-tight" style={{ color }}>{value}</div>
      {hint && <div className="text-[10.5px] text-ink-faint">{hint}</div>}
    </div>
  );
}

function StartHint() {
  const nav = useNavigate();
  return (
    <Card className="overflow-hidden">
      <div className="soft-hero px-8 py-12 text-center" style={{ background: "linear-gradient(135deg,#e6faf4 0%,#efeaff 60%,#fff2e6 100%)" }}>
        <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-white text-[#00866f] shadow-soft"><Rocket className="h-7 w-7" /></div>
        <h1 className="text-[26px] font-extrabold">Nog geen concurrenten</h1>
        <p className="mx-auto mt-2 max-w-lg text-[14px] text-ink-muted">Met het startpakket worden Vetera en de belangrijkste concurrenten klaargezet en worden hun actuele voorwaarden van de eigen websites opgehaald.</p>
        <Button variant="primary" size="lg" className="mt-6" icon={<Rocket className="h-4 w-4" />} onClick={() => nav("/start")}>Naar het startpakket</Button>
      </div>
    </Card>
  );
}

/* ================================================================== Teamleider */
/** Snelkoppelingen naar de diepere teamleider-inzichten. */
function InsightLinks() {
  const nav = useNavigate();
  const L = [
    { to: "/marktinzicht?tab=klanttypes", title: "Per klanttype", text: "Toerrijder, rally, verzamelaar …", color: "#2a78d6" },
    { to: "/marktinzicht?tab=standaard", title: "Marktstandaard", text: "Boven, op of onder de markt", color: "#00a383" },
    { to: "/marktinzicht?tab=verlies", title: "Waarom verliezen we", text: "Verloren gesprekken naast de voorwaarden", color: "#e8544e" },
    { to: "/prijscheck", title: "Prijscheck", text: "Halfjaarlijks premies naast dekking", color: "#f2994a" },
  ];
  return (
    <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
      {L.map((l) => (
        <button key={l.to} onClick={() => nav(l.to)} className="group rounded-[16px] bg-white px-4 py-3 text-left shadow-soft ring-1 ring-line transition-all hover:-translate-y-[1px]">
          <div className="flex items-center gap-1.5 text-[14px] font-bold"><span className="h-2 w-2 rounded-full" style={{ background: l.color }} />{l.title}<ArrowRight className="h-3.5 w-3.5 opacity-0 transition-opacity group-hover:opacity-100" /></div>
          <div className="mt-0.5 text-[12.5px] text-ink-muted">{l.text}</div>
        </button>
      ))}
    </div>
  );
}

function TeamleadHome() {
  const nav = useNavigate();
  const [level, setLevel] = React.useState("");
  const [days, setDays] = React.useState(90);
  const [segment, setSegment] = React.useState("oldtimer");
  const [foreign, setForeign] = React.useState(true);
  const [sel, setSel] = React.useState<number | null>(null);
  const [veh, setVeh] = React.useState("auto");
  const { data, isLoading } = useQuery({ queryKey: ["teamlead", level, days, segment, foreign, veh], queryFn: () => api.get("/insights/teamlead", { level: level || undefined, days, segment, foreign, vehicle: veh }), placeholderData: (p) => p });
  React.useEffect(() => { setSel(null); }, [segment]);
  if (isLoading || !data) return <Loading />;
  if (!data.providers.length && !Object.keys(data.segment_counts || {}).length) return <StartHint />;
  const q = data.quality;
  const pct = q.findings ? Math.round((q.reviewed / q.findings) * 100) : 0;
  const maxBar = Math.max(1, ...data.providers.map((p: any) => Math.max(p.better, p.worse)));
  return (
    <div className="space-y-6">
      {q.findings === 0 && <NotYetCompared />}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="text-[13px] font-semibold text-[#6a4be6]">Marktbeeld</div>
          <h1 className="text-[32px] font-extrabold tracking-tightest">Hoe staat Vetera ervoor?</h1>
          <p className="mt-1 text-[14px] text-ink-muted">Vetera tegenover {data.providers.length} {SEG_NAME[segment]}producten, op basis van hun actuele voorwaarden.</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex gap-1 rounded-[14px] bg-white p-1 shadow-soft ring-1 ring-line">
            {Object.entries(data.segments as Record<string, string>).map(([k, l]) => (
              <button key={k} onClick={() => setSegment(k)} className={cn("h-8 rounded-[10px] px-3 text-[13px] font-semibold", segment === k ? "bg-[#6a4be6] text-white" : "text-ink-muted hover:bg-surface hover:text-ink")}>
                {l} <span className="opacity-70 tabular">{data.segment_counts?.[k] || 0}</span>
              </button>
            ))}
          </div>
          <label className="flex h-10 items-center gap-2 rounded-[12px] bg-white px-3 text-[13px] font-semibold shadow-soft ring-1 ring-line">
            <input type="checkbox" checked={foreign} onChange={(e) => setForeign(e.target.checked)} className="h-4 w-4 accent-[#6a4be6]" /> Buitenland
          </label>
          <VehiclePicker value={veh} onChange={(v) => { setVeh(v); setSel(null); }} />
          <LevelPicker value={level} onChange={setLevel} />
          <select value={days} onChange={(e) => setDays(Number(e.target.value))} aria-label="Periode" className="h-10 rounded-[12px] border-0 bg-white px-3 text-[13px] font-semibold shadow-soft ring-1 ring-line">
            <option value={30}>30 dagen</option><option value={90}>90 dagen</option><option value={365}>12 maanden</option>
          </select>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Tile color="#00a383" label="Concurrenten vergeleken" value={data.providers.length} />
        <Tile color="#e8544e" label="Punten waar we verliezen" value={data.losing.reduce((a: number, x: any) => a + x.count, 0)} />
        <Tile color="#f2994a" label={`Genoemd in gesprekken (${days} d)`} value={data.mentions_total} />
        <Tile color="#7b5cf0" label="Door mens gecontroleerd" value={`${pct}%`} hint={`${q.reviewed} van ${q.findings} bevindingen`} />
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <WorkCard />
        <WeekCard />
      </div>

      <InsightLinks />

      {data.actions.length > 0 && (
        <Card className="p-5">
          <div className="mb-3 flex items-center gap-2 text-[15px] font-extrabold"><Sparkles className="h-5 w-5 text-[#6a4be6]" /> Aanbevolen acties</div>
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            {data.actions.map((a: any, i: number) => (
              <button key={i} onClick={() => a.link && (a.link.startsWith("#") ? document.getElementById(a.link.slice(1))?.scrollIntoView({ behavior: "smooth" }) : nav(a.link))} disabled={!a.link} className={cn("rounded-[14px] px-4 py-3 text-left", a.link && "transition-transform hover:-translate-y-[1px]")} style={{ background: ACTION_BG[a.type] || "rgb(var(--surface))" }}>
                <div className="flex items-center gap-1 text-[14px] font-bold">{a.title}{a.link && <ArrowRight className="h-3.5 w-3.5" />}</div>
                <div className="mt-0.5 text-[13px] text-ink-soft">{a.text}</div>
              </button>
            ))}
          </div>
        </Card>
      )}

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <RankCard title="Waar verliezen we" icon={<TrendingDown className="h-5 w-5 text-[#e8544e]" />} items={data.losing} color="#e8544e" total={data.providers.length} empty="Nog geen punten gevonden waar concurrenten aantoonbaar ruimer zijn." />
        <RankCard title="Waar winnen we" icon={<TrendingUp className="h-5 w-5 text-[#00a383]" />} items={data.winning} color="#00a383" total={data.providers.length} empty="Nog geen punten gevonden waar Vetera aantoonbaar ruimer is." />
      </div>

      <ChangesCard />
      <ArgumentsCard vehicle={veh} level={level} />
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
        <WhatWorksCard />
        <OffersCard vehicle={veh} />
        <QuizBoard />
        <HuntBoard />
      </div>

      <Card className="overflow-hidden">
        <div className="flex items-center justify-between px-5 pt-4 pb-2">
          <div className="text-[15px] font-extrabold">Per concurrent</div>
          <div className="flex gap-4 text-[11.5px] text-ink-muted"><span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-sm bg-[#00a383]" />Vetera beter</span><span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-sm bg-[#e8544e]" />concurrent beter</span></div>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-[13.5px]">
            <thead><tr className="text-left text-[11.5px] font-semibold uppercase tracking-wide text-ink-faint">
              <th className="px-5 py-2">Concurrent</th><th className="px-3 py-2">Voor- en nadelen</th><th className="px-3 py-2 text-right">Bekend</th><th className="px-3 py-2 text-right">Prijs t.o.v. Vetera</th><th className="px-5 py-2 text-right">Genoemd</th>
            </tr></thead>
            <tbody>
              {data.providers.map((p: any) => (
                <tr key={p.id} onClick={() => setSel(sel === p.id ? null : p.id)} className={cn("cursor-pointer border-t border-line hover:bg-surface/60", sel === p.id && "bg-[#f4f1ff]")}>
                  <td className="px-5 py-2.5"><div className="flex items-center gap-2.5"><ProviderLogo name={p.name} logoUrl={p.logo} size={28} id={p.id} />
                    <div><div className="flex items-center gap-1.5 font-semibold">{p.name}{p.market !== "NL" && <span className="rounded bg-surface px-1 text-[10.5px] font-bold text-ink-muted">{p.market}</span>}</div><div className="text-[11.5px] text-ink-muted">{p.product}</div></div></div></td>
                  <td className="px-3 py-2.5">
                    <div className="flex items-center gap-1.5">
                      <div className="flex w-[110px] justify-end"><div className="h-3 rounded-l-md bg-[#00a383]" style={{ width: `${(p.better / maxBar) * 100}%` }} /></div>
                      <div className="flex w-[110px]"><div className="h-3 rounded-r-md bg-[#e8544e]" style={{ width: `${(p.worse / maxBar) * 100}%` }} /></div>
                      <span className="ml-1 text-[12px] tabular text-ink-muted">{p.better} / {p.worse}</span>
                    </div>
                  </td>
                  <td className="px-3 py-2.5 text-right tabular text-ink-muted">{p.total ? `${p.known} van ${p.total}` : "–"}</td>
                  <td className="px-3 py-2.5 text-right tabular">{p.price_pct == null ? <span className="text-ink-faint">geen premies</span> : <span className={cn("font-semibold", p.price_pct > 0 ? "text-[#00775f]" : "text-[#c0332b]")}>{p.price_pct > 0 ? "+" : ""}{p.price_pct.toFixed(0)}%</span>}</td>
                  <td className="px-5 py-2.5 text-right tabular font-semibold">{p.mentions || <span className="font-normal text-ink-faint">0</span>}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {!data.providers.length && <p className="px-5 py-4 text-[13px] text-ink-muted">Nog geen {SEG_NAME[segment]}producten gevonden.</p>}
        <p className="border-t border-line px-5 py-2.5 text-[11.5px] text-ink-muted">Prijs: positief = concurrent duurder dan Vetera. Klik op een rij voor de voor- en nadelen.{segment !== "oldtimer" && " Vetera heeft geen eigen " + SEG_NAME[segment] + "product; er wordt vergeleken met de Vetera-oldtimerpolis."}</p>
      </Card>
      {sel && <TalkCard pid={sel} level={level} vehicle={veh} onVehicle={setVeh} segment={segment} />}

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Card className="p-5">
          <div className="mb-3 text-[15px] font-extrabold">Wat noemen klanten?</div>
          {data.reasons.length ? data.reasons.map((r: any) => (
            <div key={r.reason} className="mb-2 flex items-center gap-3 text-[13px]">
              <span className="w-[200px] truncate">{r.reason}</span>
              <div className="h-2.5 flex-1 rounded-full bg-surface"><div className="h-2.5 rounded-full bg-[#f2994a]" style={{ width: `${(r.count / Math.max(...data.reasons.map((x: any) => x.count))) * 100}%` }} /></div>
              <span className="w-8 text-right font-semibold tabular">{r.count}</span>
            </div>
          )) : <p className="text-[13px] text-ink-muted">Nog niets vastgelegd. Adviseurs kunnen op hun gesprekskaart met één klik aangeven dat een klant een concurrent noemde.</p>}
        </Card>
        <Card className="p-5">
          <div className="mb-3 flex items-center justify-between">
            <div className="text-[15px] font-extrabold">Gewijzigde voorwaarden</div>
            <Button size="sm" variant="ghost" onClick={() => nav("/marktmonitor")}>Marktmonitor <ArrowRight className="h-3.5 w-3.5" /></Button>
          </div>
          {data.changes.length ? (
            <ul className="divide-y divide-line">
              {data.changes.map((c: any, i: number) => (
                <li key={i} className="flex cursor-pointer items-center justify-between gap-3 py-2 text-[13px] hover:text-ink" onClick={() => nav(`/documenten/${c.document_id}`)}>
                  <span className="min-w-0 truncate"><b>{c.provider}</b> · {c.document}</span>
                  <span className="shrink-0 text-[12px] text-ink-muted">{c.changes ?? "?"} wijzigingen · {relative(c.date)}</span>
                </li>
              ))}
            </ul>
          ) : <p className="text-[13px] text-ink-muted">Geen wijzigingen in deze periode. Start een broncontrole in de Marktmonitor om nieuwe versies op te halen.</p>}
        </Card>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <Button variant="primary" icon={<FileText className="h-4 w-4" />} onClick={() => nav("/rapportages")}>Maandrapport voor het teamoverleg</Button>
        <Button variant="outline" icon={<ShieldCheck className="h-4 w-4" />} onClick={() => nav("/beoordelen")}>Snel beoordelen</Button>
      </div>
    </div>
  );
}

const SEG_NAME: Record<string, string> = { oldtimer: "oldtimer", youngtimer: "youngtimer", sportauto: "sportauto" };

const ACTION_BG: Record<string, string> = Object.fromEntries(Object.entries({ product: "#e8544e", training: "#f2994a", verkoop: "#00a383", kwaliteit: "#7b5cf0", premie: "#2a78d6" }).map(([k, c]) => [k, `color-mix(in srgb, ${c} 11%, var(--mix-base))`]));

function Tile({ color, label, value, hint }: { color: string; label: string; value: React.ReactNode; hint?: string }) {
  return (
    <div className="rounded-[20px] p-4 text-white shadow-soft" style={{ background: `linear-gradient(155deg, color-mix(in srgb, ${color} 80%, white) 0%, ${color} 100%)` }}>
      <div className="text-[12.5px] font-semibold opacity-90">{label}</div>
      <div className="mt-1 text-[32px] font-extrabold tabular leading-tight">{value}</div>
      {hint && <div className="text-[11.5px] opacity-85">{hint}</div>}
    </div>
  );
}

function RankCard({ title, icon, items, color, total, empty }: { title: string; icon: React.ReactNode; items: any[]; color: string; total: number; empty: string }) {
  return (
    <Card className="p-5">
      <div className="mb-3 flex items-center gap-2 text-[15px] font-extrabold">{icon} {title}</div>
      {items.length ? (
        <ul className="space-y-2.5">
          {items.map((x) => (
            <li key={x.feature}>
              <div className="flex items-center justify-between text-[13.5px]"><span className="font-semibold">{x.feature}</span><span className="text-[12px] tabular text-ink-muted">{x.count} van {total}</span></div>
              <div className="mt-1 h-2 rounded-full bg-surface"><div className="h-2 rounded-full" style={{ width: `${(x.count / Math.max(total, 1)) * 100}%`, background: color }} /></div>
              <div className="mt-0.5 truncate text-[11.5px] text-ink-muted">{x.providers.join(", ")}</div>
            </li>
          ))}
        </ul>
      ) : <EmptyState className="py-6" title="Nog niets vastgesteld" description={empty} />}
    </Card>
  );
}

function WorkCard() {
  const { data } = useQuery({ queryKey: ["worklist"], queryFn: () => api.get("/insights/worklist") });
  return (
    <Card className="p-5">
      <div className="mb-3 flex items-center justify-between">
        <div className="flex items-center gap-2 text-[15px] font-extrabold"><ClipboardList className="h-5 w-5 text-[#e8544e]" /> Wat moet er nog gebeuren?</div>
        <Link to="/werklijst" className="text-[12.5px] font-semibold text-accent hover:underline">Alles</Link>
      </div>
      {!data ? <Loading /> : data.items.length ? <WorklistItems data={data} compact /> : <p className="text-[13px] text-ink-muted">Alles bijgewerkt.</p>}
    </Card>
  );
}

function WeekCard() {
  const { data } = useQuery({ queryKey: ["weekly"], queryFn: () => api.get("/insights/weekly") });
  if (!data) return <Card className="p-5"><Loading /></Card>;
  const n = data.kept + data.lost;
  return (
    <Card className="p-5">
      <div className="mb-3 flex items-center gap-2 text-[15px] font-extrabold"><CalendarDays className="h-5 w-5 text-[#2a78d6]" /> Deze week</div>
      <div className="mb-3 grid grid-cols-3 gap-2 text-center">
        {[["Gesprekken", data.conversations], ["Behouden", n ? `${data.kept} / ${n}` : "–"], ["Voorstellen", data.proposals + data.scripts]].map(([l, v]) => (
          <div key={l as string} className="rounded-[12px] bg-surface py-2"><div className="text-[20px] font-extrabold tabular">{v}</div><div className="text-[11.5px] font-semibold text-ink-muted">{l}</div></div>
        ))}
      </div>
      <ul className="space-y-1.5 text-[13px]">
        {data.objections.length > 0 && <li><b>Vaakst gehoord:</b> {data.objections.map((o: any) => `${o.label} (${o.count}×)`).join(", ")}</li>}
        {data.changes.length > 0 && <li><b>Voorwaarden gewijzigd:</b> {data.changes.map((c: any) => c.name).join(", ")}</li>}
        {data.changed_features.length > 0 && <li><b>Wat veranderde:</b> {data.changed_features.map((f: any) => f.feature).join(", ")}</li>}
        {data.questions.length > 0 && <li><b>Vragen van adviseurs:</b> {data.questions.length} (zie werklijst)</li>}
        {!data.objections.length && !data.changes.length && !data.questions.length && <li className="text-ink-muted">Rustige week: geen wijzigingen en nog geen gesprekken vastgelegd.</li>}
      </ul>
    </Card>
  );
}
