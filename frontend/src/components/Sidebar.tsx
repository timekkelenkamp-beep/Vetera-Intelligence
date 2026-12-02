import * as React from "react";
import { NavLink, useLocation } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { motion } from "motion/react";
import { ChevronDown, LogOut } from "lucide-react";
import { api } from "@/lib/api";
import { cn } from "@/lib/utils";
import { AI_ONLY, MODULES, NAV_ADVISOR, NAV_MAIN, NAV_MORE, tileStyle, type ModuleKey } from "@/lib/modules";
import { useMyName, useRole } from "@/lib/role";

function Item({ k, count, label }: { k: ModuleKey; count?: number; label?: string }) {
  const n = MODULES[k];
  return (
    <NavLink to={n.to} end={n.end} className="block">
      {({ isActive }) => (
        <div className={cn("relative flex items-center gap-3 rounded-[12px] px-2.5 py-[8px] text-[14px] transition-colors",
          isActive ? "font-semibold text-ink" : "font-medium text-ink-soft hover:bg-surface hover:text-ink")}>
          {isActive && <motion.div layoutId="nav-active" className="absolute inset-0 rounded-[12px]" style={{ background: `color-mix(in srgb, ${n.color} 16%, var(--mix-base))` }} transition={{ type: "spring", bounce: 0.12, duration: 0.4 }} />}
          <span className="relative flex h-[26px] w-[26px] shrink-0 items-center justify-center rounded-[8px] shadow-[0_1px_2px_rgba(0,0,0,0.15)]" style={tileStyle(n.color)}>
            <n.icon className="h-[14px] w-[14px] text-white" strokeWidth={2.3} />
          </span>
          <span className="relative flex-1 truncate">{label || n.label}</span>
          {!!count && <span className="relative rounded-full px-1.5 text-[10.5px] font-bold leading-[17px] text-white tabular" style={{ background: n.color }}>{count}</span>}
        </div>
      )}
    </NavLink>
  );
}

export function Sidebar({ cloud }: { cloud?: boolean }) {
  const loc = useLocation();
  const [role] = useRole();
  const advisor = role !== "teamleider";
  const moreItems = NAV_MORE.filter((k) => !advisor || !AI_ONLY.includes(k));
  const work = useQuery({ queryKey: ["worklist"], queryFn: () => api.get("/insights/worklist"), enabled: !advisor, staleTime: 60_000 });
  const [name] = useMyName();
  const calls = useQuery({ queryKey: ["followups", name], queryFn: () => api.get("/sales/followups", { adviser: name || undefined }), enabled: advisor, refetchInterval: 300_000 });
  const notes = useQuery({ queryKey: ["notif-count"], queryFn: () => api.get<any[]>("/notifications", { status: "nieuw" }), refetchInterval: 60_000 });
  const count = notes.data?.length || 0;
  const inMore = NAV_MORE.some((k) => MODULES[k].to !== "/" && loc.pathname.startsWith(MODULES[k].to));
  const [more, setMore] = React.useState(inMore);
  React.useEffect(() => { if (inMore) setMore(true); }, [inMore]);
  return (
    <aside className="fixed inset-y-0 left-0 z-30 flex w-[244px] flex-col border-r border-line bg-white">
      <div className="flex items-center gap-3 px-5 pt-6 pb-6">
        <div className="flex h-9 w-9 items-center justify-center rounded-[11px] shadow-[0_2px_6px_rgba(0,134,111,0.35)]" style={tileStyle("#00866f")}>
          <svg viewBox="0 0 64 64" className="h-[18px] w-[18px]"><path d="M14 18l18 30 18-30" fill="none" stroke="#fff" strokeWidth="7.5" strokeLinecap="round" strokeLinejoin="round" /></svg>
        </div>
        <div className="leading-tight">
          <div className="text-[16px] font-extrabold tracking-tight text-ink">Vetera</div>
          <div className="text-[11.5px] font-medium text-ink-muted">Intelligence</div>
        </div>
      </div>
      <nav className="flex-1 space-y-1 overflow-y-auto px-3">
        {advisor ? NAV_ADVISOR.map((k) => <Item key={k} k={k} label={k === "overzicht" ? "Gesprek" : undefined} count={k === "opvolgen" ? calls.data?.today : undefined} />) : <>
        {NAV_MAIN.map((k) => <Item key={k} k={k} count={k === "werklijst" ? work.data?.items?.filter((i: any) => i.key !== "beoordelen").reduce((a: number, i: any) => a + i.count, 0) : undefined} />)}
        <button onClick={() => setMore((v) => !v)} className="mt-2 flex w-full items-center gap-3 rounded-[12px] px-2.5 py-[8px] text-left text-[14px] font-medium text-ink-soft hover:bg-surface hover:text-ink" aria-expanded={more}>
          <span className="flex h-[26px] w-[26px] items-center justify-center rounded-[8px] bg-surface-sunken text-ink-muted"><ChevronDown className={cn("h-4 w-4 transition-transform", more && "rotate-180")} /></span>
          <span className="flex-1">Meer</span>
          {!more && count > 0 && <span className="rounded-full bg-[#e8544e] px-1.5 text-[10.5px] font-bold leading-[17px] text-white">{count}</span>}
        </button>
        {more && <div className="space-y-1 pb-3">{moreItems.map((k) => <Item key={k} k={k} count={k === "marktmonitor" ? count : undefined} />)}</div>}
        </>}
      </nav>
      {cloud ? (
        <div className="flex items-center justify-between border-t border-line px-5 py-3.5 text-[11px] text-ink-faint">
          <span>Online · beveiligd</span>
          <button onClick={async () => { await api.post("/auth/logout"); window.location.href = "/"; }} className="inline-flex items-center gap-1 rounded-md px-1.5 py-1 text-ink-muted hover:bg-surface hover:text-ink" title="Uitloggen"><LogOut className="h-3.5 w-3.5" /> Uitloggen</button>
        </div>
      ) : (
        <div className="border-t border-line px-5 py-3.5 text-[11px] leading-relaxed text-ink-faint">Lokaal · gegevens blijven op deze computer</div>
      )}
    </aside>
  );
}
