create table if not exists public.crypto_market_assets (
  id uuid primary key default gen_random_uuid(),
  coingecko_id text not null unique,
  name text not null,
  symbol text not null,
  image_url text,
  current_price_usd numeric,
  market_cap_usd numeric,
  market_cap_rank integer,
  price_change_percentage_24h numeric,
  total_volume_usd numeric,
  market_source_url text not null default 'https://www.coingecko.com/',
  ai_summary text,
  ai_model text,
  last_ai_generated_at timestamptz,
  last_market_synced_at timestamptz not null default now(),
  is_listed boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists crypto_market_assets_rank_idx
  on public.crypto_market_assets (market_cap_rank asc)
  where is_listed = true;
create index if not exists crypto_market_assets_ai_due_idx
  on public.crypto_market_assets (last_ai_generated_at asc nulls first)
  where is_listed = true;

alter table public.crypto_market_assets enable row level security;
revoke all on public.crypto_market_assets from anon, authenticated;
grant select on public.crypto_market_assets to anon, authenticated;
drop policy if exists "Public can read listed crypto market assets" on public.crypto_market_assets;
create policy "Public can read listed crypto market assets"
  on public.crypto_market_assets for select to anon, authenticated
  using (is_listed = true);

create table if not exists public.crypto_ai_generation_runs (
  id uuid primary key default gen_random_uuid(),
  task_name text not null,
  status text not null check (status in ('running','completed','partial','failed')),
  model text,
  assets_synced integer not null default 0,
  summaries_generated integer not null default 0,
  error_message text,
  started_at timestamptz not null default now(),
  finished_at timestamptz
);
create index if not exists crypto_ai_generation_runs_started_idx
  on public.crypto_ai_generation_runs (started_at desc);

alter table public.crypto_ai_generation_runs enable row level security;
revoke all on public.crypto_ai_generation_runs from anon, authenticated;
grant select on public.crypto_ai_generation_runs to authenticated;
drop policy if exists "Crypto admins can inspect AI generation runs" on public.crypto_ai_generation_runs;
create policy "Crypto admins can inspect AI generation runs"
  on public.crypto_ai_generation_runs for select to authenticated
  using (public.has_role((select auth.uid()), 'admin'));

comment on table public.crypto_market_assets is
  'CoinGecko market metadata for real listed crypto assets. This table does not imply mining eligibility, rewards, or investment safety.';
comment on column public.crypto_market_assets.ai_summary is
  'AI-generated educational summary grounded only in stored CoinGecko market metadata; not a mining claim or investment recommendation.';
