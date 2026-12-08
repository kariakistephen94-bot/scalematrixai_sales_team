import { ChannelForm } from "@/components/channel-form"
import { GmailList } from "@/components/gmail-list"
import type { RepChannel } from "@/lib/channels"
import { eq, sb } from "@/lib/db"
import { emailSending, requireRep } from "@/lib/session"

export default async function Settings({ searchParams }: { searchParams: Promise<{ gmail?: string; gmail_error?: string }> }) {
  const rep = await requireRep()
  const sp = await searchParams
  const [channels, gmail, sending] = await Promise.all([
    sb<RepChannel[]>(`/rep_channels?rep_id=${eq(rep.id)}`),
    sb<{ email: string; status: string; error: string }[]>(
      `/gmail_connections?rep_id=${eq(rep.id)}&select=email,status,error&order=updated_at.desc`),
    emailSending(),
  ])
  return (
    <div className="max-w-3xl space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">My accounts</h1>
        <p className="text-sm text-muted">The mediums you send from. Turning one off hands its open leads back to the team on the next sync.</p>
      </div>
      {sp.gmail && <p className="rounded-md bg-emerald-500/10 px-3 py-2 text-sm text-emerald-700 dark:text-emerald-300">{sp.gmail} connected. The engine starts sending from it on its next sync.</p>}
      {sp.gmail_error && <p className="rounded-md bg-rose-500/10 px-3 py-2 text-sm text-rose-700 dark:text-rose-300">{sp.gmail_error}</p>}
      <ChannelForm channels={channels} gmail={gmail} next="/settings" submitLabel="Save" sending={sending} />
      {gmail.some((g) => g.status !== "removed") && <GmailList rows={gmail.filter((g) => g.status !== "removed")} sending={sending} />}
    </div>
  )
}
