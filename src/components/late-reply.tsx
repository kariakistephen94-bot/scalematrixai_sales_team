"use client"

import { useState, useTransition } from "react"
import { logLateReply } from "@/app/actions"

export function LateReply({ id }: { id: number }) {
  const [open, setOpen] = useState(false)
  const [reply, setReply] = useState("")
  const [label, setLabel] = useState("")
  const [pending, start] = useTransition()
  if (!open) return <button className="btn h-8" onClick={() => setOpen(true)}>Log reply</button>
  return (
    <div className="flex w-full flex-wrap items-center gap-2">
      <input value={reply} onChange={(e) => setReply(e.target.value)} placeholder="Paste their reply…" className="input min-w-64 flex-1" />
      <select value={label} onChange={(e) => setLabel(e.target.value)} className="input">
        <option value="">Let the engine judge it</option>
        <option value="interested">Interested</option>
        <option value="question">Has a question</option>
        <option value="not_interested">Not interested</option>
      </select>
      <button className="btn-primary" disabled={pending || !reply.trim()}
        onClick={() => start(async () => { await logLateReply({ id, reply, label }); setOpen(false) })}>Save</button>
    </div>
  )
}
