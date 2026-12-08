import Link from "next/link"
import { LogOut } from "lucide-react"
import { logout } from "@/app/actions"
import { requireRep } from "@/lib/session"

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const rep = await requireRep()
  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-center gap-x-6 gap-y-2 border-b border-line pb-4">
        <Link href="/" className="font-semibold tracking-tight">Sales Team</Link>
        <nav className="flex gap-4 text-sm text-muted">
          <Link href="/" className="hover:text-fg">Today</Link>
          <Link href="/done" className="hover:text-fg">Done</Link>
          <Link href="/settings" className="hover:text-fg">My accounts</Link>
          {rep.role === "admin" && <Link href="/admin" className="hover:text-fg">Team</Link>}
        </nav>
        <div className="ml-auto flex items-center gap-3 text-sm">
          {rep.image && <img src={rep.image} alt="" className="size-7 rounded-full" referrerPolicy="no-referrer" />}
          <span className="hidden text-muted sm:inline">{rep.name || rep.email}</span>
          <form action={logout}><button className="btn h-8 px-2" aria-label="Sign out"><LogOut className="size-4" /></button></form>
        </div>
      </header>
      {children}
    </div>
  )
}
