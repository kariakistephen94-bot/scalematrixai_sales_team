"use server"

import { revalidatePath } from "next/cache"
import { redirect } from "next/navigation"
import { signOut } from "@/auth"
import { MEDIUMS, defaultQuota } from "@/lib/channels"
import { eq, rpc, sb } from "@/lib/db"
import { engineToday, requireAdmin, requireRep } from "@/lib/session"

export type FormState = { error?: string; ok?: string } | null

/** Onboarding + My accounts: which mediums this rep works, and the account on each one. */
export async function saveChannels(_: FormState, f: FormData): Promise<FormState> {
  const rep = await requireRep({ onboarded: false })
  const picked = MEDIUMS.filter((m) => f.get(`on_${m.key}`) === "on")
  if (!picked.length) return { error: "Pick at least one medium you'll send from." }
  for (const m of picked) {
    if (m.key !== "gmail" && !String(f.get(`handle_${m.key}`) || "").trim())
      return { error: `Add your ${m.label} account so we know where those leads are sent from.` }
  }
  await rpc("team_save_channels", {
    p_rep_id: rep.id,
    p_channels: MEDIUMS.map((m) => ({
      channel: m.key,
      handle: String(f.get(`handle_${m.key}`) || "").trim().slice(0, 200),
      enabled: picked.some((p) => p.key === m.key),
      quota: defaultQuota(m.key),
    })),
  })
  revalidatePath("/", "layout")
  const next = String(f.get("next") || "/")
  if (picked.some((p) => p.key === "gmail")) {
    const live = await sb<unknown[]>(`/gmail_connections?rep_id=${eq(rep.id)}&status=in.(new,active)&select=email`)
    if (!live.length) redirect(`/api/gmail/connect?next=${encodeURIComponent(next)}`)
  }
  if (next !== "/settings") redirect(next)
  return { ok: "Saved" }
}

export async function disconnectGmail(email: string) {
  const rep = await requireRep()
  await sb(`/gmail_connections?rep_id=${eq(rep.id)}&email=${eq(email)}`, {
    method: "PATCH", body: { status: "removed", updated_at: new Date().toISOString() },
  })
  revalidatePath("/settings")
}

/** A rep finished a lead: sent, skipped, or got a reply. The engine applies it on its next sync. */
export async function finishTask(input: { id: number; status: "sent" | "skipped" | "replied"; body?: string; reply?: string; label?: string }) {
  const rep = await requireRep()
  if (!["sent", "skipped", "replied"].includes(input.status)) return { error: "Unknown action" }
  if (input.status === "replied" && !input.reply?.trim()) return { error: "Paste the reply first." }
  const result = await rpc<string>("team_finish_task", {
    p_rep_id: rep.id,
    p_is_admin: rep.role === "admin",
    p_task_id: Number(input.id),
    p_status: input.status,
    p_final_body: input.body ?? null,
    p_reply_text: input.reply?.trim().slice(0, 5000) ?? "",
    p_reply_label: ["interested", "question", "not_interested"].includes(input.label || "") ? input.label : "",
    p_today: await engineToday(),
  })
  if (result !== "ok") return { error: result }
  revalidatePath("/")
  revalidatePath("/done")
  return { ok: true }
}

/** A step on a lead that isn't a DM: engaged today, request sent / followed, accepted / followed back,
 *  their DMs are open, or drop the lead. */
export async function trackStep(input: { id: number; step: "engaged" | "connect_sent" | "accepted" | "dms_open" | "drop" }) {
  const rep = await requireRep()
  if (!["engaged", "connect_sent", "accepted", "dms_open", "drop"].includes(input.step)) return { error: "Unknown step" }
  const result = await rpc<string>("team_track_event", {
    p_rep_id: rep.id, p_is_admin: rep.role === "admin", p_track_id: Number(input.id), p_event: input.step,
    p_today: await engineToday(),
  })
  if (result !== "ok") return { error: result }
  revalidatePath("/")
  return { ok: true }
}

/** A reply that came in later, on a lead already marked sent. */
export async function logLateReply(input: { id: number; reply: string; label?: string }) {
  return finishTask({ id: input.id, status: "replied", reply: input.reply, label: input.label })
}

// ───────── admin ─────────

export async function inviteRep(_: FormState, f: FormData): Promise<FormState> {
  const admin = await requireAdmin()
  const emails = String(f.get("emails") || "").split(/[\s,;]+/).map((e) => e.trim().toLowerCase()).filter(Boolean)
  const role = f.get("role") === "admin" ? "admin" : "rep"
  const bad = emails.filter((e) => !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(e))
  if (!emails.length) return { error: "Enter at least one email address." }
  if (bad.length) return { error: `Not an email address: ${bad.join(", ")}` }
  const n = await rpc<number>("team_invite", { p_emails: emails, p_role: role, p_by: admin.email })
  revalidatePath("/admin")
  return { ok: `Invited ${n}. They can sign in with Google now.` }
}

export async function updateRep(_: FormState, f: FormData): Promise<FormState> {
  const admin = await requireAdmin()
  const repId = Number(f.get("rep_id"))
  const role = f.get("role") === "admin" ? "admin" : "rep"
  const active = f.get("active") === "on"
  if (repId === Number(admin.id) && (!active || role !== "admin")) return { error: "You can't remove your own admin access." }
  const quotas: Record<string, number> = {}
  for (const m of MEDIUMS) {
    const v = f.get(`quota_${m.key}`)
    if (v !== null) quotas[m.key] = Math.max(0, Math.min(5000, Math.round(Number(v) || 0)))
  }
  await rpc("team_update_rep", { p_rep_id: repId, p_role: role, p_active: active, p_quotas: quotas })
  revalidatePath("/admin")
  return { ok: "Saved" }
}

export async function logout() {
  await signOut({ redirectTo: "/login" })
}
