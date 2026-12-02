// Dunne fetch-laag. De browser praat alleen met de lokale backend; API-sleutels blijven server-side.
export class ApiError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

async function handle<T>(res: Response): Promise<T> {
  if (res.status === 401 && !res.url.includes("/api/auth/")) window.dispatchEvent(new Event("vi:unauthorized"));
  if (res.status === 403 && res.headers.get("content-type")?.includes("json")) {
    const body = await res.clone().json().catch(() => ({}));
    if (typeof body.detail === "string" && body.detail.startsWith("Teamleidercode")) {
      try { sessionStorage.removeItem("vi-ai-code"); } catch { /* geen opslag */ }
      window.dispatchEvent(new Event("vi:ai-code-needed"));
    }
  }
  if (!res.ok) {
    let msg = `Er ging iets mis (${res.status})`;
    try {
      const body = await res.json();
      if (typeof body.detail === "string") msg = body.detail;
      else if (Array.isArray(body.detail)) msg = body.detail.map((d: any) => d.msg).join(", ");
    } catch {
      /* geen JSON */
    }
    throw new ApiError(res.status, msg);
  }
  const ct = res.headers.get("content-type") || "";
  return (ct.includes("application/json") ? res.json() : (res.text() as any)) as Promise<T>;
}

function qs(params?: Record<string, any>) {
  if (!params) return "";
  const p = new URLSearchParams();
  Object.entries(params).forEach(([k, v]) => {
    if (v !== undefined && v !== null && v !== "") p.set(k, String(v));
  });
  const s = p.toString();
  return s ? `?${s}` : "";
}

import { AI_ROLE_MESSAGE, currentRole } from "./role";

/** Adviseurs kunnen geen AI starten (ook geen preview): zo worden er vanuit die rol nooit tokens verbruikt.
 *  De lokale verkoopkaart (use_ai: false) blijft werken; die gebruikt geen AI. */
function aiBlocked(path: string, body: any): boolean {
  const isAi = (path.startsWith("/ai/") && path !== "/ai/status") || path === "/startpack/analyze";
  if (!isAi || currentRole() === "teamleider") return false;
  return !(path === "/ai/sales-card" && body && body.use_ai === false);
}

function aiHeaders(path: string): Record<string, string> {
  const isAi = path.startsWith("/ai/") || path === "/startpack/analyze";
  let code = "";
  try { code = isAi ? sessionStorage.getItem("vi-ai-code") || "" : ""; } catch { /* geen opslag */ }
  return code ? { "X-AI-Code": code } : {};
}

export const api = {
  get: <T = any>(path: string, params?: Record<string, any>) => fetch(`/api${path}${qs(params)}`).then((r) => handle<T>(r)),
  post: <T = any>(path: string, body?: any): Promise<T> =>
    aiBlocked(path, body) ? Promise.reject(new Error(AI_ROLE_MESSAGE)) : fetch(`/api${path}`, { method: "POST", headers: { "Content-Type": "application/json", ...aiHeaders(path) }, body: JSON.stringify(body ?? {}) }).then((r) => handle<T>(r)),
  patch: <T = any>(path: string, body: any) =>
    fetch(`/api${path}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }).then((r) => handle<T>(r)),
  put: <T = any>(path: string, body: any) =>
    fetch(`/api${path}`, { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }).then((r) => handle<T>(r)),
  del: <T = any>(path: string) => fetch(`/api${path}`, { method: "DELETE" }).then((r) => handle<T>(r)),
  upload: <T = any>(path: string, form: FormData) => fetch(`/api${path}`, { method: "POST", body: form }).then((r) => handle<T>(r)),
  url: (path: string, params?: Record<string, any>) => `/api${path}${qs(params)}`,
};

import { useQuery } from "@tanstack/react-query";
/** true als de app online draait (met wachtwoord) in plaats van lokaal op deze computer. */
export function useCloud() {
  const q = useQuery({ queryKey: ["auth"], queryFn: () => api.get("/auth/status"), staleTime: 60_000 });
  return !!q.data?.cloud;
}
