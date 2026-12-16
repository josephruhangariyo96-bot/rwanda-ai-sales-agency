begin;

do $$
declare
  v_rls boolean;
  v_unique boolean;
begin
  if to_regclass('public.owner_commission_settings') is null then
    raise exception 'owner_commission_settings table is missing';
  end if;

  if to_regclass('public.owner_commission_ledger') is null then
    raise exception 'owner_commission_ledger table is missing';
  end if;

  select relrowsecurity into v_rls
  from pg_class
  where oid = 'public.owner_commission_ledger'::regclass;

  if not coalesce(v_rls, false) then
    raise exception 'owner_commission_ledger RLS must be enabled';
  end if;

  select exists (
    select 1
    from pg_constraint
    where conrelid = 'public.owner_commission_ledger'::regclass
      and contype = 'u'
      and pg_get_constraintdef(oid) ilike '%owner_user_id, source_table, source_id%'
  ) into v_unique;

  if not v_unique then
    raise exception 'owner commission source idempotency constraint is missing';
  end if;

  if not exists (
    select 1
    from pg_trigger
    where tgrelid = 'public.marketplace_platform_revenue'::regclass
      and tgname = 'marketplace_platform_revenue_owner_commission'
      and not tgisinternal
  ) then
    raise exception 'Marketplace verified revenue trigger is missing';
  end if;

  if has_function_privilege(
    'authenticated',
    'public.record_owner_commission_event(text,text,uuid,uuid,numeric,numeric,text,jsonb)',
    'EXECUTE'
  ) then
    raise exception 'Authenticated users must not be able to record owner commission events';
  end if;

  if not has_function_privilege(
    'service_role',
    'public.record_owner_commission_event(text,text,uuid,uuid,numeric,numeric,text,jsonb)',
    'EXECUTE'
  ) then
    raise exception 'Service role must be able to record trusted owner commission events';
  end if;
end;
$$;

rollback;
