-- Structural regression checks for settlement-time mining commission allocation.
-- Transactional settlement/withdrawal tests remain a separate required gate.
begin;
select plan(12);

select ok(
  to_regclass('public.crypto_mining_profit_settlements') is not null,
  'verified mining settlement ledger exists'
);

select ok(
  exists (
    select 1
    from pg_trigger t
    join pg_class c on c.oid = t.tgrelid
    where t.tgrelid = 'public.crypto_mining_profit_settlements'::regclass
      and t.tgname = 'crypto_mining_profit_owner_commission'
      and not t.tgisinternal
  ),
  'verified settlement inserts invoke the atomic allocation trigger'
);

select ok(
  (select is_generated = 'NEVER' from information_schema.columns
   where table_schema = 'public'
     and table_name = 'crypto_mining_profit_settlements'
     and column_name = 'owner_commission_usd')
  and
  (select is_generated = 'NEVER' from information_schema.columns
   where table_schema = 'public'
     and table_name = 'crypto_mining_profit_settlements'
     and column_name = 'member_profit_usd'),
  'owner and member shares are persisted allocations'
);

select ok(
  position('0.15' in pg_get_functiondef(
    'public.capture_crypto_mining_profit_owner_commission()'::regprocedure
  )) > 0
  and position('0.20' in pg_get_functiondef(
    'public.capture_crypto_mining_profit_owner_commission()'::regprocedure
  )) > 0
  and position('0.05' in pg_get_functiondef(
    'public.capture_crypto_mining_profit_owner_commission()'::regprocedure
  )) > 0,
  'settlement trigger supports 15/5/80 with eligible referrer and 20/80 without one'
);

select ok(
  position('email_confirmed_at' in lower(pg_get_functiondef(
    'public.capture_crypto_mining_profit_owner_commission()'::regprocedure
  ))) > 0
  and position('deleted_at' in lower(pg_get_functiondef(
    'public.capture_crypto_mining_profit_owner_commission()'::regprocedure
  ))) > 0
  and position('banned_until' in lower(pg_get_functiondef(
    'public.capture_crypto_mining_profit_owner_commission()'::regprocedure
  ))) > 0
  and position('crypto_referral_codes' in lower(pg_get_functiondef(
    'public.capture_crypto_mining_profit_owner_commission()'::regprocedure
  ))) > 0,
  'settlement trigger excludes unconfirmed, deleted, banned and stale-code referrers'
);

select ok(
  position('email_confirmed_at' in lower(pg_get_functiondef(
    'public.admin_record_crypto_mining_profit_settlement(uuid,text,numeric,numeric,text)'::regprocedure
  ))) > 0
  and position('deleted_at' in lower(pg_get_functiondef(
    'public.admin_record_crypto_mining_profit_settlement(uuid,text,numeric,numeric,text)'::regprocedure
  ))) > 0
  and position('banned_until' in lower(pg_get_functiondef(
    'public.admin_record_crypto_mining_profit_settlement(uuid,text,numeric,numeric,text)'::regprocedure
  ))) > 0
  and position('crypto_referral_codes' in lower(pg_get_functiondef(
    'public.admin_record_crypto_mining_profit_settlement(uuid,text,numeric,numeric,text)'::regprocedure
  ))) > 0,
  'settlement RPC uses the same active-referrer predicate'
);

select ok(
  to_regclass('public.crypto_mining_member_profit_balances') is not null
  and exists (
    select 1 from pg_class
    where oid = 'public.crypto_mining_member_profit_balances'::regclass
      and coalesce(array_to_string(reloptions, ','), '') like '%security_invoker=true%'
  ),
  'member mining balance view invokes caller RLS'
);

select ok(
  has_table_privilege('authenticated', 'public.crypto_mining_member_profit_balances', 'SELECT')
  and not has_table_privilege('anon', 'public.crypto_mining_member_profit_balances', 'SELECT'),
  'only authenticated members can read the scoped mining balance view'
);

select ok(
  position('owner_commission_ledger' in lower(pg_get_functiondef(
    'public.crypto_mining_submit_profit_withdrawal(uuid,numeric,text,text,text,uuid)'::regprocedure
  ))) = 0
  and position('crypto_referral_commissions' in lower(pg_get_functiondef(
    'public.crypto_mining_submit_profit_withdrawal(uuid,numeric,text,text,text,uuid)'::regprocedure
  ))) = 0
  and position('member_profit_usd' in lower(pg_get_functiondef(
    'public.crypto_mining_submit_profit_withdrawal(uuid,numeric,text,text,text,uuid)'::regprocedure
  ))) > 0,
  'withdrawal reserves member-owned settlement shares and creates no new commissions'
);

select ok(
  not has_function_privilege('anon', 'public.capture_crypto_mining_profit_owner_commission()', 'EXECUTE')
  and not has_function_privilege('authenticated', 'public.capture_crypto_mining_profit_owner_commission()', 'EXECUTE'),
  'internal settlement trigger function is not executable by API roles'
);


select ok(
  position(
    'on conflict' in split_part(
      split_part(
        lower(pg_get_functiondef(
          'public.capture_crypto_mining_profit_owner_commission()'::regprocedure
        )),
        'insert into public.owner_commission_ledger',
        2
      ),
      'if v_referrer',
      1
    )
  ) = 0,
  'owner commission ledger conflicts abort settlement instead of silently skipping a row'
);

select ok(
  position(
    'on conflict' in split_part(
      lower(pg_get_functiondef(
        'public.capture_crypto_mining_profit_owner_commission()'::regprocedure
      )),
      'insert into public.crypto_referral_commissions',
      2
    )
  ) = 0,
  'referral commission ledger conflicts abort settlement instead of silently skipping a row'
);

select * from finish();
rollback;
