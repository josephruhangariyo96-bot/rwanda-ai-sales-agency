begin;

select plan(18);

select has_table('public','module_verified_revenue_events','verified revenue event table exists');
select has_function('public','admin_record_module_verified_revenue',array['text','uuid','numeric','numeric','text','text','text','text','jsonb'],'admin-only revenue verification RPC exists');
select has_trigger('public','module_verified_revenue_events','module_verified_revenue_owner_commission','verified module revenue accrues owner commission');
select has_trigger('public','payment_requests','payment_requests_verified_membership_owner_commission','membership commission runs on the first transition to verified');

select ok(
  (select relrowsecurity from pg_class where oid = 'public.module_verified_revenue_events'::regclass),
  'verified module revenue table has RLS enabled'
);
select ok(
  exists (select 1 from pg_constraint where conrelid = 'public.module_verified_revenue_events'::regclass and contype = 'u' and pg_get_constraintdef(oid) ilike '%payment_method, payment_reference%'),
  'payment reference cannot be reused across modules on the same payment rail'
);
select ok(
  not has_table_privilege('anon','public.module_verified_revenue_events','INSERT')
  and not has_table_privilege('authenticated','public.module_verified_revenue_events','INSERT'),
  'API roles cannot insert revenue events directly'
);
select ok(
  not has_function_privilege('anon','public.admin_record_module_verified_revenue(text,uuid,numeric,numeric,text,text,text,text,jsonb)','EXECUTE'),
  'anonymous users cannot invoke revenue verification'
);
select ok(
  has_function_privilege('authenticated','public.admin_record_module_verified_revenue(text,uuid,numeric,numeric,text,text,text,text,jsonb)','EXECUTE'),
  'authenticated users can invoke the RPC which enforces admin role'
);
select ok(
  not has_function_privilege('authenticated','public.capture_module_verified_owner_commission()','EXECUTE'),
  'trigger function cannot be called directly by members'
);

select has_table('public','module_owner_commission_rules','explicit per-module commission rules table exists');
select has_function('public','admin_set_module_owner_commission_rule',array['text','integer'],'admins configure module commission rates through a guarded RPC');
select is(
  (select count(*)::integer from public.module_owner_commission_rules where commission_rate_bps = 0),
  6,
  'all six general modules default to zero until explicitly configured'
);
select ok(
  position('module_owner_commission_rules' in pg_get_functiondef('public.capture_module_verified_owner_commission()'::regprocedure)) > 0
  and position('commission_rate_bps' in pg_get_functiondef('public.capture_module_verified_owner_commission()'::regprocedure)) > 0,
  'owner commission is read from the explicit module-specific rule'
);
select ok(
  position('v_rate_bps is distinct from 2000' in pg_get_functiondef('public.capture_module_verified_owner_commission()'::regprocedure)) = 0,
  'general module revenue does not inherit the global 20 percent setting'
);
select ok(
  position('module_owner_commission_rules' in pg_get_functiondef('public.capture_verified_membership_owner_commission()'::regprocedure)) > 0
  and position('commission_rate_bps' in pg_get_functiondef('public.capture_verified_membership_owner_commission()'::regprocedure)) > 0,
  'membership commissions use the explicit subscriptions rule, not the global rate'
);
select ok(
  position('member_module_access' in pg_get_functiondef('public.admin_record_module_verified_revenue(text,uuid,numeric,numeric,text,text,text,text,jsonb)'::regprocedure)) > 0,
  'revenue can only be recorded for members with active module access'
);
select ok(
  position('evidence_note' in pg_get_functiondef('public.admin_record_module_verified_revenue(text,uuid,numeric,numeric,text,text,text,text,jsonb)'::regprocedure)) > 0,
  'admin RPC requires a written verification evidence note'
);

select * from finish();
rollback;
