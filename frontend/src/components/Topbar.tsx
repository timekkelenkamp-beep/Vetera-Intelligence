import { Search, Headset, Users, Moon, Sun, HelpCircle } from "lucide-react";
import { useTextSize, useTheme } from "@/lib/theme";
import { useNavigate, useLocation } from "react-router-dom";
import { motion } from "motion/react";
import { cn } from "@/lib/utils";
import * as React from "react";
import { useRole, unlockTeamlead, teamleadUnlocked, type Role } from "@/lib/role";
import { api } from "@/lib/api";
import { Dialog } from "@/components/ui/overlay";
import { Button } from "@/components/ui/primitives";

const ROLES: { value: Role; label: string; icon: typeof Headset; hint: string }[] = [
  { value: "adviseur", label: "Adviseur", icon: Headset, hint: "Voor- en nadelen tijdens het gesprek" },
  { value: "teamleider", label: "Teamleider", icon: Users, hint: "Marktbeeld en acties" },
];

/** Bovenbalk: rolkeuze en zoeken. */
export function Topbar({ onSearch }: { onSearch: () => void }) {
  const [role, setRole] = useRole();
  const nav = useNavigate();
  const loc = useLocation();
  const [theme, toggleTheme] = useTheme();
  const [big, toggleBig] = useTextSize();
  const [ask, setAsk] = React.useState(false);
  const go = (r: Role) => { setRole(r); if (loc.pathname !== "/") nav("/"); };
  const pick = async (r: Role) => {
    if (r === "adviseur" || teamleadUnlocked()) return go(r);
    try {
      const res = await api.post<any>("/settings/team-code-check", { code: "" });
      if (res.ok) { unlockTeamlead(""); return go(r); }
    } catch { /* toon de vraag om de code */ }
    setAsk(true);
  };
  const mac = typeof navigator !== "undefined" && /Mac/i.test(navigator.platform);
  return (
    <div className="no-print sticky top-0 z-20 border-b border-line bg-[color:var(--app-bg)]/85 backdrop-blur-xl">
      <div className="mx-auto flex max-w-[1360px] items-center gap-4 px-10 py-3">
        <div className="flex rounded-[14px] bg-white p-1 shadow-soft ring-1 ring-line" role="tablist" aria-label="Kies je rol">
          {ROLES.map((r) => (
            <button key={r.value} role="tab" aria-selected={role === r.value} title={r.hint}
              onClick={() => pick(r.value)}
              className={cn("relative flex h-9 items-center gap-2 rounded-[10px] px-4 text-[13.5px] font-semibold transition-colors", role === r.value ? "text-white" : "text-ink-muted hover:text-ink")}>
              {role === r.value && <motion.span layoutId="role-pill" className="absolute inset-0 rounded-[10px]" style={{ background: r.value === "adviseur" ? "linear-gradient(160deg,#16b893,#00866f)" : "linear-gradient(160deg,#8f74f5,#6a4be6)" }} transition={{ type: "spring", bounce: 0.15, duration: 0.35 }} />}
              <r.icon className="relative h-4 w-4" />
              <span className="relative">{r.label}</span>
            </button>
          ))}
        </div>
        <div className="flex-1" />
        <button onClick={onSearch} className="flex w-[320px] max-w-[40vw] items-center gap-2 rounded-[12px] bg-white px-3 py-2 text-left text-[13px] text-ink-faint shadow-soft ring-1 ring-line hover:text-ink-muted">
          <Search className="h-4 w-4" />
          <span className="flex-1 truncate">Zoek concurrent, kenmerk of document</span>
          <kbd className="rounded-md bg-surface px-1.5 font-sans text-[11px] text-ink-muted">{mac ? "⌘" : "Ctrl"} K</kbd>
        </button>
        <button onClick={() => window.dispatchEvent(new Event("vi:tour"))} aria-label="Uitleg en rondleiding" title="Uitleg en rondleiding"
          className="flex h-10 w-10 items-center justify-center rounded-[12px] bg-white text-ink-muted shadow-soft ring-1 ring-line hover:text-ink">
          <HelpCircle className="h-[18px] w-[18px]" />
        </button>
        <button onClick={toggleBig} aria-pressed={big} aria-label={big ? "Normale tekst" : "Grotere tekst"} title={big ? "Normale tekst" : "Grotere tekst"}
          className={`flex h-10 w-10 items-center justify-center rounded-[12px] shadow-soft ring-1 ring-line hover:text-ink ${big ? "bg-ink text-white" : "bg-white text-ink-muted"}`}>
          <span className="text-[15px] font-extrabold leading-none">Aa</span>
        </button>
        <button onClick={toggleTheme} aria-label={theme === "donker" ? "Lichte modus" : "Donkere modus"} title={theme === "donker" ? "Lichte modus" : "Donkere modus"}
          className="flex h-10 w-10 items-center justify-center rounded-[12px] bg-white text-ink-muted shadow-soft ring-1 ring-line hover:text-ink">
          {theme === "donker" ? <Sun className="h-[18px] w-[18px]" /> : <Moon className="h-[18px] w-[18px]" />}
        </button>
      </div>
      <TeamCodeDialog open={ask} onClose={() => setAsk(false)} onOk={() => { setAsk(false); go("teamleider"); }} />
    </div>
  );
}

/** Vraagt de teamleidercode voordat de teamleiderrol opent. De code blijft alleen in dit tabblad. */
function TeamCodeDialog({ open, onClose, onOk }: { open: boolean; onClose: () => void; onOk: () => void }) {
  const [code, setCode] = React.useState("");
  const [err, setErr] = React.useState("");
  const [busy, setBusy] = React.useState(false);
  React.useEffect(() => { if (open) { setCode(""); setErr(""); } }, [open]);
  const submit = async () => {
    setBusy(true);
    try {
      const r = await api.post<any>("/settings/team-code-check", { code });
      if (r.ok) { unlockTeamlead(code); onOk(); }
      else setErr(r.wait ? `Te vaak geprobeerd. Wacht ${Math.ceil(r.wait / 60)} minuten.` : "Deze code klopt niet.");
    } catch (e: any) { setErr(e.message); }
    setBusy(false);
  };
  return (
    <Dialog open={open} onOpenChange={(v) => !v && onClose()} size="sm" title="Teamleidercode" description="Vul de code in om de teamleiderrol te openen."
      footer={<><Button variant="ghost" onClick={onClose}>Annuleren</Button><Button variant="primary" loading={busy} disabled={!code} onClick={submit}>Openen</Button></>}>
      <input type="password" inputMode="numeric" autoFocus value={code} onChange={(e) => { setCode(e.target.value); setErr(""); }} onKeyDown={(e) => e.key === "Enter" && code && submit()} aria-label="Teamleidercode"
        className="h-11 w-full rounded-[10px] border-0 bg-surface px-3 text-[18px] tracking-[0.3em] ring-1 ring-line focus:outline-none focus:ring-2 focus:ring-[#7b5cf0]" />
      {err && <p className="mt-2 text-[13.5px] font-semibold text-[#c0332b]">{err}</p>}
    </Dialog>
  );
}
