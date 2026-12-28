begin;
select plan(16);

select ok(
  position('paid status is blocked until independent provider verification' in lower(pg_get_functiondef('public.wallet_admin_review_withdrawal(uuid,boolean,text,text)'::regprocedure))) > 0,
  'wallet withdrawal cannot be marked paid from a manual reference'
);
select ok(
  position('withdrawal_refund' in lower(pg_get_functiondef('public.wallet_admin_review_withdrawal(uuid,boolean,text,text)'::regprocedure))) > 0
  and position('status = ''rejected''' in lower(pg_get_functiondef('public.wallet_admin_review_withdrawal(uuid,boolean,text,text)'::regprocedure))) > 0,
  'wallet rejection refund path remains available'
);
select ok(
  position('paid status is blocked until independent chain/provider verification' in lower(pg_get_functiondef('public.admin_update_crypto_withdrawal(uuid,text,text,text)'::regprocedure))) > 0,
  'crypto withdrawal cannot be marked paid from a hash-shaped string'
);
select ok(
  position('reviewing' in lower(pg_get_functiondef('public.admin_update_crypto_withdrawal(uuid,text,text,text)'::regprocedure))) > 0
  and position('rejected' in lower(pg_get_functiondef('public.admin_update_crypto_withdrawal(uuid,text,text,text)'::regprocedure))) > 0,
  'crypto review and rejection paths remain available'
);
select ok(
  position('blocked until independently verified provider evidence' in lower(pg_get_functiondef('public.admin_mark_marketplace_seller_settlement_paid(uuid,text)'::regprocedure))) > 0,
  'marketplace seller settlement cannot be marked paid from a manual reference'
);
select ok(
  position('commission payout is blocked until independent provider verification' in lower(pg_get_functiondef('public.admin_set_owner_commission_status(uuid,text,text,jsonb)'::regprocedure))) > 0,
  'owner commission cannot be marked paid from a manual reference'
);
select ok(
  position('p_status = ''approved''' in lower(pg_get_functiondef('public.admin_set_owner_commission_status(uuid,text,text,jsonb)'::regprocedure))) > 0
  and position('p_status = ''reversed''' in lower(pg_get_functiondef('public.admin_set_owner_commission_status(uuid,text,text,jsonb)'::regprocedure))) > 0,
  'owner commission approve and reverse transitions remain available'
);
select ok(
  position('paid requires independent provider verification' in lower(pg_get_functiondef('public.admin_review_crypto_mining_profit_withdrawal(uuid,text,text,text,text)'::regprocedure))) > 0,
  'mining withdrawal paid decision is rejected'
);
select ok(
  position('update public.crypto_referral_commissions' in lower(pg_get_functiondef('public.admin_review_crypto_mining_profit_withdrawal(uuid,text,text,text,text)'::regprocedure))) = 0,
  'mining withdrawal review cannot mutate settlement-time referral commissions'
);
select ok(
  position('update public.owner_commission_ledger' in lower(pg_get_functiondef('public.admin_review_crypto_mining_profit_withdrawal(uuid,text,text,text,text)'::regprocedure))) = 0,
  'mining withdrawal review cannot mutate settlement-time owner commissions'
);
select ok(
  position('for update' in lower(pg_get_functiondef('public.wallet_admin_review_withdrawal(uuid,boolean,text,text)'::regprocedure))) > 0
  and position('for update' in lower(pg_get_functiondef('public.admin_update_crypto_withdrawal(uuid,text,text,text)'::regprocedure))) > 0
  and position('for update' in lower(pg_get_functiondef('public.admin_review_crypto_mining_profit_withdrawal(uuid,text,text,text,text)'::regprocedure))) > 0,
  'mutable withdrawal review paths lock their request rows'
);
select ok(
  position('set search_path to ''''' in lower(pg_get_functiondef('public.admin_set_owner_commission_status(uuid,text,text,jsonb)'::regprocedure))) > 0,
  'privileged commission RPC pins an empty search_path'
);

select ok(
  position('referral commission payout is blocked until independent provider verification' in lower(pg_get_functiondef('public.admin_update_referral_commission(uuid,text,text)'::regprocedure))) > 0,
  'referral commission cannot be marked paid from a manual reference'
);


select ok(
  position('p_decision = ''paid''' in lower(pg_get_functiondef('public.admin_review_crypto_mining_profit_withdrawal(uuid,text,text,text,text)'::regprocedure))) = 0,
  'final mining withdrawal review definition has no manual paid transition'
);
select ok(
  position('s.member_profit_usd' in lower(pg_get_functiondef('public.crypto_mining_submit_profit_withdrawal(uuid,numeric,text,text,text,uuid)'::regprocedure))) > 0
  and position('v_settlement.member_profit_usd' in lower(pg_get_functiondef('public.crypto_mining_submit_profit_withdrawal(uuid,numeric,text,text,text,uuid)'::regprocedure))) > 0
  and position('v_settlement.net_profit_usd' in lower(pg_get_functiondef('public.crypto_mining_submit_profit_withdrawal(uuid,numeric,text,text,text,uuid)'::regprocedure))) = 0,
  'mining withdrawal reserves only persisted member_profit_usd, never gross net profit'
);
select ok(
  position('v_member_amount := p_source_profit_usd' in lower(pg_get_functiondef('public.crypto_mining_submit_profit_withdrawal(uuid,numeric,text,text,text,uuid)'::regprocedure))) > 0
  and position('0.05' in pg_get_functiondef('public.crypto_mining_submit_profit_withdrawal(uuid,numeric,text,text,text,uuid)'::regprocedure)) = 0
  and position('0.15' in pg_get_functiondef('public.crypto_mining_submit_profit_withdrawal(uuid,numeric,text,text,text,uuid)'::regprocedure)) = 0,
  'withdrawal treats the supplied amount as member-owned share and does not recalculate commissions'
);

select * from finish();
rollback;
