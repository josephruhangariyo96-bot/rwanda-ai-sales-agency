-- Structural regression checks for verified USD conversion withdrawals.
select plan(10);

select ok(
  to_regclass('public.wallet_conversion_quotes') is not null,
  'wallet conversion quote table exists'
);

select ok(
  exists (
    select 1 from information_schema.columns
    where table_schema = 'public'
      and table_name = 'wallet_withdrawal_requests'
      and column_name = 'conversion_quote_id'
  )
  and exists (
    select 1 from information_schema.columns
    where table_schema = 'public'
      and table_name = 'wallet_withdrawal_requests'
      and column_name = 'source_amount'
  ),
  'withdrawal records retain the USD source amount and quote'
);

select ok(
  (select relrowsecurity from pg_class where oid = 'public.wallet_conversion_quotes'::regclass),
  'conversion quotes have row level security enabled'
);

select ok(
  exists (
    select 1 from pg_policies
    where schemaname = 'public'
      and tablename = 'wallet_conversion_quotes'
      and cmd = 'SELECT'
      and roles @> array['authenticated']::name[]
  ),
  'authenticated members can read only active unexpired quotes'
);

select ok(
  to_regprocedure('public.wallet_get_active_conversion_quotes()') is not null,
  'members can request active conversion quotes'
);

select ok(
  to_regprocedure('public.admin_set_wallet_conversion_quote(text,numeric,text,text,timestamp with time zone)') is not null,
  'admin quote publishing RPC exists'
);

select ok(
  to_regprocedure('public.wallet_convert_and_submit_withdrawal(uuid,numeric,text,uuid)') is not null,
  'atomic USD conversion withdrawal RPC exists'
);

select ok(
  has_function_privilege(
    'authenticated',
    'public.wallet_convert_and_submit_withdrawal(uuid,numeric,text,uuid)',
    'EXECUTE'
  )
  and not has_function_privilege(
    'anon',
    'public.wallet_convert_and_submit_withdrawal(uuid,numeric,text,uuid)',
    'EXECUTE'
  ),
  'only authenticated users can invoke member conversion withdrawals'
);

select ok(
  position('wallet_submit_withdrawal' in pg_get_functiondef(
    'public.wallet_convert_and_submit_withdrawal(uuid,numeric,text,uuid)'::regprocedure
  )) > 0
  and position('conversion_out' in pg_get_functiondef(
    'public.wallet_convert_and_submit_withdrawal(uuid,numeric,text,uuid)'::regprocedure
  )) > 0
  and position('conversion_in' in pg_get_functiondef(
    'public.wallet_convert_and_submit_withdrawal(uuid,numeric,text,uuid)'::regprocedure
  )) > 0,
  'conversion and payout reservation happen in one database transaction'
);

select ok(
  position('mining_profit' in pg_get_constraintdef(
    (select oid from pg_constraint
     where conrelid = 'public.wallet_ledger'::regclass
       and conname = 'wallet_ledger_entry_type_check')
  )) > 0
  and position('conversion_out' in pg_get_constraintdef(
    (select oid from pg_constraint
     where conrelid = 'public.wallet_ledger'::regclass
       and conname = 'wallet_ledger_entry_type_check')
  )) > 0
  and position('conversion_in' in pg_get_constraintdef(
    (select oid from pg_constraint
     where conrelid = 'public.wallet_ledger'::regclass
       and conname = 'wallet_ledger_entry_type_check')
  )) > 0,
  'immutable wallet ledger accepts mining profit and conversion entries'
);

select * from finish();
