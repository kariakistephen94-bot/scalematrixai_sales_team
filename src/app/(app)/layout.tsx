import { LogOut } from "lucide-react"
import { logout } from "@/app/actions"
import { Brand } from "@/components/brand"
import { Nav } from "@/components/nav"
import { requireRep } from "@/lib/session"

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const rep = await requireRep()
  return (
    <div className="space-y-6">
      <header className="space-y-3 border-b border-line pb-3 sm:flex sm:items-center sm:gap-6 sm:space-y-0">
        <div className="flex items-center gap-3">
          <Brand />
          <div className="ml-auto flex items-center gap-2 text-sm sm:hidden">
            <Account rep={rep} />
          </div>
        </div>
        <Nav admin={rep.role === "admin"} />
        <div className="ml-auto hidden items-center gap-3 text-sm sm:flex">
          <Account rep={rep} />
        </div>
      </header>
      {children}
    </div>
  )
}

function Account({ rep }: { rep: { image: string; name: string; email: string } }) {
  return (<>
    {rep.image && <img src={rep.image} alt="" className="size-7 rounded-full ring-1 ring-line" referrerPolicy="no-referrer" />}
    <span className="hidden max-w-40 truncate text-muted lg:inline">{rep.name || rep.email}</span>
    <form action={logout}><button className="btn h-8 px-2" aria-label="Sign out" title="Sign out"><LogOut className="size-4" /></button></form>
  </>)
}
