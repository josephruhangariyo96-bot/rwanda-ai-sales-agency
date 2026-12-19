-- Membership and contract purchase principal is not commissionable revenue.
-- New mining contract offers carry no upfront platform fee. Preserve historical
-- 20% snapshots/ledger rows as historical data, but do not apply them to new
-- offers or new requests.
alter table public.crypto_mining_contracts
  alter column platform_fee_bps set default 0;
alter table public.crypto_mining_contracts
  drop constraint if exists crypto_mining_contracts_platform_fee_bps_check;
alter table public.crypto_mining_contracts
  add constraint crypto_mining_contracts_platform_fee_bps_check
  check (platform_fee_bps in (0, 2000));

alter table public.crypto_mining_purchase_requests
  alter column platform_fee_bps_snapshot set default 0;
alter table public.crypto_mining_purchase_requests
  drop constraint if exists crypto_mining_purchase_requests_platform_fee_bps_snapshot_check;
alter table public.crypto_mining_purchase_requests
  add constraint crypto_mining_purchase_requests_platform_fee_bps_snapshot_check
  check (platform_fee_bps_snapshot in (0, 2000));

-- Retain the legacy revenue table for auditable historical records; new rows
-- may not impose a purchase fee. Zero-fee rows have 0 platform revenue and
-- the full gross receipt as provider settlement.
alter table public.crypto_mining_platform_revenue
  alter column platform_fee_bps set default 0;
alter table public.crypto_mining_platform_revenue
  drop constraint if exists crypto_mining_platform_revenue_platform_fee_bps_check;
alter table public.crypto_mining_platform_revenue
  add constraint crypto_mining_platform_revenue_platform_fee_bps_check
  check (platform_fee_bps in (0, 2000));

-- Remove only the membership-purchase commission trigger. Keep the separate
-- membership activation trigger, so verified payments still activate access.
drop trigger if exists payment_request_capture_owner_commission
  on public.payment_requests;
revoke all on function public.capture_verified_membership_owner_commission()
  from public, anon, authenticated;

comment on function public.capture_verified_membership_owner_commission() is
  'Retired trigger function. Membership payments activate access but are not commissionable revenue; owner commissions are recorded only from explicitly eligible verified revenue events.';
