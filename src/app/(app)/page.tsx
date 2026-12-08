import Link from "next/link"
import clsx from "clsx"
import { TrackCard, UpcomingRow } from "@/components/track-card"
import { MediumIcon } from "@/components/medium-icon"
import { mediumLabel, type RepChannel } from "@/lib/channels"
import { eq, sb } from "@/lib/db"
import { emailSending, engineState, engineToday, requireRep } from "@/lib/session"
import { shortHandle, stageTabs, stepOf, tabOf, type StageKey, type Step, type Track } from "@/lib/stages"

const LEAD = "name,handle,platform,title,company,profile_url,website,location,bio,score,angle,niche,facts"
const TASK = "id,message_id,engine_channel,step,subject,body,target_url,status"

export default async function Today({ searchParams }: { searchParams: Promise<{ m?: string; s?: string }> }) {
  const rep = await requireRep()
  const today = await engineToday()
  const { m, s } = await searchParams
  const [channels, sync, gmailRows, tracks, sending] = await Promise.all([
    sb<RepChannel[]>(`/rep_channels?rep_id=${eq(rep.id)}&enabled=is.true&channel=neq.gmail&order=daily_quota.desc`),
    engineState("last_sync"),
    sb<{ status: string }[]>(`/gmail_connections?rep_id=${eq(rep.id)}&select=status`),
    sb<Track[]>(`/tracks?rep_id=${eq(rep.id)}&status=eq.active&select=*,lead:leads(${LEAD}),tasks(${TASK})&order=id&limit=3000`),
    emailSending(),
  ])
  const gmail = { active: gmailRows.filter((g) => g.status === "active").length, broken: gmailRows.filter((g) => g.status === "error").length }

  // every active lead, with its current step and the tab it shows under
  const items = tracks.flatMap((k) => {
    const step = stepOf(k, today)
    return step ? [{ k, step, tab: tabOf(step) }] : []
  })
  const dueIn = (medium: string) => items.filter((x) => x.k.channel === medium && x.tab !== "upcoming" && x.tab !== "waiting").length
  const medium = channels.some((c) => c.channel === m) ? m!
    : channels.find((c) => dueIn(c.channel))?.channel ?? channels[0]?.channel
  const current = channels.find((c) => c.channel === medium)
  const mine = items.filter((x) => x.k.channel === medium)
  const tabs = medium ? stageTabs(medium) : []
  const count = (key: StageKey) => mine.filter((x) => x.tab === key).length
  const stage: StageKey = tabs.some((t) => t.key === s) ? (s as StageKey)
    : tabs.find((t) => t.key !== "upcoming" && t.key !== "waiting" && count(t.key))?.key ?? "engage"
  const shown = mine.filter((x) => x.tab === stage)
    .sort((a, b) => (a.step.dueOn ?? "9").localeCompare(b.step.dueOn ?? "9") || (b.k.lead.score ?? 0) - (a.k.lead.score ?? 0))
  const startedToday = mine.filter((x) => x.k.started_on === today).length
  const handle = current ? shortHandle(current.handle) : ""

  return (
    <div className="space-y-5">
      <div className="space-y-1">
        <h1 className="text-2xl font-semibold sm:text-3xl">Today&apos;s <span className="font-serif font-normal italic">leads</span></h1>
        <p className="text-sm text-muted">
          {sync ? <>Engine last synced {new Date(sync.updated_at).toLocaleString()}. New leads arrive when it runs.</> : "Waiting for the engine's first sync."}
        </p>
        {gmail.broken > 0 && <Link href="/settings" className="block text-sm text-rose-600 hover:underline">Your Gmail needs reconnecting</Link>}
        {gmail.active > 0 && !gmail.broken && <p className="text-sm text-muted">{sending === false
          ? "Your Gmail is connected. Sending is paused for now; cold email starts automatically when it's switched on."
          : "Cold email is going out from your Gmail automatically."}</p>}
      </div>

      {!channels.length ? (
        <div className="card p-8 text-center text-sm text-muted">
          You only picked Gmail, which sends automatically. Add a social account in <Link href="/settings" className="text-accent">My accounts</Link> to get DM leads.
        </div>
      ) : (<>
        {/* accounts */}
        <nav aria-label="Account" className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:px-0">
          {channels.map((c) => {
            const n = dueIn(c.channel)
            const active = c.channel === medium
            return (
              <Link key={c.channel} href={`/?m=${c.channel}`} aria-current={active ? "page" : undefined}
                className={clsx("flex shrink-0 items-center gap-2 rounded-lg border px-3 py-2 text-sm",
                  active ? "border-accent bg-accent/10 font-medium" : "border-line text-muted hover:text-fg")}>
                <MediumIcon medium={c.channel} className="size-4" />
                {mediumLabel(c.channel)}
                <span className={clsx("rounded-full px-1.5 text-xs tabular-nums", n ? "bg-accent text-accent-fg" : "bg-soft text-muted")}>{n}</span>
              </Link>
            )
          })}
        </nav>

        {current && (
          <p className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-muted">
            <span>Send from <span className="text-fg">{handle}</span></span>
            <span><span className="tabular-nums text-fg">{startedToday} / {current.daily_quota}</span> new leads today</span>
            <span><span className="tabular-nums text-fg">{mine.length}</span> in progress</span>
          </p>
        )}

        {/* stages */}
        <nav role="tablist" aria-label="Stage" className="-mx-4 flex gap-1 overflow-x-auto border-b border-line px-4 sm:mx-0 sm:px-0">
          {tabs.map((t) => {
            const n = count(t.key)
            const active = t.key === stage
            return (
              <Link key={t.key} href={`/?m=${medium}&s=${t.key}`} role="tab" aria-selected={active} scroll={false}
                className={clsx("-mb-px flex shrink-0 items-center gap-1.5 border-b-2 px-3 py-2 text-sm",
                  active ? "border-accent font-medium" : "border-transparent text-muted hover:text-fg")}>
                {t.label}
                <span className={clsx("rounded-full px-1.5 text-xs tabular-nums",
                  n && t.key !== "upcoming" && t.key !== "waiting" ? "bg-accent text-accent-fg" : "bg-soft text-muted")}>{n}</span>
              </Link>
            )
          })}
        </nav>

        <section className="space-y-3">
          <StageHint stage={stage} medium={medium!} />
          {!shown.length ? (
            <div className="card p-8 text-center text-sm text-muted">{empty(stage)}</div>
          ) : stage === "upcoming" ? (
            <div className="card divide-y divide-line">{shown.map((x) => <UpcomingRow key={x.k.id} track={x.k} step={x.step} />)}</div>
          ) : (
            shown.map((x) => <TrackCard key={`${x.k.id}-${x.step.label}`} track={x.k} step={x.step as Step} fromHandle={handle} />)
          )}
        </section>
      </>)}
    </div>
  )
}

function StageHint({ stage, medium }: { stage: StageKey; medium: string }) {
  const text: Partial<Record<StageKey, string>> = {
    engage: "Warm them up first: engage with their posts on 3 different days. The same people come back tomorrow until they've had 3.",
    connect: medium === "linkedin" ? "Engaged 3 days: send the connection request." : "Engaged 3 days: follow them, or DM now if their DMs are open.",
    waiting: medium === "linkedin" ? "Mark them when they accept. Their first message shows 2 days later." : "Mark them when they follow back (or if you find their DMs open).",
    first: "Personalised first messages, due today. Copy, send, then mark it sent.",
    followup: "Follow-ups due today. 3 follow-ups, then a last message. A reply anywhere stops the sequence.",
    upcoming: "Leads whose next step isn't due yet, with the day it comes up.",
  }
  return text[stage] ? <p className="text-sm text-muted">{text[stage]}</p> : null
}

const empty = (stage: StageKey) =>
  stage === "upcoming" ? "Nothing scheduled." : stage === "waiting" ? "Nobody to wait on." : "Nothing due here today."
