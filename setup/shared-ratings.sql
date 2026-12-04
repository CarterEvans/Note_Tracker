-- Shared sight reading ratings for Note Tracker.
-- Paste all of this into Supabase: SQL Editor -> New query -> Run.
-- Visitors can only send a rating and read pooled totals through the two functions below.
-- Nobody can read, change or delete the table directly with the public key.

create table if not exists public.sr_ratings (
  client  uuid        not null,           -- random id made by each browser, nothing personal
  t       bigint      not null,           -- when the exercise was rated (ms), per browser
  up      boolean     not null,
  tags    text[]      not null default '{}',
  style   text        not null default '',
  diff    smallint,
  ids     text[]      not null default '{}', -- pattern, rhythm, progression and tune ids of the exercise
  created_at timestamptz not null default now(),
  primary key (client, t)
);

create index if not exists sr_ratings_created on public.sr_ratings(created_at);

alter table public.sr_ratings enable row level security;
revoke all on public.sr_ratings from anon, authenticated;
-- no policies: the public key cannot touch the table directly

-- send (or update) one rating; re-rating the same exercise updates it
create or replace function public.sr_rate(p_client uuid, p_t bigint, p_up boolean, p_tags text[], p_style text, p_diff int, p_ids text[])
returns void language plpgsql security definer set search_path = public as $$
begin
  if coalesce(array_length(p_ids,1),0) > 40 or coalesce(array_length(p_tags,1),0) > 5 then raise exception 'too long'; end if;
  if exists (select 1 from unnest(p_ids) i where length(i) > 80) then raise exception 'bad id'; end if;
  if exists (select 1 from unnest(p_tags) g where g not in ('jumpy','boring','nice')) then raise exception 'bad tag'; end if;
  if length(coalesce(p_style,'')) > 30 then raise exception 'bad style'; end if;
  -- at most 120 new ratings per browser per hour, and 5000 per hour overall
  if not exists (select 1 from sr_ratings where client = p_client and t = p_t) and (
       (select count(*) from sr_ratings where client = p_client and created_at > now() - interval '1 hour') >= 120
    or (select count(*) from sr_ratings where created_at > now() - interval '1 hour') >= 5000) then
    raise exception 'slow down';
  end if;
  insert into sr_ratings(client, t, up, tags, style, diff, ids)
  values (p_client, p_t, p_up, coalesce(p_tags,'{}'), coalesce(p_style,''), p_diff, coalesce(p_ids,'{}'))
  on conflict (client, t) do update set up = excluded.up, tags = excluded.tags;
end $$;

-- pooled score per id from everyone except the asking browser.
-- each browser counts at most +/-3 per id, so one person can't swing the totals.
create or replace function public.sr_pooled(p_client uuid)
returns table(id text, score real, voters int) language sql stable security definer set search_path = public as $$
  with per as (
    select i as id, client,
           greatest(-3, least(3, sum((case when up then 1 else -1 end) + (case when 'nice' = any(tags) then 0.5 else 0 end)))) as s
    from sr_ratings, unnest(ids) as i
    where client <> p_client and created_at > now() - interval '365 days'
    group by i, client
  )
  select id, sum(s)::real, count(*)::int from per group by id;
$$;

revoke all on function public.sr_rate(uuid,bigint,boolean,text[],text,int,text[]) from public;
revoke all on function public.sr_pooled(uuid) from public;
grant execute on function public.sr_rate(uuid,bigint,boolean,text[],text,int,text[]) to anon;
grant execute on function public.sr_pooled(uuid) to anon;
