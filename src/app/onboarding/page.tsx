import { redirect } from "next/navigation"
import { ChannelForm } from "@/components/channel-form"
import type { RepChannel } from "@/lib/channels"
import { eq, sb } from "@/lib/db"
import { emailSending, requireRep } from "@/lib/session"

export default async function Onboarding() {
  const rep = await requireRep({ onboarded: false })
  if (rep.onboarded_at) redirect("/")
  const [channels, gmail, sending] = await Promise.all([
    sb<RepChannel[]>(`/rep_channels?rep_id=${eq(rep.id)}`),
    sb<{ email: string; status: string; error: string }[]>(`/gmail_connections?rep_id=${eq(rep.id)}&select=email,status,error`),
    emailSending(),
  ])
  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <p className="text-sm text-muted">Welcome{rep.name ? `, ${rep.name.split(" ")[0]}` : ""}</p>
        <h1 className="text-2xl font-semibold tracking-tight">Where will you send from?</h1>
        <p className="mt-1 text-sm text-muted">
          Pick every medium you&apos;re on and add the account you&apos;ll use. Leads for each one are assigned to you every
          day, and each message shows which of your accounts to send it from. You can change this later in Settings.
        </p>
      </div>
      <ChannelForm channels={channels} gmail={gmail} next="/" submitLabel="Start getting leads" sending={sending} />
    </div>
  )
}
