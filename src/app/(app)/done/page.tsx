import { Badge } from "@/components/badges"
import { LateReply } from "@/components/late-reply"
import { MediumIcon } from "@/components/medium-icon"
import { mediumLabel, type Task } from "@/lib/channels"
import { eq, sb } from "@/lib/db"
import { requireRep } from "@/lib/session"

export default async function Done() {
  const rep = await requireRep()
  const tasks = await sb<Task[]>(
    `/task_feed?rep_id=${eq(rep.id)}&status=neq.todo&order=done_at.desc.nullslast&limit=150`)
  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Done</h1>
        <p className="text-sm text-muted">Your last 150 leads. Got a reply later? Log it here so the engine stops following up.</p>
      </div>
      {!tasks.length ? <div className="card p-8 text-center text-sm text-muted">Nothing yet.</div> : (
        <div className="card divide-y divide-line">
          {tasks.map((t) => (
            <div key={t.id} className="flex flex-wrap items-center gap-3 px-4 py-3 text-sm">
              <MediumIcon medium={t.channel} className="size-4 text-muted" />
              <div className="min-w-0 flex-1">
                <a href={t.profile_url || "#"} target="_blank" rel="noreferrer" className="font-medium hover:text-accent">{t.name || t.handle}</a>
                <span className="text-muted"> · {mediumLabel(t.channel)}{t.company ? ` · ${t.company}` : ""}</span>
                {t.reply_text && <p className="mt-1 line-clamp-2 text-xs text-muted">“{t.reply_text}”</p>}
              </div>
              <Badge value={t.status === "replied" ? t.lead_status || "replied" : t.status} />
              <span className="w-28 text-right text-xs text-muted">{t.done_at ? new Date(t.done_at).toLocaleDateString() : ""}</span>
              {t.status === "sent" && <LateReply id={t.id} />}
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
