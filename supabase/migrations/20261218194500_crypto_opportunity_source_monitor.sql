-- Keep daily source reachability checks separate from human verification.
-- A reachable URL never upgrades an opportunity to verified or creates a reward.
create table if not exists public.crypto_opportunity_source_checks (
  id uuid primary key default gen_random_uuid(),
  opportunity_id uuid references public.crypto_opportunities(id) on delete set null,
  source_name text not null check (length(trim(source_name)) between 1 and 120),
  source_url text not null check (source_url ~ '^https://'),
  check_status text not null check (check_status in ('reachable','unreachable','redirected','error')),
  http_status integer check (http_status between 100 and 599),
  final_url text check (final_url is null or final_url ~ '^https://'),
  checked_at timestamptz not null default now(),
  detail text
);
create index if not exists crypto_opportunity_source_checks_url_checked_idx
  on public.crypto_opportunity_source_checks(source_url, checked_at desc);
create index if not exists crypto_opportunity_source_checks_opportunity_checked_idx
  on public.crypto_opportunity_source_checks(opportunity_id, checked_at desc);
alter table public.crypto_opportunity_source_checks enable row level security;
revoke all on public.crypto_opportunity_source_checks from public, anon, authenticated;
grant select on public.crypto_opportunity_source_checks to authenticated;
drop policy if exists "Admins read crypto opportunity source checks" on public.crypto_opportunity_source_checks;
create policy "Admins read crypto opportunity source checks"
  on public.crypto_opportunity_source_checks
  for select to authenticated
  using (public.has_role(auth.uid(), 'admin'));
comment on table public.crypto_opportunity_source_checks is
  'Daily automated HTTP reachability observations only. These checks do not verify reward availability, Rwanda eligibility, token value, mining hashrate, or payout.';
