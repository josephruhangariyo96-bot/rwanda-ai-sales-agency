-- Durable queue for a future permission-1-only F2Pool collector.
-- The global kill switch defaults OFF. Queue records contain IDs only, never bearer URLs.
create table if not exists public.crypto_pool_collector_control (
  singleton boolean primary key default true check (singleton),
  enabled boolean not null default false,
  updated_at timestamptz not null default now(),
  updated_by uuid references auth.users(id) on delete set null
);
insert into public.crypto_pool_collector_control (singleton, enabled)
values (true, false) on conflict (singleton) do nothing;

create table if not exists public.crypto_pool_telemetry_jobs (
  id uuid primary key default gen_random_uuid(),
  watcher_id uuid not null,
  user_id uuid not null references auth.users(id) on delete cascade,
  scheduled_slot timestamptz not null,
  status text not null default 'pending'
    check (status in ('pending', 'processing', 'completed', 'failed', 'cancelled')),
  attempt_count integer not null default 0 check (attempt_count >= 0 and attempt_count <= 10),
  next_attempt_at timestamptz not null default now(),
  lease_until timestamptz,
  last_error_code text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint crypto_pool_telemetry_jobs_watcher_owner_fk
    foreign key (watcher_id, user_id)
    references public.crypto_member_pool_watchers(id, user_id) on delete cascade,
  constraint crypto_pool_telemetry_jobs_slot_unique unique (watcher_id, scheduled_slot)
);
create index if not exists crypto_pool_telemetry_jobs_pending_idx
  on public.crypto_pool_telemetry_jobs (next_attempt_at asc, created_at asc)
  where status = 'pending';

alter table public.crypto_pool_collector_control enable row level security;
alter table public.crypto_pool_telemetry_jobs enable row level security;
revoke all on public.crypto_pool_collector_control from public, anon, authenticated;
revoke all on public.crypto_pool_telemetry_jobs from public, anon, authenticated;
grant all on public.crypto_pool_collector_control to service_role;
grant all on public.crypto_pool_telemetry_jobs to service_role;

comment on table public.crypto_pool_collector_control is
  'Server-only global kill switch for the future F2Pool telemetry collector. enabled defaults false.';
comment on table public.crypto_pool_telemetry_jobs is
  'Server-only durable collection queue. Contains watcher/user IDs only; never store watcher bearer URLs, provider tokens, balances, or payout data.';
comment on column public.crypto_pool_telemetry_jobs.scheduled_slot is
  'UTC 30-minute scheduling bucket used for idempotent enqueueing.';
