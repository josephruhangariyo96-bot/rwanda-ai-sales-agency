DROP POLICY IF EXISTS "Admins insert crypto audit events" ON public.crypto_audit_events; REVOKE INSERT, UPDATE, DELETE ON TABLE public.crypto_audit_events FROM authenticated;
