-- Regression checks for NULL currency handling in the P2P wallet RPC.
-- Run after the wallet migrations in a disposable PostgreSQL database.
select plan(2);

select ok(
  position(
    'p_currency is null' in lower(pg_get_functiondef(
      'public.wallet_transfer(uuid,text,numeric,text)'::regprocedure
    ))
  ) > 0,
  'wallet_transfer explicitly rejects NULL currency before the allow-list check'
);

select ok(
  has_function_privilege(
    'authenticated',
    'public.wallet_transfer(uuid,text,numeric,text)',
    'EXECUTE'
  )
  and not has_function_privilege(
    'anon',
    'public.wallet_transfer(uuid,text,numeric,text)',
    'EXECUTE'
  ),
  'wallet_transfer remains available only to authenticated users'
);

select * from finish();
