"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import clsx from "clsx"

export function Nav({ admin }: { admin: boolean }) {
  const path = usePathname()
  const items = [
    { href: "/", label: "Today" },
    { href: "/done", label: "Done" },
    { href: "/settings", label: "My accounts" },
    ...(admin ? [{ href: "/admin", label: "Team" }] : []),
  ]
  return (
    <nav aria-label="Main" className="-mx-1 flex gap-1 overflow-x-auto text-sm">
      {items.map((i) => {
        const active = i.href === "/" ? path === "/" : path.startsWith(i.href)
        return (
          <Link key={i.href} href={i.href} aria-current={active ? "page" : undefined}
            className={clsx("shrink-0 rounded-lg px-3 py-1.5 transition",
              active ? "bg-accent-soft font-medium text-fg" : "text-muted hover:bg-soft hover:text-fg")}>
            {i.label}
          </Link>
        )
      })}
    </nav>
  )
}
