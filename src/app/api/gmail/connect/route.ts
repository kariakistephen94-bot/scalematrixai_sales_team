import { randomBytes } from "node:crypto"
import { NextResponse, type NextRequest } from "next/server"
import { currentRep } from "@/lib/session"

/** Step 1 of connecting a rep's Gmail to the engine: Google consent for full Gmail access (SMTP/IMAP need it). */
export async function GET(req: NextRequest) {
  const rep = await currentRep()
  if (!rep) return NextResponse.redirect(new URL("/login", req.url))
  const state = randomBytes(24).toString("base64url")
  const next = req.nextUrl.searchParams.get("next") || "/settings"
  const params = new URLSearchParams({
    client_id: process.env.AUTH_GOOGLE_ID || "",
    redirect_uri: new URL("/api/gmail/callback", req.url).toString(),
    response_type: "code",
    scope: "https://mail.google.com/ openid email profile",
    access_type: "offline",
    prompt: "consent select_account",
    include_granted_scopes: "true",
    state,
  })
  const res = NextResponse.redirect(`https://accounts.google.com/o/oauth2/v2/auth?${params}`)
  const cookie = { httpOnly: true, secure: req.nextUrl.protocol === "https:", sameSite: "lax" as const, maxAge: 600, path: "/api/gmail" }
  res.cookies.set("gmail_state", state, cookie)
  res.cookies.set("gmail_next", next.startsWith("/") ? next : "/settings", cookie)
  return res
}
