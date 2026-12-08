import "server-only"

/** Supabase over its REST API, with the secret key. Server-side only: the key never reaches the browser. */
const BASE = (process.env.SUPABASE_URL || "").replace(/\/$/, "")
const KEY = process.env.SUPABASE_SECRET_KEY || ""

type Opts = { method?: "GET" | "POST" | "PATCH" | "DELETE"; body?: unknown; prefer?: string }

export async function sb<T = unknown>(path: string, { method = "GET", body, prefer }: Opts = {}): Promise<T> {
  if (!BASE || !KEY) throw new Error("Set SUPABASE_URL and SUPABASE_SECRET_KEY")
  const r = await fetch(`${BASE}/rest/v1${path}`, {
    method,
    headers: {
      apikey: KEY,
      "Content-Type": "application/json",
      ...(prefer ? { Prefer: prefer } : {}),
    },
    body: body === undefined ? undefined : JSON.stringify(body),
    cache: "no-store",
  })
  if (!r.ok) {
    let msg = r.statusText
    try { const j = await r.json(); msg = j.message || j.error || msg } catch {}
    throw new Error(`Supabase ${r.status}: ${msg}`)
  }
  const text = await r.text()
  return (text ? JSON.parse(text) : null) as T
}

/** Call a function defined in the supabase/ SQL files. */
export const rpc = <T = unknown>(fn: string, args: Record<string, unknown> = {}) =>
  sb<T>(`/rpc/${fn}`, { method: "POST", body: args })

/** Filter value for a query string, e.g. `?email=${eq(email)}`. */
export const eq = (v: string | number | boolean) => `eq.${encodeURIComponent(String(v))}`
