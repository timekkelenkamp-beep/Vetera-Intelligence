import * as React from "react";
import { useNavigate } from "react-router-dom";
import { MessagesSquare, Search, ShieldCheck, Compass, GraduationCap, ClipboardList, PieChart, BadgeCheck, KeyRound, Smartphone, type LucideIcon } from "lucide-react";
import { Dialog } from "@/components/ui/overlay";
import { Button } from "@/components/ui/primitives";
import { cn } from "@/lib/utils";
import { useMyName, useRole, type Role } from "@/lib/role";

type Step = { icon: LucideIcon; color: string; title: string; text: string; to?: string };
const STEPS: Record<Role, Step[]> = {
  adviseur: [
    { icon: MessagesSquare, color: "#7b5cf0", title: "Het gesprek in vijf stappen", text: "Kies op de startpagina waarvoor de klant belt. De coach leidt je door Opening, Ontdekken, Vergelijken, Bezwaren en Afsluiten, met rechts de rode draad: wat de klant belangrijk vindt en wat nog open is. Sneltoetsen: 1–5 voor de stappen, B voor bezwaren." },
    { icon: Search, color: "#00866f", title: "Vraag eerst, vertel daarna", text: "Spreek eerst af hoe het gesprek gaat, vraag dan open naar de situatie en naar de top 3 van de klant. Stel de vragen die latere bezwaren voorkomen. Vat samen (‘Als ik het goed begrijp…’) en vraag door. Wat de klant niet belangrijk vindt, valt vanzelf weg als argument." },
    { icon: ShieldCheck, color: "#2a78d6", title: "Alles met bron", text: "Elk antwoord komt uit de vastgelegde voorwaarden. Beweeg over ‘bron’ om het citaat te zien. Onbekend? Dan zeg je ‘dat zoek ik voor u uit’, nooit ‘niet verzekerd’." },
    { icon: Compass, color: "#f2994a", title: "Begin bij de situatie", text: "Kies eerst waarvoor de klant belt: net gekocht, verzekerd elders, al klant, of oriënteren. Heeft de klant nog geen verzekeraar, dan vergelijkt de coach met wat de meeste verzekeraars doen. Klant- en offertegegevens leg je nergens vast." },
    { icon: Smartphone, color: "#e8476a", title: "Telefoonstand", text: "Met ‘Telefoonstand’ open je de coach in een smal venster naast je belscherm." },
    { icon: GraduationCap, color: "#e0a800", title: "Oefenen en je eigen voortgang", text: "Oefen bezwaren in een paar minuten. Bij ‘Mijn voortgang’ zie je alleen je eigen resultaten; er is geen ranglijst." },
  ],
  teamleider: [
    { icon: ClipboardList, color: "#e8544e", title: "Werklijst", text: "Alles wat nog moet gebeuren, belangrijkste eerst: voorstellen van adviseurs, ‘Uitzoeken’-vragen, bezwaarantwoorden en onbekende Vetera-gegevens.", to: "/werklijst" },
    { icon: BadgeCheck, color: "#00a383", title: "Vetera-gegevens", text: "De invulhulp zet bovenaan welke velden het meeste ‘onbekend’ weghalen in de vergelijkingen.", to: "/vetera" },
    { icon: PieChart, color: "#2a78d6", title: "Deze week en marktinzicht", text: "Op de startpagina zie je wat er deze week veranderde, welke bezwaren vaak terugkwamen en wat werkte." },
    { icon: KeyRound, color: "#7b5cf0", title: "Teamleidercode voor AI", text: "Stel bij Instellingen een code in. Dan kan niemand AI-tegoed gebruiken zonder die code, ook niet door de rol te wisselen.", to: "/instellingen" },
  ],
};

const seenKey = (r: Role) => `vi-tour-${r}`;
function seen(r: Role) { try { return localStorage.getItem(seenKey(r)) === "1"; } catch { return true; } }

/** Rondleiding bij het eerste gebruik per rol; opnieuw te openen via het vraagteken in de bovenbalk. */
export function Tour() {
  const [role] = useRole();
  const [name, setName] = useMyName();
  const nav = useNavigate();
  const [open, setOpen] = React.useState(false);
  const [i, setI] = React.useState(0);
  const [draft, setDraft] = React.useState(name);
  React.useEffect(() => { if (!seen(role)) { setI(0); setOpen(true); } }, [role]);
  React.useEffect(() => {
    const on = () => { setI(0); setDraft(readDraft()); setOpen(true); };
    const readDraft = () => { try { return localStorage.getItem("vi-name") || ""; } catch { return ""; } };
    window.addEventListener("vi:tour", on);
    return () => window.removeEventListener("vi:tour", on);
  }, []);
  const steps = STEPS[role];
  const close = () => {
    try { localStorage.setItem(seenKey(role), "1"); } catch { /* geen opslag */ }
    if (draft.trim() !== name) setName(draft);
    setOpen(false);
  };
  const s = steps[i];
  const last = i === steps.length - 1;
  return (
    <Dialog open={open} onOpenChange={(v) => (v ? setOpen(true) : close())} title={role === "adviseur" ? "Welkom bij de gesprekscoach" : "Welkom, teamleider"}
      description={`Stap ${i + 1} van ${steps.length}`}
      footer={<>
        <Button variant="ghost" onClick={close}>Overslaan</Button>
        {i > 0 && <Button variant="secondary" onClick={() => setI(i - 1)}>Terug</Button>}
        <Button variant="primary" onClick={() => (last ? close() : setI(i + 1))}>{last ? "Aan de slag" : "Volgende"}</Button>
      </>}>
      <div className="flex gap-4">
        <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl text-white" style={{ background: s.color }}><s.icon className="h-6 w-6" /></span>
        <div>
          <div className="text-[17px] font-extrabold">{s.title}</div>
          <p className="mt-1 text-[14px] leading-relaxed text-ink-soft">{s.text}</p>
          {s.to && <button className="mt-2 text-[13px] font-semibold text-accent hover:underline" onClick={() => { close(); nav(s.to!); }}>Er nu naartoe</button>}
        </div>
      </div>
      <div className="mt-5 flex justify-center gap-1.5" aria-hidden>
        {steps.map((_, j) => <span key={j} className={cn("h-1.5 rounded-full transition-all", j === i ? "w-6 bg-ink" : "w-1.5 bg-line")} />)}
      </div>
      {i === 0 && (
        <label className="mt-5 block rounded-[12px] bg-surface p-3">
          <span className="text-[13px] font-semibold">Je voornaam (optioneel)</span>
          <span className="block text-[12px] text-ink-muted">Voor je eigen opvolglijst en voortgang. Alleen in deze browser; geen klantgegevens.</span>
          <input value={draft} onChange={(e) => setDraft(e.target.value)} aria-label="Je voornaam" placeholder="bijv. Sanne"
            className="mt-2 h-9 w-full rounded-[10px] border-0 bg-white px-3 text-[14px] ring-1 ring-line focus:outline-none focus:ring-2 focus:ring-[#00866f]" />
        </label>
      )}
    </Dialog>
  );
}

/** Vraagt om de teamleidercode zodra de server een AI-aanroep weigert; de code blijft alleen in deze tab bewaard. */
export function AiCodeDialog() {
  const [open, setOpen] = React.useState(false);
  const [code, setCode] = React.useState("");
  React.useEffect(() => {
    const on = () => { setCode(""); setOpen(true); };
    window.addEventListener("vi:ai-code-needed", on);
    return () => window.removeEventListener("vi:ai-code-needed", on);
  }, []);
  const save = () => {
    try { sessionStorage.setItem("vi-ai-code", code); } catch { /* geen opslag */ }
    setOpen(false);
    window.dispatchEvent(new Event("vi:ai-code-set"));
  };
  return (
    <Dialog open={open} onOpenChange={setOpen} size="sm" title="Teamleidercode" description="AI kost tegoed. Vul de teamleidercode in; hij blijft alleen in dit tabblad bewaard."
      footer={<><Button variant="ghost" onClick={() => setOpen(false)}>Annuleren</Button><Button variant="primary" disabled={!code} onClick={save}>Doorgaan</Button></>}>
      <input type="password" autoFocus value={code} onChange={(e) => setCode(e.target.value)} onKeyDown={(e) => e.key === "Enter" && code && save()} aria-label="Teamleidercode"
        className="h-10 w-full rounded-[10px] border-0 bg-surface px-3 text-[15px] ring-1 ring-line focus:outline-none focus:ring-2 focus:ring-[#7b5cf0]" />
    </Dialog>
  );
}
