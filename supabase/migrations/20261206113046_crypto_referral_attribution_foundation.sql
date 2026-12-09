
create table if not exists public.crypto_referral_codes (
  user_id uuid primary key references auth.users(id) on delete cascade,
  referral_code text not null unique,
  created_at timestamptz not null default now()
);
create table if not exists public.crypto_referral_attributions (
  referred_user_id uuid primary key references auth.users(id) on delete cascade,
  referrer_user_id uuid not null references auth.users(id) on delete cascade,
  referral_code text not null,
  created_at timestamptz not null default now(),
  constraint crypto_referral_no_self_referral check (referred_user_id <> referrer_user_id)
);
create index if not exists crypto_referral_attributions_referrer_idx
  on public.crypto_referral_attributions(referrer_user_id, created_at desc);

alter table public.crypto_referral_codes enable row level security;
alter table public.crypto_referral_attributions enable row level security;

drop policy if exists "Users read own referral code" on public.crypto_referral_codes;
create policy "Users read own referral code"
  on public.crypto_referral_codes for select to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "Users read own referral attribution" on public.crypto_referral_attributions;
create policy "Users read own referral attribution"
  on public.crypto_referral_attributions for select to authenticated
  using ((select auth.uid()) = referred_user_id);

create or replace function public.ensure_crypto_referral_code(p_user_id uuid)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_code text;
begin
  select referral_code into v_code
  from public.crypto_referral_codes
  where user_id = p_user_id;
  if v_code is not null then return v_code; end if;

  loop
    v_code := upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 10));
    begin
      insert into public.crypto_referral_codes(user_id, referral_code)
      values (p_user_id, v_code)
      on conflict (user_id) do nothing;
      exit;
    exception when unique_violation then
      -- Retry only if the randomly generated code collided.
    end;
  end loop;

  select referral_code into v_code
  from public.crypto_referral_codes
  where user_id = p_user_id;
  return v_code;
end;
$$;

create or replace function public.handle_new_crypto_referral_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_code text;
  v_referrer uuid;
begin
  perform public.ensure_crypto_referral_code(new.id);
  v_code := upper(trim(coalesce(new.raw_user_meta_data ->> 'referral_code', '')));
  if v_code <> '' then
    select user_id into v_referrer
    from public.crypto_referral_codes
    where referral_code = v_code;
    if v_referrer is not null and v_referrer <> new.id then
      insert into public.crypto_referral_attributions(referred_user_id, referrer_user_id, referral_code)
      values (new.id, v_referrer, v_code)
      on conflict (referred_user_id) do nothing;
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created_crypto_referral on auth.users;
create trigger on_auth_user_created_crypto_referral
  after insert on auth.users
  for each row execute function public.handle_new_crypto_referral_user();

do $$
declare r record;
begin
  for r in select id from auth.users loop
    perform public.ensure_crypto_referral_code(r.id);
  end loop;
end;
$$;

revoke all on function public.ensure_crypto_referral_code(uuid) from public, anon, authenticated;
revoke all on function public.handle_new_crypto_referral_user() from public, anon, authenticated;
