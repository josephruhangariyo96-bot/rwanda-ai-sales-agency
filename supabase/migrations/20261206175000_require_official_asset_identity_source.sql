alter table public.crypto_opportunities
  add column if not exists asset_official_reference_url text;

alter table public.crypto_opportunities
  drop constraint if exists crypto_opportunities_verified_asset_identity_check;

alter table public.crypto_opportunities
  add constraint crypto_opportunities_verified_asset_identity_check
  check (
    asset_identity_status <> 'verified'
    or (
      asset_kind = 'native_coin'
      and nullif(trim(asset_symbol), '') is not null
      and nullif(trim(asset_network), '') is not null
      and asset_official_reference_url is not null
      and asset_official_reference_url ~ '^https://'
      and asset_explorer_url is not null
      and asset_explorer_url ~ '^https://'
    )
    or (
      asset_kind = 'token'
      and nullif(trim(asset_symbol), '') is not null
      and nullif(trim(asset_network), '') is not null
      and nullif(trim(asset_contract_address), '') is not null
      and asset_official_reference_url is not null
      and asset_official_reference_url ~ '^https://'
      and asset_explorer_url is not null
      and asset_explorer_url ~ '^https://'
    )
    or (
      asset_kind = 'points'
      and nullif(trim(asset_symbol), '') is not null
    )
  );