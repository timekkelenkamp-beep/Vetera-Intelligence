import * as React from "react";

export type Role = "adviseur" | "teamleider";
const KEY = "vi-role";

// De teamleiderrol geldt alleen in een tabblad waarin de teamleidercode is ingevuld (sessionStorage).
const OK_KEY = "vi-team-ok";
function read(): Role {
  try {
    const v = localStorage.getItem(KEY);
    return v === "teamleider" && sessionStorage.getItem(OK_KEY) === "1" ? "teamleider" : "adviseur";
  } catch {
    return "adviseur";
  }
}

/** Teamleidercode is goedgekeurd: rol open in dit tabblad; de code gaat ook mee met AI-aanroepen. */
export function unlockTeamlead(code: string) {
  try { sessionStorage.setItem(OK_KEY, "1"); if (code) sessionStorage.setItem("vi-ai-code", code); } catch { /* geen opslag */ }
}
export function teamleadUnlocked(): boolean {
  try { return sessionStorage.getItem(OK_KEY) === "1"; } catch { return false; }
}

/** Gekozen rol (per browser onthouden). */
export function useRole(): [Role, (r: Role) => void] {
  const [role, setRoleState] = React.useState<Role>(read);
  React.useEffect(() => {
    const on = () => setRoleState(read());
    window.addEventListener("vi:role", on);
    return () => window.removeEventListener("vi:role", on);
  }, []);
  const setRole = (r: Role) => {
    try { localStorage.setItem(KEY, r); } catch { /* geen opslag beschikbaar */ }
    setRoleState(r);
    window.dispatchEvent(new Event("vi:role"));
  };
  return [role, setRole];
}

/** Huidige rol zonder hook (voor de API-laag). */
export function currentRole(): Role {
  return read();
}

/** AI (en dus tokengebruik) alleen in de teamleiderrol. */
export const AI_ROLE_MESSAGE = "AI staat uit in de adviseursrol. Vraag de teamleider om deze AI-actie uit te voeren.";

export function useAiAllowed(): boolean {
  const [role] = useRole();
  return role === "teamleider";
}

/** Zelfgekozen voornaam (alleen in deze browser), voor de opvolglijst en 'Mijn voortgang'. */
const NAME_KEY = "vi-name";
export function readName(): string {
  try { return localStorage.getItem(NAME_KEY) || ""; } catch { return ""; }
}
export function useMyName(): [string, (n: string) => void] {
  const [name, setNameState] = React.useState<string>(readName);
  React.useEffect(() => {
    const on = () => setNameState(readName());
    window.addEventListener("vi:name", on);
    return () => window.removeEventListener("vi:name", on);
  }, []);
  const setName = (n: string) => {
    try { localStorage.setItem(NAME_KEY, n.trim()); } catch { /* geen opslag */ }
    setNameState(n.trim());
    window.dispatchEvent(new Event("vi:name"));
  };
  return [name, setName];
}
