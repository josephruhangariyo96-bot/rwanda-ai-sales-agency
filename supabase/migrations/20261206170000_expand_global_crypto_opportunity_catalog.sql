alter table public.crypto_opportunities
  drop constraint if exists crypto_opportunities_category_check;

alter table public.crypto_opportunities
  add constraint crypto_opportunities_category_check
  check (category = any (array[
    'pow_mining','cloud_mining','staking','node','airdrop','testnet',
    'faucet','learn_earn','prelaunch','other'
  ]::text[]));

alter table public.crypto_opportunities
  add column if not exists access_model text not null default 'varies',
  add column if not exists reward_asset text,
  add column if not exists reward_details text,
  add column if not exists supported_devices text,
  add column if not exists last_verified_at timestamptz;

alter table public.crypto_opportunities
  add constraint crypto_opportunities_access_model_check
  check (access_model in ('free', 'paid', 'hardware', 'varies'));

create index if not exists crypto_opportunities_category_status_idx
  on public.crypto_opportunities(category, verification_status, created_at desc);

create index if not exists crypto_opportunities_last_verified_idx
  on public.crypto_opportunities(last_verified_at desc);
