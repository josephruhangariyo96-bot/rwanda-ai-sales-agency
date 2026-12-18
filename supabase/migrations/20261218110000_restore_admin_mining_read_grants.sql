-- Restore table privileges required by the authenticated mining-admin read path.
-- RLS remains enabled; existing owner/admin policies continue to control visible rows.
grant select, update on table public.crypto_mining_contract_payments to authenticated;
grant select on table public.crypto_referral_attributions, public.crypto_referral_codes to authenticated;
