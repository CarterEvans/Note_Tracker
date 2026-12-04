-- Shared "Carter created patterns" library for Note Tracker: the same saved patterns in every browser.
-- Paste all of this into Supabase: SQL Editor -> New query -> Run (same project as shared-ratings.sql).
-- Each library is kept under a sync code that only its owner knows; the database stores a hash of the code,
-- never the code itself. Visitors can only get or save a library through the two functions below, and only
-- with its code. Nobody can list, read, change or delete the table directly with the public key.

create table if not exists public.pattern_libs (
  code_hash  text        primary key,       -- sha256 of the sync code
  data       jsonb       not null,          -- {notes:[...], rhythms:[...], deleted:{id:ms}}
  updated_at timestamptz not null default now()
);

alter table public.pattern_libs enable row level security;
revoke all on public.pattern_libs from anon, authenticated;
-- no policies: the public key cannot touch the table directly

-- the library saved under a code (no rows when there is none yet)
create or replace function public.pl_get(p_code text)
returns table(data jsonb, updated_at timestamptz) language sql stable security definer set search_path = public as $$
  select data, updated_at from pattern_libs
  where length(p_code) between 12 and 100 and code_hash = encode(sha256(convert_to(p_code, 'UTF8')), 'hex');
$$;

-- save the library under a code (the app merges with the saved copy first, so nothing is lost)
create or replace function public.pl_put(p_code text, p_data jsonb)
returns timestamptz language plpgsql security definer set search_path = public as $$
declare h text; t timestamptz;
begin
  if length(p_code) < 12 or length(p_code) > 100 then raise exception 'code must be 12 to 100 characters'; end if;
  if pg_column_size(p_data) > 2000000 then raise exception 'library too big'; end if;
  if jsonb_typeof(p_data->'notes') <> 'array' or jsonb_typeof(p_data->'rhythms') <> 'array' then raise exception 'bad library'; end if;
  -- at most 50 new libraries an hour overall, so the free database can't be filled up
  h := encode(sha256(convert_to(p_code, 'UTF8')), 'hex');
  if not exists (select 1 from pattern_libs where code_hash = h)
     and (select count(*) from pattern_libs where updated_at > now() - interval '1 hour') >= 50 then
    raise exception 'slow down';
  end if;
  insert into pattern_libs(code_hash, data, updated_at) values (h, p_data, now())
  on conflict (code_hash) do update set data = excluded.data, updated_at = now()
  returning updated_at into t;
  return t;
end $$;

revoke all on function public.pl_get(text) from public;
revoke all on function public.pl_put(text, jsonb) from public;
grant execute on function public.pl_get(text) to anon;
grant execute on function public.pl_put(text, jsonb) to anon;
