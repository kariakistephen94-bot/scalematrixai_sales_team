-- salesteamtemplate 002: lead tracks — engage first, then connect / follow, then DM and follow-ups.
--
-- HOW TO RUN: Supabase dashboard -> your project -> SQL Editor -> New query -> paste this whole file -> Run.
-- Run 001_initial_schema.sql first. Safe to run more than once.
--
-- A track is one lead worked by one rep on one medium. The site works out the stage from the dates below:
--   engage (3 different days) -> LinkedIn: connection request, wait for accept, first DM 2 days later
--                             -> X: follow (or DM straight away if their DMs are open), wait for follow-back
--                             -> TikTok / Instagram / Facebook: DM the day after the 3rd engagement
--   -> follow-ups 1-3 -> last message. "They replied" or "Drop" ends the track.
-- The messages themselves are rows in `tasks` (track_id set); the engine writes them all up front.

create table if not exists tracks (
  id               bigserial primary key,
  lead_id          bigint not null references leads(id) on delete cascade,
  rep_id           bigint references reps(id) on delete set null,
  channel          text not null,                       -- the rep medium: linkedin, x, tiktok, instagram, facebook
  status           text not null default 'active' check (status in ('active', 'done', 'replied', 'dropped')),
  engaged          int not null default 0,              -- days they engaged with this lead's posts
  last_engaged_on  date,
  connect_sent_on  date,                                -- LinkedIn: request sent. X: followed them.
  accepted_on      date,                                -- LinkedIn: accepted. X: followed back, or DMs found open.
  dms_open         boolean not null default false,      -- X only
  sent             int not null default 0,              -- DMs sent so far (0 = the first one is next)
  last_sent_on     date,
  started_on       date not null default current_date,
  ended_on         date,
  updated_at       timestamptz not null default now(),
  synced_at        timestamptz,                         -- null = the engine hasn't seen the latest change
  created_at       timestamptz not null default now(),
  unique (lead_id, channel)
);
create index if not exists tracks_rep_status on tracks (rep_id, channel, status);
create index if not exists tracks_unsynced on tracks (synced_at);

alter table tasks add column if not exists track_id bigint references tracks(id) on delete cascade;
create index if not exists tasks_track on tasks (track_id);

-- Views: drop and recreate, because task_feed gains a column.
drop view if exists task_feed;
create view task_feed with (security_invoker = on) as
  select t.*, l.name, l.handle, l.platform, l.title, l.company, l.profile_url, l.website, l.location, l.bio,
         l.score, l.angle, l.niche, l.facts, l.status as lead_status
  from tasks t join leads l on l.id = t.lead_id;

create or replace view track_feed with (security_invoker = on) as
  select k.*, l.name, l.handle, l.platform, l.title, l.company, l.profile_url, l.website, l.location, l.bio,
         l.score, l.angle, l.niche, l.facts, l.status as lead_status
  from tracks k join leads l on l.id = k.lead_id;

-- ───────── functions the site calls ─────────

-- A step on a track that isn't a DM: engaged | connect_sent | accepted | dms_open | drop.
-- Returns 'ok', or why not.
create or replace function team_track_event(p_rep_id bigint, p_is_admin boolean, p_track_id bigint, p_event text, p_today date)
returns text language plpgsql as $$
declare k tracks;
begin
  select * into k from tracks where id = p_track_id and (p_is_admin or rep_id = p_rep_id) for update;
  if not found then return 'That lead isn''t assigned to you.'; end if;
  if k.status <> 'active' then return 'This lead is already closed.'; end if;

  if p_event = 'engaged' then
    if k.last_engaged_on is not null and k.last_engaged_on >= p_today then return 'Already marked for today.'; end if;
    update tracks set engaged = engaged + 1, last_engaged_on = p_today where id = k.id;
  elsif p_event = 'connect_sent' then
    update tracks set connect_sent_on = coalesce(connect_sent_on, p_today) where id = k.id;
    -- LinkedIn: the connection note is a task too; mark it sent so the engine records the request
    update tasks set status = 'sent', done_at = now(), synced_at = null
      where track_id = k.id and engine_channel = 'linkedin' and status = 'todo';
  elsif p_event = 'accepted' then
    update tracks set accepted_on = coalesce(accepted_on, p_today),
                      connect_sent_on = coalesce(connect_sent_on, p_today) where id = k.id;
  elsif p_event = 'dms_open' then
    update tracks set dms_open = true, accepted_on = coalesce(accepted_on, p_today) where id = k.id;
  elsif p_event = 'drop' then
    update tracks set status = 'dropped', ended_on = p_today where id = k.id;
    update tasks set status = 'skipped', done_at = now(), synced_at = null where track_id = k.id and status = 'todo';
  else
    return 'Unknown step.';
  end if;
  update tracks set updated_at = now(), synced_at = null where id = k.id;
  return 'ok';
end $$;

-- A rep sent a DM, skipped it, or logged a reply. Moves the track along with it.
create or replace function team_finish_task(p_rep_id bigint, p_is_admin boolean, p_task_id bigint, p_status text,
                                            p_final_body text, p_reply_text text, p_reply_label text, p_today date)
returns text language plpgsql as $$
declare t tasks;
begin
  if p_status not in ('sent', 'skipped', 'replied') then return 'Unknown action'; end if;
  select * into t from tasks where id = p_task_id and (p_is_admin or rep_id = p_rep_id) for update;
  if not found then return 'That lead isn''t assigned to you.'; end if;

  update tasks set status = p_status, final_body = p_final_body, reply_text = coalesce(p_reply_text, ''),
                   reply_label = coalesce(p_reply_label, ''), done_at = now(), synced_at = null
    where id = t.id;

  if t.track_id is not null then
    if p_status = 'replied' then
      update tracks set status = 'replied', ended_on = p_today where id = t.track_id and status = 'active';
      update tasks set status = 'skipped', done_at = now(), synced_at = null
        where track_id = t.track_id and status = 'todo';
    elsif p_status = 'sent' and t.engine_channel <> 'linkedin' and t.status = 'todo' then
      update tracks set sent = sent + 1, last_sent_on = p_today where id = t.track_id;
    elsif p_status = 'skipped' and t.status = 'todo' then
      -- skipping one DM moves on to the next one, on the same schedule as sending it
      update tracks set sent = sent + 1, last_sent_on = p_today where id = t.track_id;
    end if;
    -- no DMs left: the sequence is finished
    update tracks set status = 'done', ended_on = p_today
      where id = t.track_id and status = 'active'
        and not exists (select 1 from tasks where track_id = t.track_id and status = 'todo');
    update tracks set updated_at = now(), synced_at = null where id = t.track_id;
  end if;
  return 'ok';
end $$;

-- ───────── access ─────────
alter table tracks enable row level security;
revoke all on task_feed, track_feed from anon, authenticated;
revoke all on tracks from anon, authenticated;
grant select, insert, update, delete on tracks to service_role;
grant select on task_feed, track_feed to service_role;
grant usage, select on all sequences in schema public to service_role;

do $$
declare f text;
begin
  foreach f in array array[
    'team_track_event(bigint,boolean,bigint,text,date)',
    'team_finish_task(bigint,boolean,bigint,text,text,text,text,date)'
  ] loop
    execute format('revoke all on function %s from public, anon, authenticated', f);
    execute format('grant execute on function %s to service_role', f);
  end loop;
end $$;
