-- Make admin payment decisions atomic and keep a durable audit trail.
-- Customer proof submission remains in the SECURITY DEFINER submit_payment_proof RPC.
DROP POLICY IF EXISTS "Admins and customers update permitted payment requests"
  ON public.payment_requests;
REVOKE UPDATE ON TABLE public.payment_requests FROM authenticated;

CREATE TABLE IF NOT EXISTS public.payment_request_audit_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  payment_request_id uuid NOT NULL REFERENCES public.payment_requests(id) ON DELETE RESTRICT,
  actor_user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE RESTRICT,
  action text NOT NULL CHECK (action IN ('verified', 'rejected')),
  previous_status public.payment_status NOT NULL,
  new_status public.payment_status NOT NULL,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.payment_request_audit_events ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.payment_request_audit_events FROM anon, authenticated;
GRANT SELECT ON TABLE public.payment_request_audit_events TO authenticated;
DROP POLICY IF EXISTS "Admins read payment request audit events"
  ON public.payment_request_audit_events;
CREATE POLICY "Admins read payment request audit events"
  ON public.payment_request_audit_events
  FOR SELECT TO authenticated
  USING (public.has_role((SELECT auth.uid()), 'admin'::public.app_role));

CREATE OR REPLACE FUNCTION public.admin_update_payment_request(
  p_id uuid,
  p_status public.payment_status,
  p_admin_notes text DEFAULT NULL
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  v_actor uuid := auth.uid();
  v_old public.payment_requests%rowtype;
BEGIN
  IF v_actor IS NULL OR NOT public.has_role(v_actor, 'admin'::public.app_role) THEN
    RAISE EXCEPTION 'Forbidden: administrator access required.' USING errcode = '42501';
  END IF;
  IF p_status NOT IN ('verified'::public.payment_status, 'rejected'::public.payment_status) THEN
    RAISE EXCEPTION 'Unsupported payment status transition.' USING errcode = '22023';
  END IF;
  IF p_admin_notes IS NOT NULL AND length(p_admin_notes) > 2000 THEN
    RAISE EXCEPTION 'Admin notes are too long.' USING errcode = '22023';
  END IF;

  SELECT * INTO v_old
  FROM public.payment_requests
  WHERE id = p_id
  FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Payment request not found.' USING errcode = 'P0002';
  END IF;

  IF p_status = 'verified'::public.payment_status THEN
    IF v_old.status <> 'submitted'::public.payment_status
       OR (
         nullif(btrim(v_old.momo_transaction_id), '') IS NULL
         AND nullif(btrim(v_old.crypto_tx_hash), '') IS NULL
       ) THEN
      RAISE EXCEPTION 'Only submitted payments with a transaction reference can be verified.' USING errcode = '55000';
    END IF;
  ELSIF p_status = 'rejected'::public.payment_status THEN
    IF v_old.status NOT IN ('awaiting_payment'::public.payment_status, 'submitted'::public.payment_status) THEN
      RAISE EXCEPTION 'This payment request cannot be rejected from its current state.' USING errcode = '55000';
    END IF;
  END IF;

  UPDATE public.payment_requests
  SET status = p_status,
      admin_notes = coalesce(p_admin_notes, admin_notes),
      verified_at = CASE WHEN p_status = 'verified'::public.payment_status THEN now() ELSE NULL END,
      verified_by = CASE WHEN p_status = 'verified'::public.payment_status THEN v_actor ELSE NULL END,
      updated_at = now()
  WHERE id = p_id;

  INSERT INTO public.payment_request_audit_events(
    payment_request_id, actor_user_id, action, previous_status, new_status, metadata
  )
  VALUES (
    p_id, v_actor, p_status::text, v_old.status, p_status,
    jsonb_build_object(
      'method', v_old.method,
      'amount_usd', v_old.amount_usd,
      'transaction_reference_present',
        (nullif(btrim(v_old.momo_transaction_id), '') IS NOT NULL
         OR nullif(btrim(v_old.crypto_tx_hash), '') IS NOT NULL),
      'admin_note_updated', (p_admin_notes IS NOT NULL)
    )
  );
END;
$function$;

REVOKE ALL ON FUNCTION public.admin_update_payment_request(uuid, public.payment_status, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_update_payment_request(uuid, public.payment_status, text) TO authenticated;
