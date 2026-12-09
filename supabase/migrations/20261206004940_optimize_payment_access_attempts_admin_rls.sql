DROP POLICY IF EXISTS "Admins can inspect payment access attempts" ON public.payment_access_attempts;
CREATE POLICY "Admins can inspect payment access attempts" ON public.payment_access_attempts FOR SELECT TO authenticated USING ((SELECT public.has_role((SELECT auth.uid()), 'admin'::public.app_role)));
