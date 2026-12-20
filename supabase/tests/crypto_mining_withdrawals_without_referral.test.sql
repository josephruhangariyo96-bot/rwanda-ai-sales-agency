begin;

select plan(13);

select ok(
  (select is_nullable = 'YES' from information_schema.columns
   where table_schema='public' and table_name='crypto_mining_profit_withdrawal_requests'
     and column_name='referrer_user_id'),
  'referrer attribution is optional for a verified mining withdrawal'
);
select ok(
  (select is_nullable = 'NO' from information_schema.columns
   where table_schema='public' and table_name='crypto_mining_profit_withdrawal_requests'
     and column_name='owner_user_id'),
  'platform owner beneficiary remains mandatory'
);
select ok(
  position('v_referrer is null' in lower(pg_get_functiondef('public.crypto_mining_submit_profit_withdrawal(uuid,numeric,text,text,text,uuid)'::regprocedure))) > 0,
  'withdrawal RPC has a no-referrer allocation path'
);
select ok(
  position('0.85' in pg_get_functiondef('public.crypto_mining_submit_profit_withdrawal(uuid,numeric,text,text,text,uuid)'::regprocedure)) > 0
  and position('0.80' in pg_get_functiondef('public.crypto_mining_submit_profit_withdrawal(uuid,numeric,text,text,text,uuid)'::regprocedure)) > 0,
  'member share is 85% without referral and 80% with referral'
);
select ok(
  position('0.05' in pg_get_functiondef('public.crypto_mining_submit_profit_withdrawal(uuid,numeric,text,text,text,uuid)'::regprocedure)) > 0
  and position('0.15' in pg_get_functiondef('public.crypto_mining_submit_profit_withdrawal(uuid,numeric,text,text,text,uuid)'::regprocedure)) > 0,
  'referral and platform shares remain 5% and 15% when applicable'
);
select ok(
  position('if v_referrer is not null then' in lower(pg_get_functiondef('public.crypto_mining_submit_profit_withdrawal(uuid,numeric,text,text,text,uuid)'::regprocedure))) > 0,
  'no referral commission row is created when no referrer exists'
);
select ok(
  position('pg_advisory_xact_lock' in lower(pg_get_functiondef('public.crypto_mining_submit_profit_withdrawal(uuid,numeric,text,text,text,uuid)'::regprocedure))) > 0
  and position('for update' in lower(pg_get_functiondef('public.crypto_mining_submit_profit_withdrawal(uuid,numeric,text,text,text,uuid)'::regprocedure))) > 0,
  'idempotency and settlement row locking are preserved'
);
select ok(
  position('net_profit_usd' in lower(pg_get_functiondef('public.crypto_mining_submit_profit_withdrawal(uuid,numeric,text,text,text,uuid)'::regprocedure))) > 0
  and position('insufficient verified, unallocated mining profit' in lower(pg_get_functiondef('public.crypto_mining_submit_profit_withdrawal(uuid,numeric,text,text,text,uuid)'::regprocedure))) > 0,
  'only verified unallocated net mining profit can be reserved'
);
select ok(
  position('owner_commission_ledger' in lower(pg_get_functiondef('public.crypto_mining_submit_profit_withdrawal(uuid,numeric,text,text,text,uuid)'::regprocedure))) > 0
  and position('1500' in pg_get_functiondef('public.crypto_mining_submit_profit_withdrawal(uuid,numeric,text,text,text,uuid)'::regprocedure)) > 0,
  'platform commission ledger retains the 15% allocation'
);

select ok(
  position('s.verified_at is not null' in lower(pg_get_functiondef('public.crypto_mining_submit_profit_withdrawal(uuid,numeric,text,text,text,uuid)'::regprocedure))) > 0
  and position('s.verified_by is not null' in lower(pg_get_functiondef('public.crypto_mining_submit_profit_withdrawal(uuid,numeric,text,text,text,uuid)'::regprocedure))) > 0,
  'withdrawal allocation explicitly requires verified settlement evidence'
);
select ok(
  position('wallet_ledger' in lower(pg_get_functiondef('public.crypto_mining_submit_profit_withdrawal(uuid,numeric,text,text,text,uuid)'::regprocedure))) = 0,
  'mining withdrawal does not deduct deposits or mutate general wallet principal'
);

select ok(
  position('v_request.referrer_user_id is null' in lower(pg_get_functiondef('public.admin_review_crypto_mining_profit_withdrawal(uuid,text,text,text,text)'::regprocedure))) > 0,
  'admin payout review accepts zero referral rows when the member has no referrer'
);
select ok(
  position('expected no referral commission without a referrer' in lower(pg_get_functiondef('public.admin_review_crypto_mining_profit_withdrawal(uuid,text,text,text,text)'::regprocedure))) > 0,
  'admin payout review still rejects unexpected referral commission rows'
);

select * from finish();
rollback;
