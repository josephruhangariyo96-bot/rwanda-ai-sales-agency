-- Force privileged crypto ledger mutations through audited, admin-checked RPCs.
-- RLS alone is not an audit boundary: admins with direct table DML grants could
-- otherwise bypass transition validation and audit-event insertion.

-- Withdrawals: only the admin RPC may update status or payout references.
DROP POLICY IF EXISTS "Admins update withdrawal records"
  ON public.crypto_withdrawal_records;
REVOKE UPDATE ON TABLE public.crypto_withdrawal_records FROM authenticated;

CREATE OR REPLACE FUNCTION public.admin_update_crypto_withdrawal(
  p_id uuid,
  p_status text,
  p_tx_hash text DEFAULT NULL,
  p_provider_reference text DEFAULT NULL
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  v_actor uuid := auth.uid();
  v_old public.crypto_withdrawal_records%rowtype;
BEGIN
  IF v_actor IS NULL OR NOT public.has_role(v_actor, 'admin'::public.app_role) THEN
    RAISE EXCEPTION 'Forbidden: administrator access required.' USING errcode = '42501';
  END IF;
  IF p_status NOT IN ('reviewing', 'rejected', 'paid') THEN
    RAISE EXCEPTION 'Unsupported withdrawal status.' USING errcode = '22023';
  END IF;
  IF p_status = 'paid' AND (
    p_tx_hash IS NULL OR length(btrim(p_tx_hash)) < 8 OR length(btrim(p_tx_hash)) > 200
  ) THEN
    RAISE EXCEPTION 'A valid transaction reference is required before recording payment.' USING errcode = '22023';
  END IF;
  IF p_tx_hash IS NOT NULL AND length(btrim(p_tx_hash)) > 200 THEN
    RAISE EXCEPTION 'Transaction hash is too long.' USING errcode = '22023';
  END IF;
  IF p_provider_reference IS NOT NULL AND length(btrim(p_provider_reference)) > 200 THEN
    RAISE EXCEPTION 'Provider reference is too long.' USING errcode = '22023';
  END IF;

  SELECT * INTO v_old
  FROM public.crypto_withdrawal_records
  WHERE id = p_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Withdrawal record not found.' USING errcode = 'P0002';
  END IF;
  IF v_old.status IN ('paid', 'rejected') THEN
    RAISE EXCEPTION 'A paid or rejected withdrawal is closed and cannot be changed.' USING errcode = '55000';
  END IF;

  UPDATE public.crypto_withdrawal_records
  SET status = p_status,
      tx_hash = coalesce(nullif(btrim(p_tx_hash), ''), tx_hash),
      provider_reference = coalesce(nullif(btrim(p_provider_reference), ''), provider_reference)
  WHERE id = p_id;

  INSERT INTO public.crypto_audit_events(actor_user_id, action, target_type, target_id, metadata)
  VALUES (
    v_actor, 'crypto_withdrawal_status_updated', 'crypto_withdrawal', p_id::text,
    jsonb_build_object(
      'previous_status', v_old.status,
      'new_status', p_status,
      'asset', v_old.asset,
      'network', v_old.network,
      'amount', v_old.amount,
      'tx_hash_provided', (nullif(btrim(p_tx_hash), '') IS NOT NULL),
      'provider_reference_provided', (nullif(btrim(p_provider_reference), '') IS NOT NULL)
    )
  );
END;
$function$;

-- Referral commissions: remove direct member-role writes/deletes so creation,
-- review, reversal and payout references cannot bypass the audited RPCs.
DROP POLICY IF EXISTS "Admins insert referral commissions"
  ON public.crypto_referral_commissions;
DROP POLICY IF EXISTS "Admins update referral commissions"
  ON public.crypto_referral_commissions;
DROP POLICY IF EXISTS "Admins delete referral commissions"
  ON public.crypto_referral_commissions;
REVOKE INSERT, UPDATE, DELETE
  ON TABLE public.crypto_referral_commissions
  FROM authenticated;

CREATE OR REPLACE FUNCTION public.create_verified_referral_commission(
  p_referred_user_id uuid,
  p_source_provider text,
  p_provider_event_id text,
  p_gross_verified_amount numeric,
  p_commission_rate numeric,
  p_asset text,
  p_evidence_url text
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  v_referrer uuid;
  v_id uuid;
BEGIN
  IF auth.uid() IS NULL OR NOT public.has_role(auth.uid(), 'admin'::public.app_role) THEN
    RAISE EXCEPTION 'Administrator access required';
  END IF;
  IF p_gross_verified_amount IS NULL OR p_gross_verified_amount <= 0
     OR p_commission_rate IS NULL OR p_commission_rate < 0 OR p_commission_rate > 100 THEN
    RAISE EXCEPTION 'Invalid amount or commission rate';
  END IF;
  IF length(trim(p_source_provider)) NOT BETWEEN 2 AND 100
     OR length(trim(p_provider_event_id)) NOT BETWEEN 3 AND 200 THEN
    RAISE EXCEPTION 'Invalid provider or event reference';
  END IF;
  IF length(trim(p_asset)) NOT BETWEEN 2 AND 20 THEN
    RAISE EXCEPTION 'Invalid asset';
  END IF;
  IF p_evidence_url !~ '^https://' THEN
    RAISE EXCEPTION 'HTTPS evidence URL is required';
  END IF;

  SELECT referrer_user_id INTO v_referrer
  FROM public.crypto_referral_attributions
  WHERE referred_user_id = p_referred_user_id;
  IF v_referrer IS NULL THEN
    RAISE EXCEPTION 'No valid referral attribution exists for this member';
  END IF;

  INSERT INTO public.crypto_referral_commissions(
    referrer_user_id, referred_user_id, source_provider, provider_event_id,
    gross_verified_amount, commission_rate, commission_amount, asset,
    status, evidence_url, verified_by, verified_at
  )
  VALUES (
    v_referrer, p_referred_user_id, trim(p_source_provider), trim(p_provider_event_id),
    p_gross_verified_amount, p_commission_rate,
    round(p_gross_verified_amount * p_commission_rate / 100, 8),
    upper(trim(p_asset)), 'pending', trim(p_evidence_url), auth.uid(), now()
  )
  RETURNING id INTO v_id;

  INSERT INTO public.crypto_audit_events(actor_user_id, action, target_type, target_id, metadata)
  VALUES (
    auth.uid(), 'referral_commission_created', 'crypto_referral_commissions', v_id::text,
    jsonb_build_object(
      'provider', trim(p_source_provider),
      'provider_event_id', trim(p_provider_event_id),
      'referred_user_id', p_referred_user_id,
      'asset', upper(trim(p_asset))
    )
  );
  RETURN v_id;
END;
$function$;

CREATE OR REPLACE FUNCTION public.admin_update_referral_commission(
  p_id uuid,
  p_status text,
  p_payout_reference text DEFAULT NULL
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  v_actor uuid := auth.uid();
  v_old public.crypto_referral_commissions%rowtype;
BEGIN
  IF v_actor IS NULL OR NOT public.has_role(v_actor, 'admin'::public.app_role) THEN
    RAISE EXCEPTION 'Forbidden: administrator access required.' USING errcode = '42501';
  END IF;
  IF p_status NOT IN ('approved', 'reversed', 'paid') THEN
    RAISE EXCEPTION 'Unsupported commission status.' USING errcode = '22023';
  END IF;
  IF p_payout_reference IS NOT NULL AND length(btrim(p_payout_reference)) > 200 THEN
    RAISE EXCEPTION 'Payout reference is too long.' USING errcode = '22023';
  END IF;

  SELECT * INTO v_old
  FROM public.crypto_referral_commissions
  WHERE id = p_id
  FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Commission record not found.' USING errcode = 'P0002';
  END IF;
  IF v_old.status IN ('paid', 'reversed') THEN
    RAISE EXCEPTION 'Paid or reversed commissions are closed.' USING errcode = '55000';
  END IF;
  IF p_status = 'paid' AND (
    v_old.status <> 'approved' OR p_payout_reference IS NULL OR length(btrim(p_payout_reference)) < 4
  ) THEN
    RAISE EXCEPTION 'Approve first and provide a real payment reference before marking paid.' USING errcode = '22023';
  END IF;
  IF p_status = 'approved' AND v_old.status <> 'pending' THEN
    RAISE EXCEPTION 'Only pending commissions can be approved.' USING errcode = '55000';
  END IF;
  IF p_status = 'reversed' AND v_old.status <> 'pending' THEN
    RAISE EXCEPTION 'Only pending commissions can be reversed.' USING errcode = '55000';
  END IF;

  UPDATE public.crypto_referral_commissions
  SET status = p_status,
      payout_reference = CASE WHEN p_status = 'paid' THEN btrim(p_payout_reference) ELSE payout_reference END,
      paid_at = CASE WHEN p_status = 'paid' THEN now() ELSE paid_at END
  WHERE id = p_id;

  INSERT INTO public.crypto_audit_events(actor_user_id, action, target_type, target_id, metadata)
  VALUES (
    v_actor, 'referral_commission_status_updated', 'crypto_referral_commissions', p_id::text,
    jsonb_build_object(
      'previous_status', v_old.status,
      'new_status', p_status,
      'commission_amount', v_old.commission_amount,
      'asset', v_old.asset,
      'payout_reference_provided', (p_status = 'paid')
    )
  );
END;
$function$;

-- Only authenticated administrators may invoke these mutation RPCs.
REVOKE ALL ON FUNCTION public.admin_update_crypto_withdrawal(uuid, text, text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_update_crypto_withdrawal(uuid, text, text, text) TO authenticated;
REVOKE ALL ON FUNCTION public.create_verified_referral_commission(uuid, text, text, numeric, numeric, text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.create_verified_referral_commission(uuid, text, text, numeric, numeric, text, text) TO authenticated;
REVOKE ALL ON FUNCTION public.admin_update_referral_commission(uuid, text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_update_referral_commission(uuid, text, text) TO authenticated;
