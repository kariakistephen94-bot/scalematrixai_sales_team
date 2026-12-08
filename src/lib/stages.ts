/** Where each lead is in its sequence, worked out from its track's dates. Shared by server and client code.
 *
 *  Every medium starts the same way: engage with their posts on 3 different days. Then:
 *    LinkedIn   connection request (day 4) -> wait for accept -> first DM 2 days after they accept
 *    X          follow them (or, if their DMs are open, DM straight away) -> wait for follow-back -> first DM
 *    others     first DM the day after the 3rd engagement (TikTok, Instagram, Facebook don't need a follow)
 *  Then follow-ups every few days, and a last message. Only the step that's due shows its buttons.
 */

export const FLOW = {
  ENGAGE_DAYS: 3,
  LINKEDIN_DM_AFTER_ACCEPT_DAYS: 2,
  FOLLOWUP_GAP_DAYS: 3,
  GIVE_UP_DAYS: 21, // a request / follow nobody answered: suggest dropping the lead
}

export type StageKey = "engage" | "connect" | "waiting" | "first" | "followup" | "upcoming"

export type TrackTask = {
  id: number; message_id: number; engine_channel: string; step: number; subject: string; body: string
  target_url: string; status: "todo" | "sent" | "skipped" | "replied"
}
export type TrackLead = {
  name: string; handle: string; platform: string; title: string; company: string; profile_url: string
  website: string; location: string; bio: string; score: number | null; angle: string; niche: string; facts: string[]
}
export type Track = {
  id: number; lead_id: number; rep_id: number; channel: string; status: string; engaged: number
  last_engaged_on: string | null; connect_sent_on: string | null; accepted_on: string | null; dms_open: boolean
  sent: number; last_sent_on: string | null; started_on: string
  lead: TrackLead; tasks: TrackTask[]
}

export type Step = {
  stage: Exclude<StageKey, "upcoming">
  due: boolean          // the rep should act on it today
  dueOn: string | null  // when it becomes due (null: waiting on the lead, e.g. to accept)
  label: string         // "Engage · day 2 of 3", "Follow-up 1 of 3", "Last message"
  task?: TrackTask      // the message to send (connection note or DM)
  since?: number        // days since the request / follow (waiting stage)
}

export const addDays = (day: string, n: number) => {
  const d = new Date(`${day}T00:00:00Z`)
  d.setUTCDate(d.getUTCDate() + n)
  return d.toISOString().slice(0, 10)
}
export const daysBetween = (from: string, to: string) =>
  Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86_400_000)

export function stepOf(k: Track, today: string): Step | null {
  const at = (stage: Step["stage"], dueOn: string | null, label: string, task?: TrackTask): Step =>
    ({ stage, dueOn, due: dueOn !== null && dueOn <= today, label, task })

  if (k.engaged < FLOW.ENGAGE_DAYS) {
    const dueOn = k.last_engaged_on ? addDays(k.last_engaged_on, 1) : k.started_on
    return at("engage", dueOn, `Engage · day ${k.engaged + 1} of ${FLOW.ENGAGE_DAYS}`)
  }
  const afterEngaging = addDays(k.last_engaged_on || k.started_on, 1)
  let firstDue = afterEngaging
  if (k.channel === "linkedin") {
    const note = k.tasks.find((t) => t.engine_channel === "linkedin")
    if (!k.connect_sent_on) return at("connect", afterEngaging, "Send connection request", note?.status === "todo" ? note : undefined)
    if (!k.accepted_on) return { ...at("waiting", null, "Waiting for them to accept"), since: daysBetween(k.connect_sent_on, today) }
    firstDue = addDays(k.accepted_on, FLOW.LINKEDIN_DM_AFTER_ACCEPT_DAYS)
  } else if (k.channel === "x") {
    if (!k.accepted_on) {
      if (!k.connect_sent_on) return at("connect", afterEngaging, "Follow them, or DM if their DMs are open")
      return { ...at("waiting", null, "Waiting for them to follow back"), since: daysBetween(k.connect_sent_on, today) }
    }
    firstDue = k.accepted_on
  }

  const dms = k.tasks.filter((t) => t.engine_channel !== "linkedin").sort((a, b) => a.step - b.step)
  const i = dms.findIndex((t) => t.status === "todo")
  if (i < 0) return null // every message is sent: the engine closes the track
  const dueOn = i === 0 ? firstDue : addDays(k.last_sent_on || firstDue, FLOW.FOLLOWUP_GAP_DAYS)
  const label = i === 0 ? "First message" : i === dms.length - 1 ? "Last message" : `Follow-up ${i} of ${dms.length - 2}`
  return at(i === 0 ? "first" : "followup", dueOn, label, dms[i])
}

/** The stage tabs for one medium, in the order a lead moves through them. */
export function stageTabs(medium: string): { key: StageKey; label: string }[] {
  const middle: { key: StageKey; label: string }[] =
    medium === "linkedin" ? [{ key: "connect", label: "Connect" }, { key: "waiting", label: "Awaiting accept" }]
    : medium === "x" ? [{ key: "connect", label: "Follow" }, { key: "waiting", label: "Awaiting follow-back" }]
    : []
  return [
    { key: "engage", label: "Engage" }, ...middle,
    { key: "first", label: "First message" }, { key: "followup", label: "Follow-ups" },
    { key: "upcoming", label: "Coming up" },
  ]
}

/** Which tab a lead shows under today: its stage if due (or waiting on them), else "Coming up". */
export const tabOf = (s: Step): StageKey => (s.due || s.stage === "waiting" ? s.stage : "upcoming")

/** "https://www.tiktok.com/@name" -> "@name", "linkedin.com/in/name/" -> "name". */
export function shortHandle(h: string) {
  try {
    const u = new URL(/^https?:\/\//.test(h) ? h : `https://${h}`)
    if (!u.hostname.includes(".")) return h
    const parts = u.pathname.split("/").filter(Boolean)
    return parts.length ? parts[parts.length - 1] : h
  } catch {
    return h
  }
}

/** Their recent posts: LinkedIn's activity page, otherwise the profile itself. */
export function postsUrl(profile: string) {
  const p = profile.replace(/\/+$/, "")
  if (/linkedin\.com\/in\//.test(p)) return `${p}/recent-activity/all/`
  if (/linkedin\.com\/company\//.test(p)) return `${p}/posts/`
  return p
}
