"use client"

import { useActionState, useState } from "react"
import { useFormStatus } from "react-dom"
import clsx from "clsx"
import { Check } from "lucide-react"
import { saveChannels, type FormState } from "@/app/actions"
import { MEDIUMS, gmailLabel, type RepChannel } from "@/lib/channels"
import { MediumIcon } from "./medium-icon"

type Gmail = { email: string; status: string; error: string }

function Save({ label }: { label: string }) {
  const { pending } = useFormStatus()
  return <button className="btn-primary h-10 px-5" disabled={pending}>{pending ? "Saving…" : label}</button>
}

export function ChannelForm({ channels, gmail, next, submitLabel, sending }: {
  channels: RepChannel[]; gmail: Gmail[]; next: string; submitLabel: string; sending: boolean | null
}) {
  const [state, action] = useActionState<FormState, FormData>(saveChannels, null)
  const [on, setOn] = useState<Record<string, boolean>>(
    Object.fromEntries(channels.filter((c) => c.enabled).map((c) => [c.channel, true])))
  const handle = (k: string) => channels.find((c) => c.channel === k)?.handle ?? ""
  const liveGmail = gmail.filter((g) => g.status !== "removed")

  return (
    <form action={action} className="space-y-4">
      <input type="hidden" name="next" value={next} />
      <div className="grid gap-3 sm:grid-cols-2">
        {MEDIUMS.map((m) => {
          const picked = !!on[m.key]
          return (
            <div key={m.key} className={clsx("card p-4 transition", picked && "border-accent ring-1 ring-accent/40")}>
              <label className="flex cursor-pointer items-start gap-3">
                <input type="checkbox" name={`on_${m.key}`} checked={picked} className="sr-only"
                  onChange={(e) => setOn((s) => ({ ...s, [m.key]: e.target.checked }))} />
                <MediumIcon medium={m.key} className="mt-0.5 size-5 shrink-0" />
                <span className="flex-1">
                  <span className="block font-medium">{m.label}</span>
                  <span className="block text-xs text-muted">{m.hint}</span>
                </span>
                <span className={clsx("flex size-5 items-center justify-center rounded border",
                  picked ? "border-accent bg-accent text-accent-fg" : "border-line")}>
                  {picked && <Check className="size-3.5" />}
                </span>
              </label>
              {picked && m.key !== "gmail" && (
                <input name={`handle_${m.key}`} defaultValue={handle(m.key)} placeholder={m.handle} required
                  className="input mt-3 w-full" aria-label={`Your ${m.label} account`} />
              )}
              {picked && m.key === "gmail" && (
                <div className="mt-3 space-y-1 text-sm">
                  {liveGmail.length ? liveGmail.map((g) => (
                    <div key={g.email} className="flex items-center justify-between gap-2">
                      <span className="truncate">{g.email}</span>
                      <span className={clsx("text-xs", g.status === "error" ? "text-rose-600" : "text-muted")}>
                        {gmailLabel(g.status, sending)}
                      </span>
                    </div>
                  )) : <p className="text-xs text-muted">After you save, you&apos;ll sign in with Google to connect your inbox.</p>}
                  {liveGmail.length > 0 && (
                    <a href={`/api/gmail/connect?next=${encodeURIComponent(next)}`} className="text-xs text-accent hover:underline">
                      Connect another Gmail
                    </a>
                  )}
                </div>
              )}
              {!picked && m.key !== "gmail" && handle(m.key) && <input type="hidden" name={`handle_${m.key}`} value={handle(m.key)} />}
            </div>
          )
        })}
      </div>
      <div className="flex items-center gap-3">
        <Save label={submitLabel} />
        {state?.error && <p className="text-sm text-rose-600">{state.error}</p>}
        {state?.ok && <p className="text-sm text-emerald-600">{state.ok}</p>}
      </div>
    </form>
  )
}
