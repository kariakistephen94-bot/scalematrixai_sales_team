import { NextResponse, type NextRequest } from "next/server"
import { encryptToken } from "@/lib/crypto"
import { defaultQuota } from "@/lib/channels"
import { rpc } from "@/lib/db"
import { currentRep } from "@/lib/session"

/** Step 2: swap the code for a refresh token, encrypt it, and queue the mailbox for the engine to pick up. */
export async function GET(req: NextRequest) {
  const rep = await currentRep()
  const next = req.cookies.get("gmail_next")?.value || "/settings"
  const back = (q: string) => {
    const res = NextResponse.redirect(new URL(`${next}${next.includes("?") ? "&" : "?"}${q}`, req.url))
    res.cookies.delete({ name: "gmail_state", path: "/api/gmail" })
    res.cookies.delete({ name: "gmail_next", path: "/api/gmail" })
    return res
  }
  if (!rep) return NextResponse.redirect(new URL("/login", req.url))
  const p = req.nextUrl.searchParams
  if (p.get("error")) return back(`gmail_error=${encodeURIComponent("Google sign-in was cancelled.")}`)
  if (!p.get("code") || p.get("state") !== req.cookies.get("gmail_state")?.value)
    return back(`gmail_error=${encodeURIComponent("That sign-in link expired. Try Connect Gmail again.")}`)

  const tok = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    body: new URLSearchParams({
      code: p.get("code")!, grant_type: "authorization_code",
      client_id: process.env.AUTH_GOOGLE_ID || "", client_secret: process.env.AUTH_GOOGLE_SECRET || "",
      redirect_uri: new URL("/api/gmail/callback", req.url).toString(),
    }),
  }).then((r) => r.json())
  if (tok.error) return back(`gmail_error=${encodeURIComponent(tok.error_description || tok.error)}`)
  if (!String(tok.scope || "").includes("https://mail.google.com/"))
    return back(`gmail_error=${encodeURIComponent("Gmail access wasn't granted. Connect again and tick the box that allows reading, composing and sending email.")}`)
  const me = await fetch("https://openidconnect.googleapis.com/v1/userinfo", {
    headers: { Authorization: `Bearer ${tok.access_token}` },
  }).then((r) => r.json())
  const email = String(me.email || "").toLowerCase()
  if (!email) return back(`gmail_error=${encodeURIComponent("Google didn't share the mailbox address.")}`)
  if (!tok.refresh_token)
    return back(`gmail_error=${encodeURIComponent("Google didn't return a refresh token. Remove the app at myaccount.google.com/permissions and connect again.")}`)

  await rpc("team_connect_gmail", {
    p_rep_id: rep.id, p_email: email, p_name: me.name || rep.name,
    p_token_enc: encryptToken(tok.refresh_token), p_quota: defaultQuota("gmail"),
  })
  return back(`gmail=${encodeURIComponent(email)}`)
}
