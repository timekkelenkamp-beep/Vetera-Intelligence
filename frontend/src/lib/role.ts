import * as React from "react";

export type Role = "adviseur" | "teamleider";
const KEY = "vi-role";

function read(): Role {
  try {
    const v = localStorage.getItem(KEY);
    return v === "teamleider" ? "teamleider" : "adviseur";
  } catch {
    return "adviseur";
  }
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
