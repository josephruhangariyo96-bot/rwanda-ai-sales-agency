alter table public.crypto_opportunities
  add column if not exists asset_kind text not null default 'unknown',
  add column if not exists asset_symbol text,
  add column if not exists asset_network text,
  add column if not exists asset_contract_address text,
  add column if not exists asset_explorer_url text,
  add column if not exists market_listing_url text,
  add column if not exists asset_identity_status text not null default 'unverified';

alter table public.crypto_opportunities
  add constraint crypto_opportunities_asset_kind_check
  check (asset_kind in ('native_coin','token','points','prelaunch_unknown','unknown'));

alter table public.crypto_opportunities
  add constraint crypto_opportunities_asset_identity_status_check
  check (asset_identity_status in ('unverified','verified','prelaunch','not_applicable'));

alter table public.crypto_opportunities
  add constraint crypto_opportunities_verified_asset_identity_check
  check (
    asset_identity_status <> 'verified'
    or (
      asset_kind = 'native_coin'
      and nullif(trim(asset_network), '') is not null
      and asset_explorer_url ~ '^https://'
    )
    or (
      asset_kind = 'token'
      and nullif(trim(asset_network), '') is not null
      and nullif(trim(asset_contract_address), '') is not null
      and asset_explorer_url ~ '^https://'
    )
    or (
      asset_kind = 'points'
      and nullif(trim(asset_symbol), '') is not null
    )
  );

create index if not exists crypto_opportunities_asset_identity_idx
  on public.crypto_opportunities(asset_identity_status, asset_kind, asset_symbol);
