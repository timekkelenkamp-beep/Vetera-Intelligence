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
