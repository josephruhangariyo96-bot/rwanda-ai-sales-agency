begin;
select plan(13);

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
  position('p_decision not in (''approve'', ''reject'')' in lower(pg_get_functiondef('public.admin_review_crypto_mining_profit_withdrawal(uuid,text,text,text,text)'::regprocedure))) > 0,
  'mining withdrawal paid decision is rejected'
);
select ok(
  position('if p_decision = ''reject'' then' in lower(pg_get_functiondef('public.admin_review_crypto_mining_profit_withdrawal(uuid,text,text,text,text)'::regprocedure))) > 0
  and position('source_provider = ''crypto_harvest_hub_withdrawal''' in lower(pg_get_functiondef('public.admin_review_crypto_mining_profit_withdrawal(uuid,text,text,text,text)'::regprocedure))) > 0
  and position('status in (''pending'', ''approved'')' in lower(pg_get_functiondef('public.admin_review_crypto_mining_profit_withdrawal(uuid,text,text,text,text)'::regprocedure))) > 0,
  'mining rejection reverses only the pending or approved referral commission linked to its request'
);
select ok(
  position('if p_decision = ''reject'' then' in lower(pg_get_functiondef('public.admin_review_crypto_mining_profit_withdrawal(uuid,text,text,text,text)'::regprocedure))) > 0
  and position('source_table = ''crypto_mining_profit_withdrawal_requests''' in lower(pg_get_functiondef('public.admin_review_crypto_mining_profit_withdrawal(uuid,text,text,text,text)'::regprocedure))) > 0
  and position('source_id = v_request.id' in lower(pg_get_functiondef('public.admin_review_crypto_mining_profit_withdrawal(uuid,text,text,text,text)'::regprocedure))) > 0,
  'mining rejection reverses only the owner commission linked to its request'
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

select * from finish();
rollback;
