create index if not exists crypto_audit_events_actor_user_id_idx on public.crypto_audit_events(actor_user_id);
create index if not exists crypto_opportunities_created_by_idx on public.crypto_opportunities(created_by);
create index if not exists crypto_opportunities_verified_by_idx on public.crypto_opportunities(verified_by);
create index if not exists crypto_referral_commissions_referred_user_id_idx on public.crypto_referral_commissions(referred_user_id);
create index if not exists crypto_referral_commissions_referrer_user_id_idx on public.crypto_referral_commissions(referrer_user_id);
create index if not exists crypto_referral_commissions_verified_by_idx on public.crypto_referral_commissions(verified_by);
create index if not exists crypto_withdrawal_records_user_id_idx on public.crypto_withdrawal_records(user_id);
