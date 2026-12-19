-- Restore mining membership plan metadata before the terms foreign key is seeded.
-- Values match the verified production pricing_plans rows; existing rows are never overwritten.
insert into public.pricing_plans (slug, price_usd, billing, sort_order, active)
values
  ('mining_starter', 25.00, 'one_time', 10, true),
  ('mining_professional', 50.00, 'one_time', 11, true),
  ('mining_monthly', 100.00, 'monthly', 12, true)
on conflict (slug) do nothing;

-- Recreate the production mining membership terms table in clean migration replays.
-- Keep the table definition aligned with the verified production schema.
create table if not exists public.crypto_mining_membership_terms (
  plan_slug text primary key
    references public.pricing_plans(slug)
    on update cascade
    on delete restrict,
  duration_days integer not null
    constraint crypto_mining_membership_terms_duration_days_check
    check (duration_days >= 1 and duration_days <= 365),
  mining_access boolean not null default true,
  updated_at timestamptz not null default now()
);

alter table public.crypto_mining_membership_terms enable row level security;

drop policy if exists crypto_mining_membership_terms_read_active
  on public.crypto_mining_membership_terms;

create policy crypto_mining_membership_terms_read_active
  on public.crypto_mining_membership_terms
  for select
  to authenticated
  using (
    mining_access = true
    and exists (
      select 1
      from public.pricing_plans p
      where p.slug = crypto_mining_membership_terms.plan_slug
        and p.active = true
    )
  );

revoke all on table public.crypto_mining_membership_terms from anon, authenticated;
grant select on table public.crypto_mining_membership_terms to authenticated;
grant all on table public.crypto_mining_membership_terms to service_role;

-- Restore only the verified plan terms; no balances, commissions or revenue are created.
insert into public.crypto_mining_membership_terms
  (plan_slug, duration_days, mining_access)
values
  ('mining_starter', 30, true),
  ('mining_monthly', 30, true),
  ('mining_professional', 30, true)
on conflict (plan_slug) do update
set duration_days = excluded.duration_days,
    mining_access = excluded.mining_access,
    updated_at = now();
