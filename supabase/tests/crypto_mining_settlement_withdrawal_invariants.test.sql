begin;

select plan(11);

select ok(
  position(
    'select s.id,s.member_profit_usd'
    in lower(pg_get_functiondef(
      'public.crypto_mining_submit_profit_withdrawal(uuid,numeric,text,text,text,uuid)'::regprocedure
    ))
  ) > 0,
  'withdrawal allocator reads the persisted member allocation, never gross provider net profit'
);

select ok(
  position(
    'v_settlement.member_profit_usd - v_reserved'
    in lower(pg_get_functiondef(
      'public.crypto_mining_submit_profit_withdrawal(uuid,numeric,text,text,text,uuid)'::regprocedure
    ))
  ) > 0,
  'withdrawal availability subtracts active reservations from the member share only'
);

select ok(
  position('insert into public.owner_commission_ledger' in lower(pg_get_functiondef(
    'public.crypto_mining_submit_profit_withdrawal(uuid,numeric,text,text,text,uuid)'::regprocedure
  ))) = 0
  and position('insert into public.crypto_referral_commissions' in lower(pg_get_functiondef(
    'public.crypto_mining_submit_profit_withdrawal(uuid,numeric,text,text,text,uuid)'::regprocedure
  ))) = 0,
  'withdrawal requests cannot create a second owner or referral commission'
);

select ok(
  position('update public.owner_commission_ledger' in lower(pg_get_functiondef(
    'public.crypto_mining_submit_profit_withdrawal(uuid,numeric,text,text,text,uuid)'::regprocedure
  ))) = 0
  and position('update public.crypto_referral_commissions' in lower(pg_get_functiondef(
    'public.crypto_mining_submit_profit_withdrawal(uuid,numeric,text,text,text,uuid)'::regprocedure
  ))) = 0,
  'withdrawal requests cannot mutate settlement-time commission ledgers'
);

select ok(
  position('p_source_profit_usd,0,0,p_source_profit_usd' in lower(pg_get_functiondef(
    'public.crypto_mining_submit_profit_withdrawal(uuid,numeric,text,text,text,uuid)'::regprocedure
  ))) > 0,
  'withdrawal row records the already-allocated member amount without new commission deductions'
);

select ok(
  position('v_expected_owner := round(new.net_profit_usd * 0.20, 8)' in lower(pg_get_functiondef(
    'public.capture_crypto_mining_profit_owner_commission()'::regprocedure
  ))) > 0
  and position('v_expected_owner := round(new.net_profit_usd * 0.15, 8)' in lower(pg_get_functiondef(
    'public.capture_crypto_mining_profit_owner_commission()'::regprocedure
  ))) > 0
  and position('v_expected_referral := round(new.net_profit_usd * 0.05, 8)' in lower(pg_get_functiondef(
    'public.capture_crypto_mining_profit_owner_commission()'::regprocedure
  ))) > 0,
  'verified settlement trigger is the sole location for 20/80 and 15/5/80 commission allocation'
);

select ok(
  (select is_nullable = 'YES' from information_schema.columns
   where table_schema='public' and table_name='crypto_mining_profit_withdrawal_requests'
     and column_name='referrer_user_id'),
  'withdrawal requests support members without a referrer'
);

select ok(
  position('manual payout confirmation is disabled' in lower(pg_get_functiondef(
    'public.admin_review_crypto_mining_profit_withdrawal(uuid,text,text,text,text)'::regprocedure
  ))) > 0,
  'manual payout confirmation remains fail-closed until authenticated provider or chain evidence exists'
);

select ok(
  position('insert into public.wallet_ledger' in lower(pg_get_functiondef(
    'public.capture_crypto_mining_profit_owner_commission()'::regprocedure
  ))) = 0,
  'settlement trigger does not duplicate-credit the general wallet ledger'
);

select ok(
  (
    select
      position('greatest(' in lower(view_definition)) > 0
      and position('settled_member_profit_usd' in lower(view_definition)) > 0
      and position('reserved_member_profit_usd' in lower(view_definition)) > 0
      and position('available_member_profit_usd' in lower(view_definition)) > 0
      and position('coalesce(' in lower(view_definition)) > 0
    from information_schema.views
    where table_schema='public'
      and table_name='crypto_mining_member_profit_balances'
  ),
  'member mining balance exposes settled profit less active withdrawal reservations'
);

select ok(
  (
    select
      position('pending' in lower(view_definition)) > 0
      and position('approved' in lower(view_definition)) > 0
      and position('paid' in lower(view_definition)) > 0
      and position('reserved_member_profit_usd' in lower(view_definition)) > 0
    from information_schema.views
    where table_schema='public'
      and table_name='crypto_mining_member_profit_balances'
  ),
  'pending, approved and paid withdrawals remain reserved against double spending'
);

select * from finish();
rollback;
