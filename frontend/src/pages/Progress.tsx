import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { MessagesSquare, GraduationCap, Trophy, Lightbulb, ArrowRight, Lock } from "lucide-react";
import { api } from "@/lib/api";
import { useMyName } from "@/lib/role";
import { Card, Loading, Notice, PageHeader } from "@/components/ui/primitives";
import * as React from "react";
import { Button } from "@/components/ui/primitives";

function Tile({ icon, color, label, value, hint }: { icon: React.ReactNode; color: string; label: string; value: React.ReactNode; hint?: string }) {
  return (
    <Card className="p-5">
      <div className="flex items-center gap-2 text-[13px] font-semibold text-ink-muted"><span style={{ color }}>{icon}</span>{label}</div>
      <div className="mt-1 text-[30px] font-extrabold tabular leading-tight">{value}</div>
      {hint && <div className="text-[12.5px] text-ink-muted">{hint}</div>}
    </Card>
  );
}

/** Mijn voortgang: alleen eigen resultaten, zonder ranglijst of vergelijking met collega's. */
export default function Progress() {
  const [name, setName] = useMyName();
  const { data } = useQuery({ queryKey: ["my-progress", name], queryFn: () => api.get("/sales/me", { name }), enabled: !!name });
  return (
    <div className="mx-auto max-w-[900px]">
      <PageHeader module="voortgang" title="Mijn voortgang" subtitle="Wat werkt voor jou, en wat kun je oefenen? Alleen voor jezelf: geen ranglijst en geen vergelijking met collega's." />
      {!name ? (
        <Notice tone="info" title="Vul je voornaam in">Je voortgang wordt bijgehouden onder je zelfgekozen voornaam (in deze browser).<NameInput onSave={setName} /></Notice>
      ) : !data ? <Loading /> : (
        <div className="space-y-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <Tile icon={<MessagesSquare className="h-4 w-4" />} color="#7b5cf0" label="Gesprekken vastgelegd" value={data.conversations} hint={`laatste ${data.days} dagen`} />
            <Tile icon={<Trophy className="h-4 w-4" />} color="#00866f" label="Klant koos Vetera" value={data.rate == null ? "–" : `${data.rate}%`} hint={data.kept + data.lost ? `${data.kept} van ${data.kept + data.lost} met bekende afloop` : "nog geen afloop vastgelegd"} />
            <Tile icon={<GraduationCap className="h-4 w-4" />} color="#e8476a" label="Bezwaren oefenen" value={data.quiz.bezwaren.best == null ? "–" : `${data.quiz.bezwaren.best}%`}
              hint={data.quiz.bezwaren.rounds ? `beste score · ${data.quiz.bezwaren.rounds} ronde(s)${data.quiz.bezwaren.first != null && data.quiz.bezwaren.last != null && data.quiz.bezwaren.last > data.quiz.bezwaren.first ? ` · +${data.quiz.bezwaren.last - data.quiz.bezwaren.first}% sinds je eerste` : ""}` : "nog niet geoefend"} />
          </div>
          {data.tips.length > 0 && (
            <Card className="p-5">
              <div className="mb-2 flex items-center gap-2 text-[15px] font-extrabold"><Lightbulb className="h-5 w-5 text-[#e0a800]" /> Voor jou</div>
              <ul className="space-y-1.5">{data.tips.map((t: any) => <li key={t.text}><Link to={t.link} className="flex items-center gap-2 rounded-[10px] bg-surface px-3 py-2 text-[13.5px] hover:bg-surface-sunken">{t.text}<ArrowRight className="ml-auto h-4 w-4 text-ink-faint" /></Link></li>)}</ul>
            </Card>
          )}
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <Card className="p-5">
              <div className="mb-2 text-[15px] font-extrabold">Bezwaren die je hoorde</div>
              {!data.objections.length ? <p className="text-[13px] text-ink-muted">Nog niets vastgelegd.</p> : (
                <ul className="space-y-1.5">{data.objections.map((o: any) => (
                  <li key={o.key} className="flex items-center justify-between text-[13.5px]"><span>{o.label}</span><span className="tabular text-ink-muted">{o.used}× · {o.kept} behouden</span></li>
                ))}</ul>
              )}
            </Card>
            <Card className="p-5">
              <div className="mb-2 text-[15px] font-extrabold">Jouw bijdragen aan het team</div>
              <ul className="space-y-1.5 text-[13.5px]">
                <li className="flex justify-between"><span>Bezwaarantwoorden voorgesteld</span><span className="tabular">{data.scripts.proposed} · {data.scripts.approved} vastgezet</span></li>
                <li className="flex justify-between"><span>Gaten gevonden (met citaat)</span><span className="tabular">{data.gaps.proposed} · {data.gaps.approved} goedgekeurd</span></li>
                <li className="flex justify-between"><span>Klant herkennen (koopstijl en situatie)</span><span className="tabular">{data.quiz.stijl?.rounds ? `beste ${data.quiz.stijl.best}%` : "–"}</span></li>
                <li className="flex justify-between"><span>Quiz ‘Ken je concurrent’</span><span className="tabular">{data.quiz.quiz.rounds ? `beste ${data.quiz.quiz.best}%` : "–"}</span></li>
              </ul>
            </Card>
          </div>
          <p className="flex items-center gap-1.5 text-[12px] text-ink-muted"><Lock className="h-3.5 w-3.5" /> {data.note} Andere naam? <button className="font-semibold text-accent hover:underline" onClick={() => setName("")}>Wijzigen</button></p>
        </div>
      )}
    </div>
  );
}

function NameInput({ onSave }: { onSave: (n: string) => void }) {
  const [v, setV] = React.useState("");
  return (
    <div className="mt-2 flex gap-2">
      <input value={v} onChange={(e) => setV(e.target.value)} onKeyDown={(e) => e.key === "Enter" && v.trim() && onSave(v)} placeholder="Je voornaam" aria-label="Je voornaam" className="h-9 w-[200px] rounded-[10px] border-0 bg-white px-3 text-[13px] ring-1 ring-line" />
      <Button size="sm" variant="primary" disabled={!v.trim()} onClick={() => onSave(v)}>Opslaan</Button>
    </div>
  );
}
