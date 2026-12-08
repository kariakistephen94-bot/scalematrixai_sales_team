import Link from "next/link"
import clsx from "clsx"

/** The ScaleMatrix AI mark + name, with "Sales" as a small mono tag. */
export function Brand({ size = "md", href = "/" }: { size?: "md" | "lg"; href?: string }) {
  return (
    <Link href={href} className="flex shrink-0 items-center gap-2.5" aria-label="ScaleMatrix AI Sales, home">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/logo.png" alt="" width={64} height={64}
        className={clsx("rounded-[22%] ring-1 ring-line", size === "lg" ? "size-12" : "size-8")} />
      <span className={clsx("leading-none font-semibold tracking-tight", size === "lg" ? "text-xl" : "text-[15px]")}>
        ScaleMatrix <span className="brand-text">AI</span>
      </span>
      <span className="rounded-md border border-line bg-soft px-1.5 py-0.5 font-mono text-[10px] font-medium tracking-[0.12em] text-muted uppercase">
        Sales
      </span>
    </Link>
  )
}
