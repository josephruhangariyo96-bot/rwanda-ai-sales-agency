-- Separate Crypto Harvest Hub membership tiers from the agency's service packages.
-- Payment verification remains manual; memberships activate only after verified payment.
-- Keep the pre-existing 30-day agency monthly membership behavior intact.
insert into public.pricing_plans (slug, price_usd, billing, sort_order, active)
values
  ('mining_starter', 25, 'one_time', 10, true),
  ('mining_professional', 50, 'one_time', 11, true),
  ('mining_monthly', 100, 'monthly', 12, true)
on conflict (slug) do update
set price_usd = excluded.price_usd,
    billing = excluded.billing,
    sort_order = excluded.sort_order,
    active = true,
    updated_at = now();

create table if not exists public.crypto_mining_membership_terms (
  plan_slug text primary key references public.pricing_plans(slug) on update cascade on delete restrict,
  duration_days integer not null check (duration_days between 1 and 365),
  mining_access boolean not null default true,
  updated_at timestamptz not null default now()
);

alter table public.crypto_mining_membership_terms enable row level security;
revoke all on public.crypto_mining_membership_terms from anon, authenticated;
grant select on public.crypto_mining_membership_terms to authenticated;

drop policy if exists crypto_mining_membership_terms_read_active on public.crypto_mining_membership_terms;
create policy crypto_mining_membership_terms_read_active
on public.crypto_mining_membership_terms
for select to authenticated
using (
  mining_access = true
  and exists (
    select 1 from public.pricing_plans p
    where p.slug = crypto_mining_membership_terms.plan_slug and p.active = true
  )
);

insert into public.crypto_mining_membership_terms (plan_slug, duration_days, mining_access)
values
  ('mining_starter', 30, true),
  ('mining_professional', 90, true),
  ('mining_monthly', 30, true)
on conflict (plan_slug) do update
set duration_days = excluded.duration_days,
    mining_access = excluded.mining_access,
    updated_at = now();

create or replace function private.attach_membership_from_verified_payment()
returns trigger
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_user_id uuid;
  v_start timestamptz;
  v_duration_days integer;
begin
  if new.status <> 'verified' or old.status = 'verified' then
    return new;
  end if;

  -- Mining plans use their configured duration. Existing agency monthly plans
  -- retain their original 30-day membership activation.
  select case
    when t.plan_slug is not null and t.mining_access = true then t.duration_days
    when t.plan_slug is null and p.billing = 'monthly' then 30
    else null
  end
  into v_duration_days
  from public.pricing_plans p
  left join public.crypto_mining_membership_terms t on t.plan_slug = p.slug
  where p.slug = new.plan and p.active = true;

  if v_duration_days is null then
    return new;
  end if;

  select u.id into v_user_id
  from auth.users u
  where lower(u.email) = lower(new.email)
  order by u.created_at
  limit 1;

  if v_user_id is null then
    return new;
  end if;

  select greatest(coalesce(max(m.expires_at), now()), now())
    into v_start
  from public.member_memberships m
  where m.user_id = v_user_id and m.status = 'active';

  insert into public.member_memberships (
    user_id, payment_request_id, plan_slug, status, started_at, expires_at
  )
  values (
    v_user_id, new.id, new.plan, 'active', v_start,
    v_start + make_interval(days => v_duration_days)
  )
  on conflict (payment_request_id) do nothing;

  update public.payment_requests set user_id = v_user_id
  where id = new.id and user_id is null;
  return new;
end;
$function$;

create or replace function private.attach_verified_membership_on_signup()
returns trigger
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_payment record;
  v_start timestamptz;
begin
  if new.email is null then return new; end if;

  for v_payment in
    select
      pr.id,
      pr.plan,
      case
        when t.plan_slug is not null and t.mining_access = true then t.duration_days
        when t.plan_slug is null and pp.billing = 'monthly' then 30
        else null
      end as duration_days
    from public.payment_requests pr
    join public.pricing_plans pp on pp.slug = pr.plan and pp.active = true
    left join public.crypto_mining_membership_terms t on t.plan_slug = pp.slug
    where lower(pr.email) = lower(new.email)
      and pr.status = 'verified'
      and pr.user_id is null
      and (
        (t.plan_slug is not null and t.mining_access = true)
        or (t.plan_slug is null and pp.billing = 'monthly')
      )
    order by pr.verified_at nulls last, pr.created_at
  loop
    select greatest(coalesce(max(m.expires_at), now()), now())
      into v_start
    from public.member_memberships m
    where m.user_id = new.id and m.status = 'active';

    insert into public.member_memberships (
      user_id, payment_request_id, plan_slug, status, started_at, expires_at
    )
    values (
      new.id, v_payment.id, v_payment.plan, 'active', v_start,
      v_start + make_interval(days => v_payment.duration_days)
    )
    on conflict (payment_request_id) do nothing;

    update public.payment_requests set user_id = new.id
    where id = v_payment.id and user_id is null;
  end loop;
  return new;
end;
$function$;

revoke all on function private.attach_membership_from_verified_payment() from public, anon, authenticated;
revoke all on function private.attach_verified_membership_on_signup() from public, anon, authenticated;

drop trigger if exists payment_request_activate_monthly_membership on public.payment_requests;
create trigger payment_request_activate_monthly_membership
after update of status on public.payment_requests
for each row execute function private.attach_membership_from_verified_payment();

drop trigger if exists auth_user_attach_verified_membership on auth.users;
create trigger auth_user_attach_verified_membership
after insert on auth.users
for each row execute function private.attach_verified_membership_on_signup();
