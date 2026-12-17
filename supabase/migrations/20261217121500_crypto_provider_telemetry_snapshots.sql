create table if not exists public.crypto_provider_telemetry (
  id uuid primary key default gen_random_uuid(),
  provider_name text not null check (provider_name in ('viabtc','f2pool','antpool')),
  asset_symbol text not null check (asset_symbol ~ '^[A-Z0-9]{2,12}$'),
  account_label text,
  request_status text not null check (request_status in ('success','partial','failed')),
  observed_at timestamptz not null,
  payload jsonb not null default '{}'::jsonb,
  created_by uuid not null references auth.users(id) on delete restrict,
  created_at timestamptz not null default now()
);
create index if not exists crypto_provider_telemetry_provider_observed_idx
  on public.crypto_provider_telemetry (provider_name, observed_at desc);
create index if not exists crypto_provider_telemetry_created_by_idx
  on public.crypto_provider_telemetry (created_by, observed_at desc);
alter table public.crypto_provider_telemetry enable row level security;
revoke all on public.crypto_provider_telemetry from anon, authenticated;
grant select, insert on public.crypto_provider_telemetry to authenticated;
drop policy if exists "Admins can read provider telemetry" on public.crypto_provider_telemetry;
create policy "Admins can read provider telemetry"
  on public.crypto_provider_telemetry for select to authenticated
  using ((select public.has_role((select auth.uid()), 'admin'::public.app_role)));
drop policy if exists "Admins can append provider telemetry" on public.crypto_provider_telemetry;
create policy "Admins can append provider telemetry"
  on public.crypto_provider_telemetry for insert to authenticated
  with check (
    created_by = (select auth.uid())
    and (select public.has_role((select auth.uid()), 'admin'::public.app_role))
  );
