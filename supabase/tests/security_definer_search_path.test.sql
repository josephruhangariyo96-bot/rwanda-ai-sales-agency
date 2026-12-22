BEGIN;
SELECT plan(9);

SELECT ok(
  (SELECT proconfig @> ARRAY['search_path=""'] FROM pg_proc WHERE oid = 'public.admin_record_module_verified_revenue(text,uuid,numeric,numeric,text,text,text,text,jsonb)'::regprocedure),
  'module revenue SECURITY DEFINER uses an empty search_path'
);
SELECT ok(
  (SELECT proconfig @> ARRAY['search_path=""'] FROM pg_proc WHERE oid = 'public.admin_set_member_module_access(uuid,text,boolean)'::regprocedure),
  'module access SECURITY DEFINER uses an empty search_path'
);
SELECT ok(
  (SELECT proconfig @> ARRAY['search_path=""'] FROM pg_proc WHERE oid = 'public.admin_set_owner_commission_status(uuid,text,text,jsonb)'::regprocedure),
  'owner commission SECURITY DEFINER uses an empty search_path'
);
SELECT ok(
  (SELECT proconfig @> ARRAY['search_path=""'] FROM pg_proc WHERE oid = 'public.capture_crypto_mining_owner_commission()'::regprocedure),
  'mining commission trigger uses an empty search_path'
);
SELECT ok(
  (SELECT proconfig @> ARRAY['search_path=""'] FROM pg_proc WHERE oid = 'public.record_owner_commission_event(text,text,uuid,uuid,numeric,numeric,text,jsonb)'::regprocedure),
  'owner commission event SECURITY DEFINER uses an empty search_path'
);
SELECT ok(
  (SELECT proconfig @> ARRAY['search_path=""'] FROM pg_proc WHERE oid = 'public.user_has_module_access(text)'::regprocedure),
  'module access helper uses an empty search_path'
);
SELECT ok(
  (SELECT proconfig @> ARRAY['search_path=""'] FROM pg_proc WHERE oid = 'public.wallet_admin_review_deposit(uuid,boolean,text)'::regprocedure),
  'wallet deposit review uses an empty search_path'
);
SELECT ok(
  (SELECT proconfig @> ARRAY['search_path=""'] FROM pg_proc WHERE oid = 'public.wallet_admin_review_withdrawal(uuid,boolean,text,text)'::regprocedure),
  'wallet withdrawal review uses an empty search_path'
);
SELECT ok(
  (SELECT proconfig @> ARRAY['search_path=""'] FROM pg_proc WHERE oid = 'public.wallet_submit_deposit(text,numeric,text,text)'::regprocedure),
  'wallet deposit submission uses an empty search_path'
);

SELECT * FROM finish();
ROLLBACK;
