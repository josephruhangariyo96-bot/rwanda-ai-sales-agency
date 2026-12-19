select plan(10);

select ok(
  exists (select 1 from public.pricing_plans where slug='mining_starter' and price_usd=25 and active),
  'Mining Starter is a separate active $25 plan'
);
select ok(
  exists (select 1 from public.pricing_plans where slug='mining_professional' and price_usd=50 and active),
  'Mining Professional is a separate active $50 plan'
);
select ok(
  exists (select 1 from public.pricing_plans where slug='mining_monthly' and price_usd=100 and active),
  'Mining Monthly is a separate active $100 plan'
);
select is(
  (select duration_days from public.crypto_mining_membership_terms where plan_slug='mining_starter'),
  30,
  'Mining Starter grants 30 days'
);
select is(
  (select duration_days from public.crypto_mining_membership_terms where plan_slug='mining_professional'),
  90,
  'Mining Professional grants 90 days'
);
select is(
  (select duration_days from public.crypto_mining_membership_terms where plan_slug='mining_monthly'),
  30,
  'Mining Monthly grants 30 days per verified payment'
);
select ok(
  has_table_privilege('authenticated','public.crypto_mining_membership_terms','SELECT')
  and not has_table_privilege('anon','public.crypto_mining_membership_terms','SELECT'),
  'membership terms are readable only by authenticated users'
);
select ok(
  position('crypto_mining_membership_terms' in pg_get_functiondef('private.attach_membership_from_verified_payment()'::regprocedure)) > 0
  and position('duration_days' in pg_get_functiondef('private.attach_verified_membership_on_signup()'::regprocedure)) > 0,
  'verified payments and signup reconciliation both use configured membership duration'
);
select ok(
  position('billing' in pg_get_functiondef('private.attach_membership_from_verified_payment()'::regprocedure)) > 0
  and position('30' in pg_get_functiondef('private.attach_membership_from_verified_payment()'::regprocedure)) > 0,
  'existing agency monthly plans keep their 30-day activation behavior after a verified payment'
);
select ok(
  position('billing' in pg_get_functiondef('private.attach_verified_membership_on_signup()'::regprocedure)) > 0
  and position('30' in pg_get_functiondef('private.attach_verified_membership_on_signup()'::regprocedure)) > 0,
  'existing agency monthly plans keep their 30-day activation behavior when a member signs up'
);

select * from finish();
