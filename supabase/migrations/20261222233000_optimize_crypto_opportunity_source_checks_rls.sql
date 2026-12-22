-- Keep the admin-only policy semantics while ensuring the auth helper is
-- evaluated once per statement instead of once per candidate row.
DROP POLICY IF EXISTS "Admins read crypto opportunity source checks"
  ON public.crypto_opportunity_source_checks;

CREATE POLICY "Admins read crypto opportunity source checks"
  ON public.crypto_opportunity_source_checks
  FOR SELECT
  TO authenticated
  USING (
    (SELECT public.has_role((SELECT auth.uid()), 'admin'::public.app_role))
  );
