-- Provider telemetry snapshots are informational only and never credit member balances.
-- Composite uniqueness lets the child row prove that the watcher belongs to the same member.
create unique index if not exists crypto_member_pool_watchers_id_user_uidx
  on public.crypto_member_pool_watchers (id, user_id);

-- Only trusted server-side provider sync may write rows; members can read their own snapshots.
create table if not exists public.crypto_member_pool_snapshots (
  id uuid primary key default gen_random_uuid(),
  watcher_id uuid not null references public.crypto_member_pool_watchers(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  provider text not null default 'f2pool' check (provider = 'f2pool'),
  provider_account_ref text,
  hashrate numeric check (hashrate is null or hashrate >= 0),
  hashrate_unit text,
  active_workers integer check (active_workers is null or active_workers >= 0),
  provider_reported_unpaid_amount numeric check (provider_reported_unpaid_amount is null or provider_reported_unpaid_amount >= 0),
  provider_reported_asset text,
  provider_payout_status text,
  provider_payout_reference text,
  provider_transaction_hash text,
  data_status text not null default 'observed' check (data_status in ('observed', 'verified', 'stale', 'unavailable')),
  source_observed_at timestamptz,
  fetched_at timestamptz not null default now(),
  verification_note text,
  created_at timestamptz not null default now(),
  constraint crypto_member_pool_snapshots_user_watcher_fk
    foreign key (watcher_id, user_id)
    references public.crypto_member_pool_watchers(id, user_id)
    on delete cascade
);

create index if not exists crypto_member_pool_snapshots_user_fetched_idx
  on public.crypto_member_pool_snapshots (user_id, fetched_at desc);
create index if not exists crypto_member_pool_snapshots_watcher_fetched_idx
  on public.crypto_member_pool_snapshots (watcher_id, fetched_at desc);

alter table public.crypto_member_pool_snapshots enable row level security;
revoke all on public.crypto_member_pool_snapshots from anon, authenticated;
grant select on public.crypto_member_pool_snapshots to authenticated;

drop policy if exists "Members read their own pool snapshots" on public.crypto_member_pool_snapshots;
create policy "Members read their own pool snapshots"
  on public.crypto_member_pool_snapshots for select to authenticated
  using (user_id = (select auth.uid()));

revoke all on public.crypto_member_pool_snapshots from public, anon, authenticated;
grant select on public.crypto_member_pool_snapshots to authenticated;
grant all on public.crypto_member_pool_snapshots to service_role;

comment on table public.crypto_member_pool_snapshots is
  'Server-ingested provider telemetry snapshots. Provider-reported unpaid amounts are informational and must never be treated as withdrawable Hub balance or credited to crypto_member_balances.';
comment on column public.crypto_member_pool_snapshots.provider_reported_unpaid_amount is
  'Provider-reported unpaid amount only; not a Hub balance, confirmed payout, or withdrawal entitlement.';
comment on column public.crypto_member_pool_snapshots.data_status is
  'Observed means provider data was fetched but not independently verified; verified means source authenticity and account mapping were checked; stale/unavailable are display states. No status auto-credits rewards.';
