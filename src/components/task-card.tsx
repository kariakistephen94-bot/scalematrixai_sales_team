"use client"

import { useState, useTransition } from "react"
import { Check, Copy, ExternalLink, MessageSquareReply, SkipForward } from "lucide-react"
import { finishTask } from "@/app/actions"
import type { Task } from "@/lib/channels"
import { Score } from "./badges"

export function TaskCard({ task: t, fromHandle }: { task: Task; fromHandle: string }) {
  const [body, setBody] = useState(t.body)
  const [copied, setCopied] = useState(false)
  const [replying, setReplying] = useState(false)
  const [reply, setReply] = useState("")
  const [label, setLabel] = useState("")
  const [error, setError] = useState("")
  const [done, setDone] = useState("")
  const [pending, start] = useTransition()
  const profile = t.target_url || t.profile_url
  const linkedinConnect = t.engine_channel === "linkedin"

  const act = (status: "sent" | "skipped" | "replied") => start(async () => {
    const r = await finishTask({ id: t.id, status, body: body !== t.body ? body : undefined, reply, label })
    if ("error" in r && r.error) setError(r.error)
    else setDone(status)
  })
  const copy = async () => {
    await navigator.clipboard.writeText(body)
    setCopied(true)
    setTimeout(() => setCopied(false), 1500)
  }

  if (done) return <div className="card p-4 text-sm text-muted">{t.name || t.handle}: {done === "skipped" ? "skipped" : done === "replied" ? "reply logged" : "marked sent"} ✓</div>

  return (
    <article className="card space-y-3 p-4">
      <div className="flex flex-wrap items-start gap-3">
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <h3 className="font-semibold">{t.name || t.handle}</h3>
            {t.step > 0 && <span className="rounded-full bg-amber-500/15 px-2 py-0.5 text-xs text-amber-700 dark:text-amber-300">follow-up {t.step}</span>}
            {linkedinConnect && <span className="rounded-full bg-sky-500/10 px-2 py-0.5 text-xs text-sky-700 dark:text-sky-300">connection request</span>}
          </div>
          <p className="truncate text-sm text-muted">{[t.handle && t.handle !== t.name ? `@${t.handle.replace(/^@/, "")}` : "", t.title, t.company, t.location].filter(Boolean).join(" · ")}</p>
        </div>
        <div className="text-right text-xs text-muted"><Score value={t.score} /><div>score</div></div>
      </div>

      {(t.angle || t.facts?.length > 0) && (
        <ul className="list-disc space-y-0.5 pl-5 text-xs text-muted">
          {t.angle && <li>{t.angle}</li>}
          {t.facts?.slice(0, 3).map((f, i) => <li key={i}>{f}</li>)}
        </ul>
      )}

      <textarea value={body} onChange={(e) => setBody(e.target.value)} rows={Math.min(10, body.split("\n").length + 2)}
        className="input h-auto w-full py-2 leading-relaxed" aria-label="Message" />

      <div className="flex flex-wrap items-center gap-2">
        {profile && <a href={profile} target="_blank" rel="noreferrer" className="btn"><ExternalLink className="size-4" /> Open profile</a>}
        <button type="button" onClick={copy} className="btn"><Copy className="size-4" /> {copied ? "Copied" : "Copy message"}</button>
        <button type="button" onClick={() => act("sent")} disabled={pending} className="btn-primary"><Check className="size-4" /> I sent it</button>
        <button type="button" onClick={() => setReplying((v) => !v)} className="btn"><MessageSquareReply className="size-4" /> They replied</button>
        <button type="button" onClick={() => act("skipped")} disabled={pending} className="btn"><SkipForward className="size-4" /> Skip</button>
        <span className="ml-auto text-xs text-muted">from {fromHandle}</span>
      </div>

      {replying && (
        <div className="space-y-2 rounded-lg bg-soft p-3">
          <textarea value={reply} onChange={(e) => setReply(e.target.value)} rows={3} placeholder="Paste their reply…" className="input h-auto w-full py-2" />
          <div className="flex flex-wrap items-center gap-2">
            <select value={label} onChange={(e) => setLabel(e.target.value)} className="input">
              <option value="">Let the engine judge it</option>
              <option value="interested">Interested</option>
              <option value="question">Has a question</option>
              <option value="not_interested">Not interested</option>
            </select>
            <button type="button" onClick={() => act("replied")} disabled={pending || !reply.trim()} className="btn-primary">Save reply</button>
          </div>
        </div>
      )}
      {error && <p className="text-sm text-rose-600">{error}</p>}
    </article>
  )
}
