/** The outbound mediums a rep can work from. Shared by server and client code.
 *  quota = new leads started per day (each lead then takes ~3 days of engaging before the first message). */
export const MEDIUMS = [
  { key: "instagram", label: "Instagram", quota: 20, handle: "@yourhandle", hint: "DMs from your Instagram account" },
  { key: "x", label: "X (Twitter)", quota: 15, handle: "@yourhandle", hint: "DMs from your X account" },
  { key: "linkedin", label: "LinkedIn", quota: 20, handle: "linkedin.com/in/you", hint: "Connection requests and DMs" },
  { key: "tiktok", label: "TikTok", quota: 20, handle: "@yourhandle", hint: "DMs from your TikTok account" },
  { key: "facebook", label: "Facebook", quota: 15, handle: "Your name or Page", hint: "Messages from your profile or Page" },
  { key: "gmail", label: "Gmail", quota: 30, handle: "", hint: "Cold email sent automatically from your inbox" },
] as const

export type Medium = (typeof MEDIUMS)[number]["key"]
export const MEDIUM_KEYS = MEDIUMS.map((m) => m.key) as Medium[]
export const mediumLabel = (k: string) => MEDIUMS.find((m) => m.key === k)?.label ?? k
export const defaultQuota = (k: string) => MEDIUMS.find((m) => m.key === k)?.quota ?? 20

/** A rep's Gmail status, in words. `sending` comes from the engine (false = safe mode, nothing goes out). */
export const gmailLabel = (status: string, sending: boolean | null) =>
  status === "new" ? "Waiting for the engine"
  : status === "active" ? (sending === false ? "Connected · sending paused" : "Connected · sending")
  : status === "error" ? "Needs reconnecting" : status

export type Rep = {
  id: number; email: string; name: string; image: string; role: "admin" | "rep"; active: boolean
  onboarded_at: string | null
}
export type RepChannel = { rep_id: number; channel: Medium; handle: string; daily_quota: number; enabled: boolean }
export type Task = {
  id: number; lead_id: number; channel: Medium; engine_channel: string; step: number; subject: string; body: string
  target_url: string; status: "todo" | "sent" | "skipped" | "replied"; final_body: string | null; reply_text: string
  assigned_on: string; done_at: string | null
  name: string; handle: string; platform: string; title: string; company: string; profile_url: string; website: string
  location: string; bio: string; score: number | null; angle: string; niche: string; facts: string[]; lead_status: string
}
