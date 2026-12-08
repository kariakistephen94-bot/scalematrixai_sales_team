# salesteamtemplate

The sales team's site for the GTM Engine. Each rep signs in with Google, picks the mediums they send from
(Instagram, X, LinkedIn, TikTok, Facebook, Gmail) and the account on each, and gets their leads every day:
the drafted message, the lead's profile, and which of their accounts to send it from.

```
GTM Engine (your laptop, part of the day) ──push leads / pull results──►  Supabase  ◄── this site (Vercel, 24/7)
```

The engine syncs on start, every `TEAM_SYNC_MINUTES` (10) while it runs, right after the daily run, and with
`python run.py sync`. Reps can keep working while the engine is off; their results reach it on the next sync.

## Daily quotas (per rep, editable on the Team page)

| Medium | Default | How it goes out |
|---|---|---|
| Instagram | 50 / day | Rep sends the DM, clicks **I sent it** |
| X | 250 / day | Rep sends the DM |
| LinkedIn | 20 / day | Connection requests + DMs, by hand |
| TikTok | 30 / day | By hand |
| Facebook | 20 / day | By hand |
| Gmail | 30 / day | Sent **automatically** by the engine from the rep's connected inbox |

The engine raises each channel's daily target to the sum of the reps' quotas, so it drafts enough for everyone.
Follow-ups go to the rep who sent the first message. Turning a rep off (or a rep dropping a medium) hands their
open leads back to the pool.

## Setup

1. **Supabase**: create a project. From *Project Settings → API Keys* copy the Project URL and a **secret** key
   (`sb_secret_…`). No anon/publishable key and no database password are used anywhere.
2. **Google OAuth client** (the same one the engine uses). Add these redirect URIs:
   - `http://localhost:3000/api/auth/callback/google` and `http://localhost:3000/api/gmail/callback`
   - `https://YOUR-APP.vercel.app/api/auth/callback/google` and `https://YOUR-APP.vercel.app/api/gmail/callback`
3. **Env vars**: fill in `.env.local` (see `.env.example`).
4. **Tables**: in Supabase open **SQL Editor → New query**, paste each file in [`supabase/`](supabase/) in number order (`001_…`, `002_…`) and click **Run**.
   Later changes come as new numbered files; run only the new one.
5. **Engine**: in the engine's `.env`, set `TEAM_SUPABASE_URL`, `TEAM_SUPABASE_SECRET_KEY` and the same
   `TEAM_TOKEN_KEY` as the site. Restart it.
6. **Vercel**: import this folder (Root Directory: `salesteamtemplate`), add the same env vars as `.env.local`, deploy.
7. Sign in with an email from `ADMIN_EMAILS`, open **Team**, and invite your reps by their Google email.

## Local dev

```bash
npm run dev     # http://localhost:3000
```
