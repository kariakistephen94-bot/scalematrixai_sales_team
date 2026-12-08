"use client"

import { useActionState } from "react"
import { useFormStatus } from "react-dom"
import { inviteRep, updateRep, type FormState } from "@/app/actions"
import { mediumLabel, type Rep, type RepChannel } from "@/lib/channels"
import { shortHandle } from "@/lib/stages"
import { MediumIcon } from "./medium-icon"

function Submit({ children }: { children: React.ReactNode }) {
  const { pending } = useFormStatus()
  return <button className="btn-primary" disabled={pending}>{pending ? "Saving…" : children}</button>
}

function Msg({ s }: { s: FormState }) {
  if (s?.error) return <span className="text-sm text-rose-600">{s.error}</span>
  if (s?.ok) return <span className="text-sm text-emerald-600">{s.ok}</span>
  return null
}

export function InviteForm() {
  const [state, action] = useActionState<FormState, FormData>(inviteRep, null)
  return (
    <form action={action} className="card flex flex-wrap items-center gap-2 p-4">
      <input name="emails" placeholder="Invite by Google email (comma-separate several)" className="input min-w-72 flex-1" />
      <select name="role" className="input"><option value="rep">Rep</option><option value="admin">Admin</option></select>
      <Submit>Invite</Submit>
      <Msg s={state} />
    </form>
  )
}

export function RepRow({ rep, channels, stats, gmail }: {
  rep: Rep & { last_seen_at: string | null }; channels: RepChannel[]
  stats: { channel: string; done: number; open: number }[]; gmail: { email: string; status: string }[]
}) {
  const [state, action] = useActionState<FormState, FormData>(updateRep, null)
  const status = !rep.active ? "Off" : !rep.last_seen_at ? "Invited" : !rep.onboarded_at ? "Onboarding" : "Active"
  return (
    <form action={action} className="card space-y-3 p-4">
      <input type="hidden" name="rep_id" value={rep.id} />
      <div className="flex flex-wrap items-center gap-3">
        {rep.image ? <img src={rep.image} alt="" className="size-8 rounded-full" referrerPolicy="no-referrer" /> : <div className="size-8 rounded-full bg-soft" />}
        <div className="min-w-40 flex-1">
          <div className="truncate font-medium">{rep.name || rep.email}</div>
          <div className="truncate text-xs text-muted">{rep.email} · {status}</div>
        </div>
        <select name="role" defaultValue={rep.role} className="input h-8"><option value="rep">Rep</option><option value="admin">Admin</option></select>
        <label className="flex items-center gap-1.5 text-sm"><input type="checkbox" name="active" defaultChecked={rep.active} /> Active</label>
      </div>
      {channels.length > 0 && (
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {channels.map((c) => {
            const s = stats.find((x) => x.channel === c.channel)
            return (
              <div key={c.channel} className="flex min-w-0 items-center gap-2 rounded-lg bg-soft px-3 py-2 text-sm">
                <MediumIcon medium={c.channel} className="size-4 shrink-0" />
                <div className="min-w-0 flex-1">
                  <div className="truncate">{mediumLabel(c.channel)} <span className="text-muted">{c.channel === "gmail" ? "" : shortHandle(c.handle)}</span></div>
                  <div className="truncate text-xs text-muted">
                    {c.channel === "gmail"
                      ? gmail.map((g) => `${g.email} (${g.status})`).join(", ") || "not connected"
                      : `${s?.done ?? 0} done today · ${s?.open ?? 0} waiting`}
                  </div>
                </div>
                <label className="flex shrink-0 flex-col items-end text-[11px] leading-tight text-muted">
                  <input name={`quota_${c.channel}`} type="number" min={0} defaultValue={c.daily_quota} className="input h-8 w-16 px-2" aria-label={`${mediumLabel(c.channel)} daily quota`} />
                  {c.channel === "gmail" ? "emails/day" : "leads/day"}
                </label>
              </div>
            )
          })}
        </div>
      )}
      <div className="flex items-center gap-3"><Submit>Save</Submit><Msg s={state} /></div>
    </form>
  )
}
