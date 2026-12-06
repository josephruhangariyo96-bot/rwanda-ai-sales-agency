alter table public.crypto_opportunities
  drop constraint if exists crypto_opportunities_published_asset_kind_check,
  drop constraint if exists crypto_opportunities_prelaunch_identity_check;

alter table public.crypto_opportunities
  add constraint crypto_opportunities_published_asset_kind_check
  check (
    verification_status <> 'verified'
    or coalesce(nullif(trim(reward_asset), ''), nullif(trim(asset_symbol), '')) is null
    or asset_kind <> 'unknown'
  );

alter table public.crypto_opportunities
  add constraint crypto_opportunities_prelaunch_identity_check
  check (
    asset_kind <> 'prelaunch_unknown'
    or asset_identity_status = 'prelaunch'
  );