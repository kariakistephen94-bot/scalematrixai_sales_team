-- salesteamtemplate: the shared tables between the sales team site (Vercel) and the GTM Engine.
--
-- HOW TO RUN: Supabase dashboard -> your project -> SQL Editor -> New query -> paste this whole file -> Run.
-- The engine pushes leads + drafted messages in as tasks for each rep; reps work them on the site;
-- the engine pulls the results back (sent, skipped, replies) the next time it runs.
-- Safe to run more than once (it only creates what's missing).

create table if not exists reps (
  id            bigserial primary key,
  email         text not null unique,
  name          text not null default '',
  image         text not null default '',
  role          text not null default 'rep' check (role in ('admin', 'rep')),
  active        boolean not null default true,
  onboarded_at  timestamptz,
  invited_by    text not null default '',
  created_at    timestamptz not null default now(),
  last_seen_at  timestamptz
);

-- One row per outbound medium a rep works from, with the account the leads are sent from.
create table if not exists rep_channels (
  rep_id       bigint not null references reps(id) on delete cascade,
  channel      text not null check (channel in ('instagram', 'x', 'linkedin', 'tiktok', 'facebook', 'gmail')),
  handle       text not null default '',
  daily_quota  int not null default 0 check (daily_quota >= 0),
  enabled      boolean not null default true,
  primary key (rep_id, channel)
);

-- A rep's Gmail, connected with Google sign-in. token_enc is the refresh token, AES-256-GCM encrypted
-- with TEAM_TOKEN_KEY; the engine decrypts it and sends from this mailbox.
create table if not exists gmail_connections (
  rep_id       bigint not null references reps(id) on delete cascade,
  email        text not null,
  name         text not null default '',
  token_enc    text not null,
  status       text not null default 'new' check (status in ('new', 'active', 'error', 'removed')),
  error        text not null default '',
  updated_at   timestamptz not null default now(),
  primary key (rep_id, email)
);

-- Leads the engine has handed to the team (id = the engine's lead id).
create table if not exists leads (
  id           bigint primary key,
  platform     text not null default '',
  handle       text not null default '',
  name         text not null default '',
  title        text not null default '',
  company      text not null default '',
  email        text not null default '',
  profile_url  text not null default '',
  website      text not null default '',
  location     text not null default '',
  bio          text not null default '',
  score        int,
  angle        text not null default '',
  niche        text not null default '',
  facts        jsonb not null default '[]'::jsonb,
  status       text not null default '',
  updated_at   timestamptz not null default now()
);

-- One drafted message for one lead, assigned to one rep on one medium.
create table if not exists tasks (
  id              bigserial primary key,
  message_id      bigint not null unique,
  lead_id         bigint not null references leads(id) on delete cascade,
  rep_id          bigint references reps(id) on delete set null,
  channel         text not null,
  engine_channel  text not null,
  step            int not null default 0,
  subject         text not null default '',
  body            text not null,
  target_url      text not null default '',
  status          text not null default 'todo' check (status in ('todo', 'sent', 'skipped', 'replied')),
  final_body      text,
  reply_text      text not null default '',
  reply_label     text not null default '',
  assigned_on     date not null default current_date,
  done_at         timestamptz,
  synced_at       timestamptz,
  created_at      timestamptz not null default now()
);
create index if not exists tasks_rep_status on tasks (rep_id, status);
create index if not exists tasks_unsynced on tasks (status, synced_at);
create index if not exists tasks_rep_day on tasks (rep_id, channel, assigned_on);

-- Small key/value notes from the engine (last sync time, today's date in the engine's time zone).
create table if not exists engine_state (
  key         text primary key,
  value       jsonb not null,
  updated_at  timestamptz not null default now()
);

-- Each task with its lead, for the site's lists (security_invoker: the view obeys the tables' RLS).
create or replace view task_feed with (security_invoker = on) as
  select t.*, l.name, l.handle, l.platform, l.title, l.company, l.profile_url, l.website, l.location, l.bio,
         l.score, l.angle, l.niche, l.facts, l.status as lead_status
  from tasks t join leads l on l.id = t.lead_id;

-- ───────── functions the site calls (with the secret key) ─────────

-- Sign-in: let in invited reps and ADMIN_EMAILS, refresh name/photo. Returns 'ok' | 'not_invited' | 'disabled'.
create or replace function team_sign_in(p_email text, p_name text, p_image text, p_is_admin boolean)
returns text language plpgsql as $$
declare r reps;
begin
  select * into r from reps where email = p_email;
  if not found and not p_is_admin then return 'not_invited'; end if;
  if found and not r.active then return 'disabled'; end if;
  insert into reps (email, name, image, role, last_seen_at)
  values (p_email, coalesce(p_name, ''), coalesce(p_image, ''), case when p_is_admin then 'admin' else 'rep' end, now())
  on conflict (email) do update set
    name = case when reps.name = '' then excluded.name else reps.name end,
    image = excluded.image,
    role = case when p_is_admin then 'admin' else reps.role end,
    last_seen_at = now();
  return 'ok';
end $$;

-- Onboarding / My accounts: p_channels = [{channel, handle, enabled, quota}]. Keeps quotas the admin already set.
create or replace function team_save_channels(p_rep_id bigint, p_channels jsonb)
returns void language plpgsql as $$
declare c record;
begin
  for c in select * from jsonb_to_recordset(p_channels) as x(channel text, handle text, enabled boolean, quota int) loop
    insert into rep_channels (rep_id, channel, handle, daily_quota, enabled)
    values (p_rep_id, c.channel, coalesce(c.handle, ''), c.quota, c.enabled)
    on conflict (rep_id, channel) do update set
      handle = case when excluded.channel = 'gmail' then rep_channels.handle else excluded.handle end,
      enabled = excluded.enabled;
  end loop;
  if not exists (select 1 from rep_channels where rep_id = p_rep_id and channel = 'gmail' and enabled) then
    update gmail_connections set status = 'removed', updated_at = now() where rep_id = p_rep_id and status <> 'removed';
  end if;
  update reps set onboarded_at = coalesce(onboarded_at, now()) where id = p_rep_id;
end $$;

-- A rep connected a Gmail: store the encrypted token for the engine, switch the Gmail medium on.
create or replace function team_connect_gmail(p_rep_id bigint, p_email text, p_name text, p_token_enc text, p_quota int)
returns void language plpgsql as $$
begin
  insert into gmail_connections (rep_id, email, name, token_enc, status, error, updated_at)
  values (p_rep_id, p_email, coalesce(p_name, ''), p_token_enc, 'new', '', now())
  on conflict (rep_id, email) do update set token_enc = excluded.token_enc, name = excluded.name,
    status = 'new', error = '', updated_at = now();
  insert into rep_channels (rep_id, channel, handle, daily_quota, enabled)
  values (p_rep_id, 'gmail', p_email, p_quota, true)
  on conflict (rep_id, channel) do update set handle = excluded.handle, enabled = true;
end $$;

create or replace function team_invite(p_emails text[], p_role text, p_by text)
returns int language plpgsql as $$
declare e text; n int := 0;
begin
  foreach e in array p_emails loop
    insert into reps (email, role, invited_by) values (lower(e), p_role, p_by)
    on conflict (email) do update set active = true;
    n := n + 1;
  end loop;
  return n;
end $$;

-- Admin: role, on/off, and daily quotas (p_quotas = {"instagram": 50, "x": 250, ...}).
create or replace function team_update_rep(p_rep_id bigint, p_role text, p_active boolean, p_quotas jsonb)
returns void language plpgsql as $$
declare k text; v jsonb;
begin
  update reps set role = p_role, active = p_active where id = p_rep_id;
  for k, v in select * from jsonb_each(p_quotas) loop
    update rep_channels set daily_quota = greatest(0, least(5000, (v #>> '{}')::int)) where rep_id = p_rep_id and channel = k;
  end loop;
end $$;

-- One rep's progress per medium today.
create or replace function team_rep_counts(p_rep_id bigint, p_today date)
returns table (channel text, assigned int, done int, open int) language sql stable as $$
  select channel,
    (count(*) filter (where assigned_on = p_today))::int,
    (count(*) filter (where status <> 'todo' and done_at::date >= p_today))::int,
    (count(*) filter (where status = 'todo'))::int
  from tasks where rep_id = p_rep_id group by channel
$$;

-- Everyone's progress per medium today (Team page).
create or replace function team_stats(p_today date)
returns table (rep_id bigint, channel text, done int, open int) language sql stable as $$
  select rep_id, channel,
    (count(*) filter (where status <> 'todo' and done_at::date >= p_today))::int,
    (count(*) filter (where status = 'todo'))::int
  from tasks where rep_id is not null group by rep_id, channel
$$;

create or replace function team_totals()
returns table (status text, n int) language sql stable as $$
  select status, count(*)::int from tasks group by status
$$;

-- ───────── access ─────────
-- Row Level Security on, with no policies: the publishable key (browser) can't read or write any of this.
-- Only the secret key (the site's server side and the engine) can.
alter table reps enable row level security;
alter table rep_channels enable row level security;
alter table gmail_connections enable row level security;
alter table leads enable row level security;
alter table tasks enable row level security;
alter table engine_state enable row level security;
revoke all on task_feed from anon, authenticated;

-- The secret key acts as `service_role`. Newer Supabase projects don't grant it new tables automatically,
-- so grant exactly what the site and the engine need.
grant usage on schema public to service_role;
grant select, insert, update, delete on reps, rep_channels, gmail_connections, leads, tasks, engine_state to service_role;
grant select on task_feed to service_role;
grant usage, select on all sequences in schema public to service_role;
revoke all on reps, rep_channels, gmail_connections, leads, tasks, engine_state from anon, authenticated;

do $$
declare f text;
begin
  foreach f in array array[
    'team_sign_in(text,text,text,boolean)', 'team_save_channels(bigint,jsonb)',
    'team_connect_gmail(bigint,text,text,text,int)', 'team_invite(text[],text,text)',
    'team_update_rep(bigint,text,boolean,jsonb)', 'team_rep_counts(bigint,date)', 'team_stats(date)', 'team_totals()'
  ] loop
    execute format('revoke all on function %s from public, anon, authenticated', f);
    execute format('grant execute on function %s to service_role', f);
  end loop;
end $$;
