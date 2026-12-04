import * as React from "react";

export type Theme = "licht" | "donker";
const KEY = "vi-theme";

function read(): Theme {
  try {
    const v = localStorage.getItem(KEY);
    if (v === "donker" || v === "licht") return v;
  } catch { /* geen opslag beschikbaar */ }
  return window.matchMedia?.("(prefers-color-scheme: dark)").matches ? "donker" : "licht";
}

export function applyTheme(t: Theme = read()) {
  document.documentElement.classList.toggle("dark", t === "donker");
}

/** Licht of donker (per browser onthouden; standaard volgt het de systeeminstelling). */
export function useTheme(): [Theme, () => void] {
  const [theme, setTheme] = React.useState<Theme>(read);
  const toggle = () => {
    const t: Theme = theme === "donker" ? "licht" : "donker";
    try { localStorage.setItem(KEY, t); } catch { /* geen opslag beschikbaar */ }
    applyTheme(t);
    setTheme(t);
  };
  return [theme, toggle];
}

/** Grotere tekst (per browser onthouden). Werkt met `zoom` op <html>, omdat de app vaste pixelmaten gebruikt. */
const TEXT_KEY = "vi-tekst";
function readBig(): boolean {
  try { return localStorage.getItem(TEXT_KEY) === "groot"; } catch { return false; }
}
export function applyTextSize(big: boolean = readBig()) {
  document.documentElement.classList.toggle("tekst-groot", big);
}
export function useTextSize(): [boolean, () => void] {
  const [big, setBig] = React.useState<boolean>(readBig);
  const toggle = () => {
    const v = !big;
    try { localStorage.setItem(TEXT_KEY, v ? "groot" : "normaal"); } catch { /* geen opslag beschikbaar */ }
    applyTextSize(v);
    setBig(v);
  };
  return [big, toggle];
}
