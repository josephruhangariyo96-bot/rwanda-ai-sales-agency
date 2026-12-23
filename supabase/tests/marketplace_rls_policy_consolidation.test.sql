-- Ensure overlapping permissive policies are consolidated for the audited actions.
BEGIN;
SELECT plan(8);
SELECT is((SELECT count(*)::integer FROM pg_policies WHERE schemaname='public' AND tablename='crypto_mining_profit_settlements' AND cmd='SELECT' AND permissive='PERMISSIVE' AND roles::text LIKE '%authenticated%'),1,'mining profit settlement SELECT has one permissive policy');
SELECT is((SELECT count(*)::integer FROM pg_policies WHERE schemaname='public' AND tablename='marketplace_seller_products' AND cmd='SELECT' AND permissive='PERMISSIVE' AND roles::text LIKE '%authenticated%'),1,'seller product authenticated SELECT has one permissive policy');
SELECT is((SELECT count(*)::integer FROM pg_policies WHERE schemaname='public' AND tablename='marketplace_seller_products' AND cmd='SELECT' AND permissive='PERMISSIVE' AND roles::text = '{anon}'),1,'anonymous seller catalog SELECT has one independent policy');
SELECT is((SELECT count(*)::integer FROM pg_policies WHERE schemaname='public' AND tablename='marketplace_seller_products' AND cmd='INSERT' AND permissive='PERMISSIVE' AND roles::text LIKE '%authenticated%'),1,'seller product INSERT has one permissive policy');
SELECT is((SELECT count(*)::integer FROM pg_policies WHERE schemaname='public' AND tablename='marketplace_seller_products' AND cmd='UPDATE' AND permissive='PERMISSIVE' AND roles::text LIKE '%authenticated%'),1,'seller product UPDATE has one permissive policy');
SELECT is((SELECT count(*)::integer FROM pg_policies WHERE schemaname='public' AND tablename='marketplace_seller_settlements' AND cmd='SELECT' AND permissive='PERMISSIVE' AND roles::text LIKE '%authenticated%'),1,'seller settlement SELECT has one permissive policy');
SELECT is((SELECT count(*)::integer FROM pg_policies WHERE schemaname='public' AND tablename='marketplace_sellers' AND cmd='SELECT' AND permissive='PERMISSIVE' AND roles::text LIKE '%authenticated%'),1,'seller profile SELECT has one permissive policy');
SELECT is((SELECT count(*)::integer FROM pg_policies WHERE schemaname='public' AND tablename='marketplace_sellers' AND cmd='INSERT' AND permissive='PERMISSIVE' AND roles::text LIKE '%authenticated%'),1,'seller profile INSERT has one permissive policy');
SELECT * FROM finish();
ROLLBACK;
