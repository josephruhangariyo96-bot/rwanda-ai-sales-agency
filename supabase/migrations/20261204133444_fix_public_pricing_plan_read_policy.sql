drop policy if exists "Anyone reads active plans" on public.pricing_plans;
create policy "Public reads active plans" on public.pricing_plans
for select to anon using (active);
create policy "Authenticated reads active plans and admin plans" on public.pricing_plans
for select to authenticated using (active or public.has_role(auth.uid(), 'admin'::public.app_role));
grant select on public.pricing_plans to anon, authenticated;
