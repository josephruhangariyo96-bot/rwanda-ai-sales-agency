-- Bound authenticated member-handle lookups to reduce account enumeration.
-- Ten exact-handle lookups per authenticated user per rolling ten-minute window.
-- This private table is writable only by the SECURITY DEFINER RPC owner.

create table if not exists public.wallet_member_lookup_limits (
  user_id uuid primary key references auth.users(id) on delete cascade,
  window_started_at timestamptz not null,
  attempts integer not null check (attempts >= 0)
);

alter table public.wallet_member_lookup_limits enable row level security;
revoke all on table public.wallet_member_lookup_limits from public, anon, authenticated;

create or replace function public.wallet_find_member(p_handle text)
returns table(user_id uuid, display_name text, handle text)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
  v_handle text := lower(btrim(coalesce(p_handle, '')));
  v_attempts integer;
begin
  if v_user_id is null then
    raise exception 'Authentication required' using errcode = '28000';
  end if;

  if v_handle !~ '^[a-z0-9_]{3,24}$' then
    raise exception 'Enter a valid member handle' using errcode = '22023';
  end if;

  insert into public.wallet_member_lookup_limits as limits (
    user_id, window_started_at, attempts
  ) values (
    v_user_id, pg_catalog.clock_timestamp(), 1
  )
  on conflict (user_id) do update
    set window_started_at = case
          when limits.window_started_at <= pg_catalog.clock_timestamp() - interval '10 minutes'
            then pg_catalog.clock_timestamp()
          else limits.window_started_at
        end,
        attempts = case
          when limits.window_started_at <= pg_catalog.clock_timestamp() - interval '10 minutes'
            then 1
          else limits.attempts + 1
        end
  returning attempts into v_attempts;

  if v_attempts > 10 then
    raise exception 'Too many member lookups. Please wait ten minutes and try again.'
      using errcode = 'P0001';
  end if;

  return query
    select p.id,
           coalesce(nullif(btrim(p.full_name), ''), p.handle),
           p.handle
      from public.profiles p
     where lower(p.handle) = v_handle
       and p.id <> v_user_id
     limit 1;
end;
$$;

revoke all on function public.wallet_find_member(text) from public, anon;
grant execute on function public.wallet_find_member(text) to authenticated;
