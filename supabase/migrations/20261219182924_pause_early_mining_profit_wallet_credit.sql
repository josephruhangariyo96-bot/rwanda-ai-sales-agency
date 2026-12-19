-- Stop the legacy settlement-time 20%/80% postings.
-- Crypto Harvest Hub commissions are assessed only when verified, settled,
-- withdrawable mining profit is withdrawn: 5% valid referrer + 15% platform
-- + 80% member. This migration preserves settlement evidence but does not
-- allocate funds or change existing wallet/commission history.
drop trigger if exists crypto_mining_profit_owner_commission
  on public.crypto_mining_profit_settlements;

-- The trigger function is retained for historical compatibility, but must
-- not be callable directly by API roles while the withdrawal allocator is
-- being implemented and transaction-tested.
revoke all on function public.capture_crypto_mining_profit_owner_commission()
  from public, anon, authenticated;

comment on function public.admin_record_crypto_mining_profit_settlement(
  uuid, text, numeric, numeric, text
) is
  'Admin-only recording of provider-evidenced realized mining profit. Records settlement evidence only; it does not credit member wallets or owner commissions. Crypto Harvest Hub 5% referral + 15% platform + 80% member allocation is performed only by the separately tested withdrawal transaction.';
