-- Avoid re-evaluating auth context for every row in these RLS policies.
-- The scalar SELECT lets PostgreSQL evaluate the auth helper once per statement.
begin;

drop policy if exists "Admins read crypto opportunity source checks"
  on public.crypto_opportunity_source_checks;
create policy "Admins read crypto opportunity source checks"
  on public.crypto_opportunity_source_checks
  for select to authenticated
  using (public.has_role((select auth.uid()), 'admin'::public.app_role));

drop policy if exists "Members read own AI generations"
  on public.ai_studio_generations;
create policy "Members read own AI generations"
  on public.ai_studio_generations
  for select to authenticated
  using (user_id = (select auth.uid()));

drop policy if exists "Members save own AI generations"
  on public.ai_studio_generations;
create policy "Members save own AI generations"
  on public.ai_studio_generations
  for insert to authenticated
  with check (user_id = (select auth.uid()));

drop policy if exists "Members delete own AI generations"
  on public.ai_studio_generations;
create policy "Members delete own AI generations"
  on public.ai_studio_generations
  for delete to authenticated
  using (user_id = (select auth.uid()));

commit;
