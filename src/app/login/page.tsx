import { redirect } from "next/navigation"
import { signIn } from "@/auth"
import { Brand } from "@/components/brand"
import { currentRep } from "@/lib/session"

const ERRORS: Record<string, string> = {
  not_invited: "That Google account isn't on the team yet. Ask your admin to invite this email address.",
  disabled: "Your access has been turned off. Ask your admin.",
  unverified: "Google hasn't verified that email address.",
  AccessDenied: "That Google account isn't on the team yet. Ask your admin to invite this email address.",
}

export default async function Login({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  if (await currentRep()) redirect("/")
  const { error } = await searchParams
  return (
    <div className="flex min-h-[85dvh] flex-col items-center justify-center gap-8 py-8">
      <Brand size="lg" />
      <div className="card w-full max-w-sm space-y-6 p-7 text-center shadow-[0_30px_80px_-40px_var(--brand-to)] sm:p-8">
        <div className="space-y-2">
          <p className="eyebrow">Sales team</p>
          <h1 className="text-[28px] leading-tight font-semibold">
            Today&apos;s leads, <span className="font-serif font-normal italic">ready to work.</span>
          </h1>
          <p className="text-sm text-muted">Engage, connect, message, follow up. Sign in with the Google account you were invited with.</p>
        </div>
        {error && <p className="rounded-lg bg-rose-500/10 px-3 py-2 text-sm text-rose-700 dark:text-rose-300">{ERRORS[error] || "Sign-in failed. Try again."}</p>}
        <form action={async () => { "use server"; await signIn("google", { redirectTo: "/" }) }}>
          <button className="btn h-11 w-full text-[15px]">
            <GoogleMark /> Continue with Google
          </button>
        </form>
      </div>
      <p className="font-mono text-[11px] tracking-[0.12em] text-muted uppercase">Invite only · scalematrixai.com</p>
    </div>
  )
}

function GoogleMark() {
  return (
    <svg viewBox="0 0 48 48" className="size-4" aria-hidden>
      <path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z" />
      <path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" />
      <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-7.9l-6.5 5C9.5 39.6 16.2 44 24 44z" />
      <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z" />
    </svg>
  )
}
