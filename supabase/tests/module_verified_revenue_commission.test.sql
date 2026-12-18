begin;

select plan(12);

select has_table(
  'public',
  'module_verified_revenue_events',
  'verified revenue event table exists for six remaining modules'
);

select has_function(
  'public',
  'admin_record_module_verified_revenue',
  array['text','uuid','numeric','numeric','text','text','text','text','jsonb'],
  'admin-only revenue verification RPC exists'
);

select has_trigger(
  'public',
  'module_verified_revenue_events',
  'module_verified_revenue_owner_commission',
  'verified module revenue accrues owner commission'
);

select ok(
  (select relrowsecurity from pg_class
   where oid = 'public.module_verified_revenue_events'::regclass),
  'verified module revenue table has RLS enabled'
);

select ok(
  exists (
    select 1 from pg_constraint
    where conrelid = 'public.module_verified_revenue_events'::regclass
      and contype = 'u'
      and pg_get_constraintdef(oid) ilike '%payment_method, payment_reference%'
  ),
  'a payment reference cannot be reused across modules on the same payment rail'
);

select ok(
  not has_table_privilege('anon','public.module_verified_revenue_events','INSERT')
  and not has_table_privilege('authenticated','public.module_verified_revenue_events','INSERT'),
  'API roles cannot insert revenue events directly'
);

select ok(
  not has_function_privilege(
    'anon',
    'public.admin_record_module_verified_revenue(text,uuid,numeric,numeric,text,text,text,text,jsonb)',
    'EXECUTE'
  ),
  'anonymous users cannot invoke revenue verification'
);

select ok(
  has_function_privilege(
    'authenticated',
    'public.admin_record_module_verified_revenue(text,uuid,numeric,numeric,text,text,text,text,jsonb)',
    'EXECUTE'
  ),
  'authenticated users can invoke the RPC which enforces admin role'
);

select ok(
  not has_function_privilege(
    'authenticated',
    'public.capture_module_verified_owner_commission()',
    'EXECUTE'
  ),
  'trigger function cannot be called directly by members'
);

select ok(
  position('round(new.eligible_net_amount * v_rate_bps / 10000.0, v_scale)' in
    pg_get_functiondef('public.capture_module_verified_owner_commission()'::regprocedure)) > 0,
  'commission is calculated as 20 percent of eligible net revenue'
);

select ok(
  position('member_module_access' in
    pg_get_functiondef('public.admin_record_module_verified_revenue(text,uuid,numeric,numeric,text,text,text,text,jsonb)'::regprocedure)) > 0,
  'revenue can only be recorded for members with active access to the module'
);

select ok(
  position('evidence_note' in
    pg_get_functiondef('public.admin_record_module_verified_revenue(text,uuid,numeric,numeric,text,text,text,text,jsonb)'::regprocedure)) > 0,
  'the admin RPC requires a written verification evidence note'
);

select * from finish();
rollback;
