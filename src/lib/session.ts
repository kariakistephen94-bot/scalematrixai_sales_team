import "server-only"
import { redirect } from "next/navigation"
import { auth } from "@/auth"
import { eq, sb } from "./db"
import type { Rep } from "./channels"

/** The signed-in rep, fresh from Supabase (role and onboarding can change at any time). */
export async function currentRep(): Promise<Rep | null> {
  const session = await auth()
  const email = session?.user?.email?.toLowerCase()
  if (!email) return null
  const [rep] = await sb<Rep[]>(`/reps?email=${eq(email)}&select=id,email,name,image,role,active,onboarded_at`)
  return rep && rep.active ? rep : null
}

export async function requireRep({ onboarded = true } = {}): Promise<Rep> {
  const rep = await currentRep()
  if (!rep) redirect("/login")
  if (onboarded && !rep.onboarded_at) redirect("/onboarding")
  return rep
}

export async function requireAdmin(): Promise<Rep> {
  const rep = await requireRep()
  if (rep.role !== "admin") redirect("/")
  return rep
}

/** The engine's notes: "engine_today" (its date, in its time zone) and "last_sync". */
export async function engineState<T = unknown>(key: string): Promise<{ value: T; updated_at: string } | null> {
  const [row] = await sb<{ value: T; updated_at: string }[]>(`/engine_state?key=${eq(key)}&select=value,updated_at`)
  return row ?? null
}

/** Whether the engine actually sends email (false in safe mode). null = the engine hasn't said yet. */
export async function emailSending(): Promise<boolean | null> {
  return (await engineState<{ enabled: boolean }>("sending"))?.value?.enabled ?? null
}

/** Today in the engine's time zone (it decides what "today's quota" means); falls back to the server date. */
export async function engineToday(): Promise<string> {
  return (await engineState<string>("engine_today"))?.value || new Date().toISOString().slice(0, 10)
}
