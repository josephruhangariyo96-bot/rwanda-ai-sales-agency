-- Structural regression checks for the idempotent withdrawal RPC.
-- Run after wallet foundation + idempotency migrations in a disposable PostgreSQL database.
begin;

do $test$
declare
  v_config text[];
  v_definition text;
  v_executable_definition text;
begin
  if to_regclass('public.wallet_withdrawal_requests') is null
     or to_regclass('public.wallet_ledger') is null then
    raise exception 'Wallet foundation migrations must be applied before this test';
  end if;

  if not exists (
    select 1 from information_schema.columns
    where table_schema='public'
      and table_name='wallet_withdrawal_requests'
      and column_name='request_reference'
      and data_type='uuid'
      and is_nullable='NO'
  ) then
    raise exception 'Withdrawal request_reference UUID NOT NULL column is required';
  end if;

  if not exists (
    select 1 from pg_indexes
    where schemaname='public'
      and tablename='wallet_withdrawal_requests'
      and indexdef ilike '%unique%'
      and indexdef ilike '%request_reference%'
  ) then
    raise exception 'A unique request_reference index is required';
  end if;

  if to_regprocedure('public.wallet_submit_withdrawal(text,numeric,text,text,uuid)') is null then
    raise exception 'Five-argument idempotent withdrawal RPC is missing';
  end if;
  if to_regprocedure('public.wallet_submit_withdrawal(text,numeric,text,text)') is not null then
    raise exception 'Legacy non-idempotent withdrawal RPC must be removed';
  end if;

  select proconfig into v_config
  from pg_proc
  where oid='public.wallet_submit_withdrawal(text,numeric,text,text,uuid)'::regprocedure;
  if v_config is null or not exists (
    select 1 from unnest(v_config) as setting
    where setting like 'search_path=%'
      and replace(setting, '"', '') = 'search_path='
  ) then
    raise exception 'Withdrawal RPC must use an empty pinned search_path';
  end if;

  select pg_get_functiondef(
    'public.wallet_submit_withdrawal(text,numeric,text,text,uuid)'::regprocedure
  ) into v_definition;
  if position('pg_advisory_xact_lock' in v_definition)=0
     or position('request_reference' in v_definition)=0
     or position('withdrawal_reserve' in v_definition)=0 then
    raise exception 'Withdrawal RPC must lock the idempotency key and reserve funds exactly through the ledger';
  end if;

  -- Ignore comments so explanatory prose cannot inflate the SQL operator count.
  v_executable_definition := regexp_replace(v_definition, E'--[^\\n]*', '', 'g');

  -- All five request-identity fields must be NULL-safe on a retry.
  if (
    length(lower(v_executable_definition))
    - length(replace(lower(v_executable_definition), 'is distinct from', ''))
  ) / length('is distinct from') <> 5 then
    raise exception 'Withdrawal retry comparison must use IS DISTINCT FROM for user, currency, amount, method, and destination';
  end if;

  if has_function_privilege('anon',
    'public.wallet_submit_withdrawal(text,numeric,text,text,uuid)','EXECUTE') then
    raise exception 'Anonymous users must not execute withdrawal submission';
  end if;
  if not has_function_privilege('authenticated',
    'public.wallet_submit_withdrawal(text,numeric,text,text,uuid)','EXECUTE') then
    raise exception 'Authenticated members must be able to submit withdrawals';
  end if;
end;
$test$;

rollback;
