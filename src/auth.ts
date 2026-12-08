import NextAuth from "next-auth"
import Google from "next-auth/providers/google"
import { rpc } from "@/lib/db"

export const adminEmails = () =>
  (process.env.ADMIN_EMAILS || "").split(",").map((e) => e.trim().toLowerCase()).filter(Boolean)

/** Google sign-in for the team. Only people on the invite list (or in ADMIN_EMAILS) get in. */
export const { handlers, auth, signIn, signOut } = NextAuth({
  providers: [Google],
  session: { strategy: "jwt" },
  pages: { signIn: "/login", error: "/login" },
  trustHost: true,
  callbacks: {
    async signIn({ user, profile }) {
      const email = (user.email || "").toLowerCase()
      if (!email || profile?.email_verified === false) return "/login?error=unverified"
      const result = await rpc<string>("team_sign_in", {
        p_email: email, p_name: user.name || "", p_image: user.image || "", p_is_admin: adminEmails().includes(email),
      })
      return result === "ok" ? true : `/login?error=${result}`
    },
  },
})
