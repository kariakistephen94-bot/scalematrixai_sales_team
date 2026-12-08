import clsx from "clsx"

const TONE: Record<string, string> = {
  new: "bg-zinc-500/10 text-zinc-600 dark:text-zinc-300",
  qualified: "bg-sky-500/10 text-sky-700 dark:text-sky-300",
  queued: "bg-violet-500/10 text-violet-700 dark:text-violet-300",
  contacted: "bg-indigo-500/10 text-indigo-700 dark:text-indigo-300",
  replied: "bg-amber-500/15 text-amber-700 dark:text-amber-300",
  interested: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300",
  won: "bg-emerald-600 text-white",
  not_interested: "bg-rose-500/10 text-rose-700 dark:text-rose-300",
  unsubscribed: "bg-rose-500/10 text-rose-700 dark:text-rose-300",
  bounced: "bg-rose-500/10 text-rose-700 dark:text-rose-300",
  disqualified: "bg-zinc-500/10 text-zinc-500",
  no_contact: "bg-zinc-500/10 text-zinc-500",
  draft: "bg-zinc-500/10 text-zinc-600 dark:text-zinc-300",
  approved: "bg-sky-500/10 text-sky-700 dark:text-sky-300",
  pending: "bg-amber-500/15 text-amber-700 dark:text-amber-300",
  sent: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300",
  failed: "bg-rose-500/10 text-rose-700 dark:text-rose-300",
  skipped: "bg-zinc-500/10 text-zinc-500",
}

export const label = (s: string) => s.replace(/_/g, " ")

export function Badge({ value, className }: { value: string; className?: string }) {
  return (
    <span className={clsx("inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium capitalize whitespace-nowrap",
      TONE[value] || "bg-soft text-muted", className)}>
      {label(value)}
    </span>
  )
}

export function Score({ value }: { value: number | null }) {
  if (value == null) return <span className="text-muted">–</span>
  const tone = value >= 70 ? "text-emerald-600 dark:text-emerald-400" : value >= 40 ? "text-amber-600 dark:text-amber-400" : "text-muted"
  return <span className={clsx("font-mono tabular-nums", tone)}>{value}</span>
}
