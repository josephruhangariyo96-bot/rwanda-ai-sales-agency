-- Keep the published-edition read path single-policy while preserving admin access
-- to drafts and unpublished editions. Split admin writes into command-specific policies.
CREATE INDEX IF NOT EXISTS daily_morning_editions_created_by_idx
  ON public.daily_morning_editions (created_by);

DROP POLICY IF EXISTS "Anyone can read published daily editions"
  ON public.daily_morning_editions;
CREATE POLICY "Anyone can read published daily editions"
  ON public.daily_morning_editions
  FOR SELECT
  TO anon, authenticated
  USING (
    status = 'published'
    OR EXISTS (
      SELECT 1
      FROM public.user_roles ur
      WHERE ur.user_id = (SELECT auth.uid())
        AND ur.role = 'admin'::public.app_role
    )
  );

DROP POLICY IF EXISTS "Only admins can manage daily editions"
  ON public.daily_morning_editions;

CREATE POLICY "Only admins can insert daily editions"
  ON public.daily_morning_editions
  FOR INSERT
  TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1
      FROM public.user_roles ur
      WHERE ur.user_id = (SELECT auth.uid())
        AND ur.role = 'admin'::public.app_role
    )
  );

CREATE POLICY "Only admins can update daily editions"
  ON public.daily_morning_editions
  FOR UPDATE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1
      FROM public.user_roles ur
      WHERE ur.user_id = (SELECT auth.uid())
        AND ur.role = 'admin'::public.app_role
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1
      FROM public.user_roles ur
      WHERE ur.user_id = (SELECT auth.uid())
        AND ur.role = 'admin'::public.app_role
    )
  );

CREATE POLICY "Only admins can delete daily editions"
  ON public.daily_morning_editions
  FOR DELETE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1
      FROM public.user_roles ur
      WHERE ur.user_id = (SELECT auth.uid())
        AND ur.role = 'admin'::public.app_role
    )
  );
