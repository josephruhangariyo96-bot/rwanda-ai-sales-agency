begin;
select plan(5);

-- Commissions belong to the independently authenticated realized-profit settlement,
-- not to a later member withdrawal request.
select ok(
  position('insert into public.crypto_referral_commissions' in lower(pg_get_functiondef('public.crypto_mining_submit_profit_withdrawal(uuid,numeric,text,text,text,uuid)'::regprocedure))) = 0,
  'member withdrawal must not create referral commissions'
);
select ok(
  position('insert into public.owner_commission_ledger' in lower(pg_get_functiondef('public.crypto_mining_submit_profit_withdrawal(uuid,numeric,text,text,text,uuid)'::regprocedure))) = 0,
  'member withdrawal must not create owner commissions'
);
select ok(
  position('update public.crypto_referral_commissions' in lower(pg_get_functiondef('public.admin_review_crypto_mining_profit_withdrawal(uuid,text,text,text,text)'::regprocedure))) = 0,
  'rejecting a member withdrawal must not reverse settled referral commissions'
);
select ok(
  position('update public.owner_commission_ledger' in lower(pg_get_functiondef('public.admin_review_crypto_mining_profit_withdrawal(uuid,text,text,text,text)'::regprocedure))) = 0,
  'rejecting a member withdrawal must not reverse settled owner commissions'
);
select ok(
  position('crypto_mining_profit_withdrawal_allocations' in lower(pg_get_functiondef('public.crypto_mining_submit_profit_withdrawal(uuid,numeric,text,text,text,uuid)'::regprocedure))) > 0
  and position('for update' in lower(pg_get_functiondef('public.crypto_mining_submit_profit_withdrawal(uuid,numeric,text,text,text,uuid)'::regprocedure))) > 0,
  'withdrawal must reserve only previously verified, unallocated settlement profit under row locks'
);

select * from finish();
rollback;
