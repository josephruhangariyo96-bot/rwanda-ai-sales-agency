create table if not exists public.member_memberships (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete restrict,
  payment_request_id uuid not null references public.payment_requests(id) on delete restrict,
  plan_slug text not null references public.pricing_plans(slug) on update cascade on delete restrict,
  status text not null default 'active' check (status in ('active','expired','cancelled')),
  started_at timestamptz not null,
  expires_at timestamptz not null,
  created_at timestamptz not null default now(),
  constraint member_memberships_valid_period check (expires_at > started_at),
  constraint member_memberships_payment_unique unique (payment_request_id)
);

create index if not exists member_memberships_user_expiry_idx
  on public.member_memberships(user_id, status, expires_at desc);

alter table public.member_memberships enable row level security;
drop policy if exists member_memberships_read_own_or_admin on public.member_memberships;
create policy member_memberships_read_own_or_admin
on public.member_memberships
for select to authenticated
using (
  user_id = (select auth.uid())
  or public.has_role((select auth.uid()), 'admin'::public.app_role)
);

revoke all on public.member_memberships from anon, authenticated;
grant select on public.member_memberships to authenticated;

create or replace function private.attach_membership_from_verified_payment()
returns trigger
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_user_id uuid;
  v_start timestamptz;
begin
  if new.status <> 'verified'
     or old.status = 'verified'
     or not exists (
       select 1 from public.pricing_plans p
       where p.slug = new.plan and p.billing = 'monthly' and p.active = true
     ) then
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
  values (v_user_id, new.id, new.plan, 'active', v_start, v_start + interval '30 days')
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
    select pr.id, pr.plan
    from public.payment_requests pr
    join public.pricing_plans pp on pp.slug = pr.plan
    where lower(pr.email) = lower(new.email)
      and pr.status = 'verified'
      and pr.user_id is null
      and pp.billing = 'monthly'
      and pp.active = true
    order by pr.verified_at nulls last, pr.created_at
  loop
    select greatest(coalesce(max(m.expires_at), now()), now())
      into v_start
    from public.member_memberships m
    where m.user_id = new.id and m.status = 'active';

    insert into public.member_memberships (
      user_id, payment_request_id, plan_slug, status, started_at, expires_at
    )
    values (new.id, v_payment.id, v_payment.plan, 'active', v_start, v_start + interval '30 days')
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
