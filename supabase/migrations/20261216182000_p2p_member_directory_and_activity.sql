-- Member-facing P2P directory and wallet activity helpers.
-- A handle is opt-in and only exact-handle lookup is exposed; no public member directory.

alter table public.profiles add column if not exists handle text;

alter table public.profiles
  drop constraint if exists profiles_handle_format_check;
alter table public.profiles
  add constraint profiles_handle_format_check
  check (handle is null or handle ~ '^[a-z0-9_]{3,24}$');

create unique index if not exists profiles_handle_lower_uidx
  on public.profiles (lower(handle))
  where handle is not null;

create or replace function public.wallet_set_handle(p_handle text)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_handle text := lower(btrim(coalesce(p_handle, '')));
begin
  if auth.uid() is null then
    raise exception 'Authentication required';
  end if;
  if v_handle !~ '^[a-z0-9_]{3,24}$' then
    raise exception 'Handle must be 3-24 characters using lowercase letters, numbers or underscore';
  end if;

  update public.profiles
     set handle = v_handle, updated_at = pg_catalog.now()
   where id = auth.uid();

  if not found then
    insert into public.profiles (id, handle)
    values (auth.uid(), v_handle);
  end if;

  return v_handle;
exception
  when unique_violation then
    raise exception 'That handle is already in use';
end;
$$;

create or replace function public.wallet_get_my_handle()
returns text
language sql
stable
security invoker
set search_path = ''
as $$
  select p.handle
    from public.profiles p
   where p.id = (select auth.uid())
   limit 1;
$$;

create or replace function public.wallet_find_member(p_handle text)
returns table(user_id uuid, display_name text, handle text)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_handle text := lower(btrim(coalesce(p_handle, '')));
begin
  if auth.uid() is null then
    raise exception 'Authentication required';
  end if;
  if v_handle !~ '^[a-z0-9_]{3,24}$' then
    raise exception 'Enter a valid member handle';
  end if;

  return query
    select p.id, coalesce(nullif(btrim(p.full_name), ''), p.handle), p.handle
      from public.profiles p
     where lower(p.handle) = v_handle
       and p.id <> auth.uid()
     limit 1;
end;
$$;

create or replace function public.wallet_get_activity(p_limit integer default 30)
returns table(
  id uuid,
  currency text,
  entry_type text,
  amount numeric,
  reference text,
  description text,
  created_at timestamptz
)
language sql
stable
security invoker
set search_path = ''
as $$
  select l.id, l.currency, l.entry_type, l.amount, l.reference,
         l.description, l.created_at
    from public.wallet_ledger l
   where l.user_id = (select auth.uid())
   order by l.created_at desc
   limit greatest(1, least(coalesce(p_limit, 30), 100));
$$;

revoke all on function public.wallet_set_handle(text) from public, anon;
revoke all on function public.wallet_get_my_handle() from public, anon;
revoke all on function public.wallet_find_member(text) from public, anon;
revoke all on function public.wallet_get_activity(integer) from public, anon;
grant execute on function public.wallet_set_handle(text) to authenticated;
grant execute on function public.wallet_get_my_handle() to authenticated;
grant execute on function public.wallet_find_member(text) to authenticated;
grant execute on function public.wallet_get_activity(integer) to authenticated;
