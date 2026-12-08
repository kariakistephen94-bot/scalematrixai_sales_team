import { InviteForm, RepRow } from "@/components/admin-forms"
import type { Rep, RepChannel } from "@/lib/channels"
import { rpc, sb } from "@/lib/db"
import { engineState, engineToday, requireAdmin } from "@/lib/session"

export default async function Admin() {
  await requireAdmin()
  const today = await engineToday()
  const [reps, channels, stats, gmail, sync, totals] = await Promise.all([
    sb<(Rep & { last_seen_at: string | null })[]>("/reps?order=role.asc,created_at.asc"),
    sb<RepChannel[]>("/rep_channels?enabled=is.true"),
    rpc<{ rep_id: number; channel: string; done: number; open: number }[]>("team_stats", { p_today: today }),
    sb<{ rep_id: number; email: string; status: string }[]>("/gmail_connections?status=neq.removed&select=rep_id,email,status"),
    engineState("last_sync"),
    rpc<{ status: string; n: number }[]>("team_totals"),
  ])
  const n = (s: string) => totals.find((t) => t.status === s)?.n ?? 0
  const same = (a: number | string, b: number | string) => String(a) === String(b)

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Team</h1>
          <p className="text-sm text-muted">
            {sync ? `Engine last synced ${new Date(sync.updated_at).toLocaleString()}` : "The engine hasn't synced yet. Set TEAM_SUPABASE_URL and TEAM_SUPABASE_SECRET_KEY on the engine and start it."}
          </p>
        </div>
        <div className="flex gap-6 text-sm">
          {[["Waiting", n("todo")], ["Sent", n("sent")], ["Replies", n("replied")], ["Skipped", n("skipped")]].map(([k, v]) => (
            <div key={k}><div className="text-xl font-semibold tabular-nums">{v}</div><div className="text-muted">{k}</div></div>
          ))}
        </div>
      </div>
      <InviteForm />
      <div className="space-y-3">
        {reps.map((r) => (
          <RepRow key={r.id} rep={r}
            channels={channels.filter((c) => same(c.rep_id, r.id))}
            stats={stats.filter((s) => same(s.rep_id, r.id))}
            gmail={gmail.filter((g) => same(g.rep_id, r.id))} />
        ))}
      </div>
    </div>
  )
}
