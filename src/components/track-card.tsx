"use client"

import { useState, useTransition } from "react"
import { Check, Copy, ExternalLink, Heart, MessageSquareReply, SkipForward, UserCheck, UserPlus, X as XIcon } from "lucide-react"
import { finishTask, trackStep } from "@/app/actions"
import { FLOW, postsUrl, type Step, type Track } from "@/lib/stages"
import { Score } from "./badges"

const fmt = (day: string) =>
  new Date(`${day}T12:00:00Z`).toLocaleDateString(undefined, { weekday: "short", day: "numeric", month: "short" })

export function TrackCard({ track: k, step, fromHandle }: { track: Track; step: Step; fromHandle: string }) {
  const l = k.lead
  const task = step.task
  const [body, setBody] = useState(task?.body ?? "")
  const [copied, setCopied] = useState(false)
  const [replying, setReplying] = useState(false)
  const [reply, setReply] = useState("")
  const [label, setLabel] = useState("")
  const [error, setError] = useState("")
  const [done, setDone] = useState("")
  const [pending, start] = useTransition()

  // the profile on THIS medium (the lead may have been found on another platform)
  const profile = k.tasks.find((t) => t.target_url)?.target_url || l.profile_url
  const run = (fn: () => Promise<{ error?: string } | { ok: boolean }>, doneText: string) => start(async () => {
    setError("")
    const r = await fn()
    if ("error" in r && r.error) setError(r.error)
    else setDone(doneText)
  })
  const step_ = (s: Parameters<typeof trackStep>[0]["step"], doneText: string) => run(() => trackStep({ id: k.id, step: s }), doneText)
  const finish = (status: "sent" | "skipped" | "replied", doneText: string) => task && run(() => finishTask({
    id: task.id, status, body: body !== task.body ? body : undefined, reply, label,
  }), doneText)
  const drop = () => { if (confirm(`Drop ${l.name || l.handle}? They won't come back to you.`)) step_("drop", "dropped") }
  const copy = async () => {
    await navigator.clipboard.writeText(body)
    setCopied(true)
    setTimeout(() => setCopied(false), 1500)
  }

  if (done) return <div className="card p-4 text-sm text-muted">{l.name || l.handle}: {done} ✓</div>

  const isMessage = step.stage === "first" || step.stage === "followup"
  const stale = step.stage === "waiting" && (step.since ?? 0) >= FLOW.GIVE_UP_DAYS
  const pill = step.stage === "engage" ? "bg-violet-500/15 text-violet-700 dark:text-violet-300"
    : step.stage === "connect" || step.stage === "waiting" ? "bg-sky-500/15 text-sky-700 dark:text-sky-300"
    : step.stage === "first" ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
    : "bg-amber-500/15 text-amber-700 dark:text-amber-300"

  return (
    <article className="card space-y-3 p-4">
      <div className="flex items-start gap-3">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="font-semibold">{l.name || l.handle}</h3>
            <span className={`rounded-full px-2 py-0.5 text-xs ${pill}`}>{step.label}</span>
          </div>
          <p className="truncate text-sm text-muted">
            {[l.handle && l.handle !== l.name ? `@${l.handle.replace(/^@/, "")}` : "", l.title, l.company, l.location].filter(Boolean).join(" · ")}
          </p>
        </div>
        <div className="shrink-0 text-right text-xs text-muted"><Score value={l.score} /><div>score</div></div>
      </div>

      {(l.angle || l.facts?.length > 0) && (
        <ul className="list-disc space-y-0.5 pl-5 text-xs text-muted">
          {l.angle && <li>{l.angle}</li>}
          {l.facts?.slice(0, 3).map((f, i) => <li key={i}>{f}</li>)}
        </ul>
      )}

      {step.stage === "engage" && (
        <p className="text-sm">Like their latest post and leave a real comment, something only someone who read it would say.
          {k.engaged > 0 && <span className="text-muted"> You&apos;ve engaged {k.engaged} {k.engaged === 1 ? "day" : "days"} so far.</span>}</p>
      )}
      {step.stage === "connect" && k.channel === "linkedin" && (
        <p className="text-sm">You&apos;ve warmed them up. Send a connection request{task ? " with this note (LinkedIn allows 300 characters)" : ""}.</p>
      )}
      {step.stage === "connect" && k.channel === "x" && (
        <p className="text-sm">Open their profile. If their DMs are open, message them now. If not, follow them and wait for a follow-back.</p>
      )}
      {step.stage === "waiting" && (
        <p className="text-sm">
          {k.channel === "linkedin" ? "Request sent" : "Followed"} {step.since === 0 ? "today" : `${step.since} day${step.since === 1 ? "" : "s"} ago`}.
          {k.channel === "linkedin" && ` Your first message shows ${FLOW.LINKEDIN_DM_AFTER_ACCEPT_DAYS} days after they accept.`}
          {stale && <span className="text-rose-600"> No answer in {FLOW.GIVE_UP_DAYS}+ days: probably safe to drop.</span>}
        </p>
      )}

      {task && (step.stage === "connect" || isMessage) && (
        <div className="space-y-1">
          <textarea value={body} onChange={(e) => setBody(e.target.value)} rows={Math.min(10, body.split("\n").length + 2)}
            className="input h-auto w-full py-2 leading-relaxed" aria-label="Message" />
          {step.stage === "connect" && <p className={`text-right text-xs ${body.length > 300 ? "text-rose-600" : "text-muted"}`}>{body.length} / 300</p>}
        </div>
      )}

      <div className="flex flex-wrap items-center gap-2">
        {profile && (
          <a href={step.stage === "engage" ? postsUrl(profile) : profile} target="_blank" rel="noreferrer" className="btn">
            <ExternalLink className="size-4" /> {step.stage === "engage" ? "Open their posts" : "Open profile"}
          </a>
        )}
        {task && (step.stage === "connect" || isMessage) && (
          <button type="button" onClick={copy} className="btn"><Copy className="size-4" /> {copied ? "Copied" : step.stage === "connect" ? "Copy note" : "Copy message"}</button>
        )}

        {step.stage === "engage" && (
          <button type="button" onClick={() => step_("engaged", `engaged, day ${k.engaged + 1} of ${FLOW.ENGAGE_DAYS}`)} disabled={pending} className="btn-primary">
            <Heart className="size-4" /> I engaged today</button>
        )}
        {step.stage === "connect" && k.channel === "linkedin" && (
          <button type="button" onClick={() => step_("connect_sent", "request sent")} disabled={pending} className="btn-primary">
            <UserPlus className="size-4" /> Request sent</button>
        )}
        {step.stage === "connect" && k.channel === "x" && (<>
          <button type="button" onClick={() => step_("connect_sent", "followed")} disabled={pending} className="btn-primary">
            <UserPlus className="size-4" /> I followed them</button>
          <button type="button" onClick={() => step_("dms_open", "DMs open: first message is up next")} disabled={pending} className="btn">
            Their DMs are open</button>
        </>)}
        {step.stage === "waiting" && (<>
          <button type="button" onClick={() => step_("accepted", k.channel === "linkedin" ? "accepted" : "followed back")} disabled={pending} className="btn-primary">
            <UserCheck className="size-4" /> {k.channel === "linkedin" ? "They accepted" : "They followed back"}</button>
          {k.channel === "x" && (
            <button type="button" onClick={() => step_("dms_open", "DMs open: first message is up next")} disabled={pending} className="btn">Their DMs are open</button>
          )}
        </>)}
        {isMessage && task && (<>
          <button type="button" onClick={() => finish("sent", "marked sent")} disabled={pending} className="btn-primary"><Check className="size-4" /> I sent it</button>
          <button type="button" onClick={() => setReplying((v) => !v)} className="btn"><MessageSquareReply className="size-4" /> They replied</button>
          <button type="button" onClick={() => finish("skipped", "message skipped")} disabled={pending} className="btn" title="Skip this message, keep the lead">
            <SkipForward className="size-4" /> Skip message</button>
        </>)}

        <button type="button" onClick={drop} disabled={pending} className="btn text-muted" title="Stop working this lead">
          <XIcon className="size-4" /> Drop</button>
        {fromHandle && <span className="ml-auto text-xs text-muted">from {fromHandle}</span>}
      </div>

      {replying && task && (
        <div className="space-y-2 rounded-lg bg-soft p-3">
          <textarea value={reply} onChange={(e) => setReply(e.target.value)} rows={3} placeholder="Paste their reply…" className="input h-auto w-full py-2" />
          <div className="flex flex-wrap items-center gap-2">
            <select value={label} onChange={(e) => setLabel(e.target.value)} className="input">
              <option value="">Let the engine judge it</option>
              <option value="interested">Interested</option>
              <option value="question">Has a question</option>
              <option value="not_interested">Not interested</option>
            </select>
            <button type="button" onClick={() => finish("replied", "reply logged")} disabled={pending || !reply.trim()} className="btn-primary">Save reply</button>
          </div>
        </div>
      )}
      {error && <p className="text-sm text-rose-600">{error}</p>}
    </article>
  )
}

/** A lead whose next step isn't due yet: one line, no buttons. */
export function UpcomingRow({ track: k, step }: { track: Track; step: Step }) {
  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 px-4 py-3 text-sm">
      <span className="min-w-0 flex-1 truncate font-medium">{k.lead.name || k.lead.handle}
        {k.lead.company && <span className="font-normal text-muted"> · {k.lead.company}</span>}</span>
      <span className="text-muted">{step.label}</span>
      <span className="w-28 text-right text-xs text-muted">{step.dueOn ? fmt(step.dueOn) : ""}</span>
    </div>
  )
}
