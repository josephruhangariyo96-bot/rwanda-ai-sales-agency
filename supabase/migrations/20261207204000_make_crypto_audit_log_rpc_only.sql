-- Audit rows must be emitted by trusted SECURITY DEFINER workflows only.
-- Direct authenticated inserts would let an admin or compromised session forge
-- arbitrary audit history independently of the operation being recorded.
DROP POLICY IF EXISTS "Admins insert crypto audit events"
  ON public.crypto_audit_events;
REVOKE INSERT, UPDATE, DELETE
  ON TABLE public.crypto_audit_events
  FROM authenticated;
