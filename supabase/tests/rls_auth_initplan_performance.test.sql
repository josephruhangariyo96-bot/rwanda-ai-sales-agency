begin;
select plan(4);

select ok(
  (select qual ilike '%( SELECT auth.uid() AS uid)%'
     or qual ilike '%( SELECT auth.uid() AS uid )%'
     or qual ilike '%( SELECT auth.uid() )%'
   from pg_policies
   where schemaname='public' and tablename='crypto_opportunity_source_checks'
     and policyname='Admins read crypto opportunity source checks'),
  'admin source-check policy evaluates auth.uid through a statement-level scalar subquery'
);

select ok(
  (select qual ilike '%SELECT auth.uid()%'
   from pg_policies
   where schemaname='public' and tablename='ai_studio_generations'
     and policyname='Members read own AI generations'),
  'AI generation SELECT policy uses statement-level auth context'
);

select ok(
  (select with_check ilike '%SELECT auth.uid()%'
   from pg_policies
   where schemaname='public' and tablename='ai_studio_generations'
     and policyname='Members save own AI generations'),
  'AI generation INSERT policy uses statement-level auth context'
);

select ok(
  (select qual ilike '%SELECT auth.uid()%'
   from pg_policies
   where schemaname='public' and tablename='ai_studio_generations'
     and policyname='Members delete own AI generations'),
  'AI generation DELETE policy uses statement-level auth context'
);

select * from finish();
rollback;
