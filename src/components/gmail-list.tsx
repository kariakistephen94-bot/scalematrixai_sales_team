"use client"

import { useTransition } from "react"
import { disconnectGmail } from "@/app/actions"
import { gmailLabel } from "@/lib/channels"

export function GmailList({ rows, sending }: { rows: { email: string; status: string; error: string }[]; sending: boolean | null }) {
  const [pending, start] = useTransition()
  return (
    <div className="card divide-y divide-line">
      <h2 className="px-4 py-3 text-sm font-semibold">Connected Gmail</h2>
      {rows.map((g) => (
        <div key={g.email} className="flex flex-wrap items-center gap-3 px-4 py-3 text-sm">
          <span className="min-w-0 flex-1 truncate">{g.email}</span>
          <span className={g.status === "error" ? "text-rose-600" : "text-muted"}>
            {g.status === "error" ? `Error: ${g.error || "reconnect"}` : gmailLabel(g.status, sending)}
          </span>
          {g.status === "error" && <a className="btn h-8" href="/api/gmail/connect?next=/settings">Reconnect</a>}
          <button className="btn h-8" disabled={pending} onClick={() => start(() => disconnectGmail(g.email))}>Disconnect</button>
        </div>
      ))}
    </div>
  )
}
