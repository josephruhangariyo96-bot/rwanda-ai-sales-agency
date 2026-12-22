-- Cache stable auth/role helper results once per statement instead of once per row.
-- Authorization predicates and row ownership remain unchanged.
ALTER POLICY "Members delete own AI generations"
  ON public.ai_studio_generations
  USING (user_id = (SELECT auth.uid()));

ALTER POLICY "Members read own AI generations"
  ON public.ai_studio_generations
  USING (user_id = (SELECT auth.uid()));

ALTER POLICY "Members save own AI generations"
  ON public.ai_studio_generations
  WITH CHECK (user_id = (SELECT auth.uid()));

ALTER POLICY "Admins read crypto opportunity source checks"
  ON public.crypto_opportunity_source_checks
  USING ((SELECT public.has_role(auth.uid(), 'admin'::public.app_role)));
