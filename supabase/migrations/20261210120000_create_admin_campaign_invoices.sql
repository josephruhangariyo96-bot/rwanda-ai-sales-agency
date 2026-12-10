-- Draft foundation for campaign-specific quotes and Admin-controlled payment approval.
-- This migration is authored in a Draft PR only; do not apply until migration history is reconciled.
CREATE TABLE IF NOT EXISTS public.campaign_invoices (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  lead_id uuid NOT NULL REFERENCES public.leads(id) ON DELETE RESTRICT,
  reference text NOT NULL UNIQUE,
  customer_name text NOT NULL CHECK (length(btrim(customer_name)) BETWEEN 2 AND 100),
  customer_email text NOT NULL CHECK (length(customer_email) BETWEEN 3 AND 255),
  description text NOT NULL CHECK (length(btrim(description)) BETWEEN 10 AND 2000),
  service_fee_usd numeric(12,2) NOT NULL CHECK (service_fee_usd >= 0),
  ad_budget_usd numeric(12,2) NOT NULL DEFAULT 0 CHECK (ad_budget_usd >= 0),
  total_usd numeric(12,2) GENERATED ALWAYS AS (service_fee_usd + ad_budget_usd) STORED,
  status text NOT NULL DEFAULT 'quoted'
    CHECK (status IN ('quoted','awaiting_payment','proof_submitted','verified','rejected','expired','cancelled')),
  payment_method text CHECK (payment_method IN ('momo','crypto')),
  payer_momo_number text,
  momo_transaction_id text,
  crypto_tx_hash text,
  admin_notes text CHECK (admin_notes IS NULL OR length(admin_notes) <= 2000),
  quote_expires_at timestamptz,
  verified_at timestamptz,
  verified_by uuid REFERENCES auth.users(id) ON DELETE RESTRICT,
  created_by uuid NOT NULL REFERENCES auth.users(id) ON DELETE RESTRICT,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CHECK (service_fee_usd + ad_budget_usd <= 1000000),
  CHECK (
    (status <> 'verified') OR
    (verified_at IS NOT NULL AND verified_by IS NOT NULL AND
      (nullif(btrim(momo_transaction_id),'') IS NOT NULL OR nullif(btrim(crypto_tx_hash),'') IS NOT NULL))
  )
);

CREATE INDEX IF NOT EXISTS campaign_invoices_lead_id_idx ON public.campaign_invoices(lead_id);
CREATE INDEX IF NOT EXISTS campaign_invoices_status_created_idx ON public.campaign_invoices(status, created_at DESC);
CREATE UNIQUE INDEX IF NOT EXISTS campaign_invoices_momo_tx_unique
  ON public.campaign_invoices(lower(btrim(momo_transaction_id)))
  WHERE momo_transaction_id IS NOT NULL AND btrim(momo_transaction_id) <> '';
CREATE UNIQUE INDEX IF NOT EXISTS campaign_invoices_crypto_tx_unique
  ON public.campaign_invoices(lower(btrim(crypto_tx_hash)))
  WHERE crypto_tx_hash IS NOT NULL AND btrim(crypto_tx_hash) <> '';

ALTER TABLE public.campaign_invoices ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.campaign_invoices FROM anon, authenticated;
GRANT SELECT ON TABLE public.campaign_invoices TO authenticated;
CREATE POLICY "Admins read campaign invoices"
  ON public.campaign_invoices FOR SELECT TO authenticated
  USING (public.has_role((SELECT auth.uid()), 'admin'::public.app_role));

CREATE TABLE IF NOT EXISTS public.campaign_invoice_audit_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  invoice_id uuid NOT NULL REFERENCES public.campaign_invoices(id) ON DELETE RESTRICT,
  actor_user_id uuid REFERENCES auth.users(id) ON DELETE RESTRICT,
  action text NOT NULL CHECK (action IN ('issued','awaiting_payment','proof_submitted','verified','rejected','cancelled','expired')),
  previous_status text,
  new_status text NOT NULL,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.campaign_invoice_audit_events ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.campaign_invoice_audit_events FROM anon, authenticated;
GRANT SELECT ON TABLE public.campaign_invoice_audit_events TO authenticated;
CREATE POLICY "Admins read campaign invoice audit events"
  ON public.campaign_invoice_audit_events FOR SELECT TO authenticated
  USING (public.has_role((SELECT auth.uid()), 'admin'::public.app_role));

CREATE OR REPLACE FUNCTION public.admin_issue_campaign_invoice(
  p_lead_id uuid,
  p_service_fee_usd numeric,
  p_ad_budget_usd numeric,
  p_description text,
  p_expires_at timestamptz DEFAULT NULL
) RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  v_actor uuid := auth.uid();
  v_lead public.leads%rowtype;
  v_reference text;
  v_id uuid;
BEGIN
  IF v_actor IS NULL OR NOT public.has_role(v_actor, 'admin'::public.app_role) THEN
    RAISE EXCEPTION 'Administrator access required.' USING errcode = '42501';
  END IF;
  IF p_service_fee_usd IS NULL OR p_ad_budget_usd IS NULL
    OR p_service_fee_usd < 0 OR p_ad_budget_usd < 0
    OR p_service_fee_usd + p_ad_budget_usd > 1000000
    OR length(btrim(coalesce(p_description,''))) NOT BETWEEN 10 AND 2000
    OR (p_expires_at IS NOT NULL AND p_expires_at <= now()) THEN
    RAISE EXCEPTION 'Invalid campaign quote.' USING errcode = '22023';
  END IF;
  SELECT * INTO v_lead FROM public.leads WHERE id = p_lead_id FOR UPDATE;
  IF NOT FOUND OR coalesce(v_lead.service,'') NOT IN ('marketing','campaign-advertising') THEN
    RAISE EXCEPTION 'Advertising enquiry not found.' USING errcode = 'P0002';
  END IF;
  v_reference := 'RAS-AD-' || upper(substr(replace(gen_random_uuid()::text,'-',''),1,8));
  INSERT INTO public.campaign_invoices(
    lead_id, reference, customer_name, customer_email, description,
    service_fee_usd, ad_budget_usd, quote_expires_at, created_by
  ) VALUES (
    v_lead.id, v_reference, v_lead.name, lower(v_lead.email), btrim(p_description),
    p_service_fee_usd, p_ad_budget_usd, p_expires_at, v_actor
  ) RETURNING id INTO v_id;
  INSERT INTO public.campaign_invoice_audit_events(invoice_id,actor_user_id,action,new_status,metadata)
  VALUES (v_id,v_actor,'issued','quoted',jsonb_build_object('service_fee_usd',p_service_fee_usd,'ad_budget_usd',p_ad_budget_usd));
  RETURN jsonb_build_object('id',v_id,'reference',v_reference,'service_fee_usd',p_service_fee_usd,
    'ad_budget_usd',p_ad_budget_usd,'total_usd',p_service_fee_usd+p_ad_budget_usd,'status','quoted');
END;
$function$;

CREATE OR REPLACE FUNCTION public.admin_set_campaign_invoice_status(
  p_invoice_id uuid,
  p_status text,
  p_admin_notes text DEFAULT NULL
) RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  v_actor uuid := auth.uid();
  v_invoice public.campaign_invoices%rowtype;
BEGIN
  IF v_actor IS NULL OR NOT public.has_role(v_actor, 'admin'::public.app_role) THEN
    RAISE EXCEPTION 'Administrator access required.' USING errcode = '42501';
  END IF;
  IF p_status NOT IN ('awaiting_payment','verified','rejected','cancelled','expired')
    OR (p_admin_notes IS NOT NULL AND length(p_admin_notes) > 2000) THEN
    RAISE EXCEPTION 'Invalid invoice status.' USING errcode = '22023';
  END IF;
  SELECT * INTO v_invoice FROM public.campaign_invoices WHERE id = p_invoice_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Invoice not found.' USING errcode = 'P0002'; END IF;
  IF p_status = 'verified' AND (
    v_invoice.status <> 'proof_submitted' OR
    (nullif(btrim(v_invoice.momo_transaction_id),'') IS NULL AND
     nullif(btrim(v_invoice.crypto_tx_hash),'') IS NULL)
  ) THEN
    RAISE EXCEPTION 'Only a submitted payment proof can be verified.' USING errcode = '55000';
  END IF;
  UPDATE public.campaign_invoices
  SET status = p_status,
      admin_notes = coalesce(p_admin_notes,admin_notes),
      verified_at = CASE WHEN p_status='verified' THEN now() ELSE NULL END,
      verified_by = CASE WHEN p_status='verified' THEN v_actor ELSE NULL END,
      updated_at = now()
  WHERE id = p_invoice_id;
  INSERT INTO public.campaign_invoice_audit_events(
    invoice_id,actor_user_id,action,previous_status,new_status,metadata
  ) VALUES (
    p_invoice_id,v_actor,p_status,v_invoice.status,p_status,
    jsonb_build_object('method',v_invoice.payment_method,
      'transaction_reference_present',
      (nullif(btrim(v_invoice.momo_transaction_id),'') IS NOT NULL OR
       nullif(btrim(v_invoice.crypto_tx_hash),'') IS NOT NULL))
  );
END;
$function$;

REVOKE ALL ON FUNCTION public.admin_issue_campaign_invoice(uuid,numeric,numeric,text,timestamptz) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.admin_set_campaign_invoice_status(uuid,text,text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_issue_campaign_invoice(uuid,numeric,numeric,text,timestamptz) TO authenticated;
GRANT EXECUTE ON FUNCTION public.admin_set_campaign_invoice_status(uuid,text,text) TO authenticated;

COMMENT ON TABLE public.campaign_invoices IS
  'Admin-issued advertising quotes. Payment proof and verification are deliberately separate from AI estimates; no automatic ad spend or campaign activation.';


-- Customer-safe invoice lookup: reveals invoice terms only when reference and email match.
CREATE OR REPLACE FUNCTION public.lookup_campaign_invoice(p_reference text, p_email text)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE v_invoice public.campaign_invoices%rowtype;
BEGIN
  IF p_reference IS NULL OR p_reference !~* '^RAS-AD-[A-Z0-9]{8}$'
    OR p_email IS NULL OR length(p_email) > 255
    OR p_email !~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$' THEN
    RETURN jsonb_build_object('ok',false,'error','not_found');
  END IF;
  SELECT * INTO v_invoice FROM public.campaign_invoices
  WHERE reference = upper(btrim(p_reference))
    AND customer_email = lower(btrim(p_email));
  IF NOT FOUND THEN RETURN jsonb_build_object('ok',false,'error','not_found'); END IF;
  IF v_invoice.quote_expires_at IS NOT NULL AND v_invoice.quote_expires_at <= now()
    AND v_invoice.status IN ('quoted','awaiting_payment') THEN
    UPDATE public.campaign_invoices SET status='expired',updated_at=now() WHERE id=v_invoice.id;
    v_invoice.status := 'expired';
  END IF;
  RETURN jsonb_build_object(
    'ok',true,'reference',v_invoice.reference,'description',v_invoice.description,
    'serviceFeeUsd',v_invoice.service_fee_usd,'adBudgetUsd',v_invoice.ad_budget_usd,
    'totalUsd',v_invoice.total_usd,'status',v_invoice.status,
    'paymentMethod',v_invoice.payment_method,'expiresAt',v_invoice.quote_expires_at
  );
END;
$function$;

CREATE OR REPLACE FUNCTION public.submit_campaign_invoice_momo_proof(
  p_reference text, p_email text, p_payer_number text, p_transaction_id text
) RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE v_invoice public.campaign_invoices%rowtype; v_tx text; v_number text;
BEGIN
  v_tx := btrim(coalesce(p_transaction_id,''));
  v_number := btrim(coalesce(p_payer_number,''));
  IF p_reference IS NULL OR p_reference !~* '^RAS-AD-[A-Z0-9]{8}$'
    OR p_email IS NULL OR length(p_email)>255
    OR p_email !~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$'
    OR v_number !~ '^\+?[0-9 ]{9,16}
    OR length(v_tx)<4 OR length(v_tx)>40 OR v_tx !~ '^[A-Za-z0-9.-]+$' THEN
    RETURN jsonb_build_object('ok',false,'error','not_found');
  END IF;
  SELECT * INTO v_invoice FROM public.campaign_invoices
  WHERE reference=upper(btrim(p_reference)) AND customer_email=lower(btrim(p_email))
  FOR UPDATE;
  IF NOT FOUND OR v_invoice.status <> 'awaiting_payment'
    OR (v_invoice.quote_expires_at IS NOT NULL AND v_invoice.quote_expires_at <= now()) THEN
    RETURN jsonb_build_object('ok',false,'error','invalid_state');
  END IF;
  UPDATE public.campaign_invoices SET payment_method='momo',payer_momo_number=v_number,
    momo_transaction_id=v_tx,status='proof_submitted',updated_at=now() WHERE id=v_invoice.id;
  INSERT INTO public.campaign_invoice_audit_events(invoice_id,actor_user_id,action,previous_status,new_status,metadata)
  VALUES (v_invoice.id,NULL,'proof_submitted','awaiting_payment','proof_submitted',
    jsonb_build_object('method','momo','transaction_reference_present',true));
  RETURN jsonb_build_object('ok',true);
EXCEPTION WHEN unique_violation THEN
  RETURN jsonb_build_object('ok',false,'error','duplicate_transaction');
WHEN OTHERS THEN
  RETURN jsonb_build_object('ok',false,'error','server');
END;
$function$;

CREATE OR REPLACE FUNCTION public.submit_campaign_invoice_crypto_proof(
  p_reference text, p_email text, p_tx_hash text
) RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE v_invoice public.campaign_invoices%rowtype; v_hash text; v_settings public.site_settings%rowtype;
BEGIN
  v_hash := lower(btrim(coalesce(p_tx_hash,'')));
  IF p_reference IS NULL OR p_reference !~* '^RAS-AD-[A-Z0-9]{8}$'
    OR p_email IS NULL OR length(p_email)>255
    OR p_email !~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$'
    OR v_hash !~ '^[0-9a-f]{64}$' THEN
    RETURN jsonb_build_object('ok',false,'error','not_found');
  END IF;
  SELECT * INTO v_settings FROM public.site_settings WHERE id=1;
  IF NOT coalesce(v_settings.crypto_enabled,false)
    OR coalesce(v_settings.crypto_network,'') <> 'TRC20'
    OR coalesce(v_settings.crypto_wallet_address,'') !~ '^T[1-9A-HJ-NP-Za-km-z]{33}$' THEN
    RETURN jsonb_build_object('ok',false,'error','crypto_disabled');
  END IF;
  SELECT * INTO v_invoice FROM public.campaign_invoices
  WHERE reference=upper(btrim(p_reference)) AND customer_email=lower(btrim(p_email))
  FOR UPDATE;
  IF NOT FOUND OR v_invoice.status <> 'awaiting_payment'
    OR (v_invoice.quote_expires_at IS NOT NULL AND v_invoice.quote_expires_at <= now()) THEN
    RETURN jsonb_build_object('ok',false,'error','invalid_state');
  END IF;
  UPDATE public.campaign_invoices SET payment_method='crypto',crypto_tx_hash=v_hash,
    status='proof_submitted',updated_at=now() WHERE id=v_invoice.id;
  INSERT INTO public.campaign_invoice_audit_events(invoice_id,actor_user_id,action,previous_status,new_status,metadata)
  VALUES (v_invoice.id,NULL,'proof_submitted','awaiting_payment','proof_submitted',
    jsonb_build_object('method','crypto','transaction_reference_present',true));
  RETURN jsonb_build_object('ok',true);
EXCEPTION WHEN unique_violation THEN
  RETURN jsonb_build_object('ok',false,'error','duplicate_transaction');
WHEN OTHERS THEN
  RETURN jsonb_build_object('ok',false,'error','server');
END;
$function$;

REVOKE ALL ON FUNCTION public.lookup_campaign_invoice(text,text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.submit_campaign_invoice_momo_proof(text,text,text,text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.submit_campaign_invoice_crypto_proof(text,text,text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.lookup_campaign_invoice(text,text) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.submit_campaign_invoice_momo_proof(text,text,text,text) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.submit_campaign_invoice_crypto_proof(text,text,text) TO anon, authenticated;

    OR length(v_tx)<4 OR length(v_tx)>40 OR v_tx !~ '^[A-Za-z0-9.-]+$' THEN
    RETURN jsonb_build_object('ok',false,'error','not_found');
  END IF;
  SELECT * INTO v_invoice FROM public.campaign_invoices
  WHERE reference=upper(btrim(p_reference)) AND customer_email=lower(btrim(p_email))
  FOR UPDATE;
  IF NOT FOUND OR v_invoice.status <> 'awaiting_payment'
    OR (v_invoice.quote_expires_at IS NOT NULL AND v_invoice.quote_expires_at <= now()) THEN
    RETURN jsonb_build_object('ok',false,'error','invalid_state');
  END IF;
  UPDATE public.campaign_invoices SET payment_method='momo',payer_momo_number=v_number,
    momo_transaction_id=v_tx,status='proof_submitted',updated_at=now() WHERE id=v_invoice.id;
  RETURN jsonb_build_object('ok',true);
EXCEPTION WHEN unique_violation THEN
  RETURN jsonb_build_object('ok',false,'error','duplicate_transaction');
WHEN OTHERS THEN
  RETURN jsonb_build_object('ok',false,'error','server');
END;
$function$;

CREATE OR REPLACE FUNCTION public.submit_campaign_invoice_crypto_proof(
  p_reference text, p_email text, p_tx_hash text
) RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE v_invoice public.campaign_invoices%rowtype; v_hash text; v_settings public.site_settings%rowtype;
BEGIN
  v_hash := lower(btrim(coalesce(p_tx_hash,'')));
  IF p_reference IS NULL OR p_reference !~* '^RAS-AD-[A-Z0-9]{8}$'
    OR p_email IS NULL OR length(p_email)>255
    OR p_email !~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$'
    OR v_hash !~ '^[0-9a-f]{64}$' THEN
    RETURN jsonb_build_object('ok',false,'error','not_found');
  END IF;
  SELECT * INTO v_settings FROM public.site_settings WHERE id=1;
  IF NOT coalesce(v_settings.crypto_enabled,false)
    OR coalesce(v_settings.crypto_network,'') <> 'TRC20'
    OR coalesce(v_settings.crypto_wallet_address,'') !~ '^T[1-9A-HJ-NP-Za-km-z]{33}$' THEN
    RETURN jsonb_build_object('ok',false,'error','crypto_disabled');
  END IF;
  SELECT * INTO v_invoice FROM public.campaign_invoices
  WHERE reference=upper(btrim(p_reference)) AND customer_email=lower(btrim(p_email))
  FOR UPDATE;
  IF NOT FOUND OR v_invoice.status <> 'awaiting_payment'
    OR (v_invoice.quote_expires_at IS NOT NULL AND v_invoice.quote_expires_at <= now()) THEN
    RETURN jsonb_build_object('ok',false,'error','invalid_state');
  END IF;
  UPDATE public.campaign_invoices SET payment_method='crypto',crypto_tx_hash=v_hash,
    status='proof_submitted',updated_at=now() WHERE id=v_invoice.id;
  RETURN jsonb_build_object('ok',true);
EXCEPTION WHEN unique_violation THEN
  RETURN jsonb_build_object('ok',false,'error','duplicate_transaction');
WHEN OTHERS THEN
  RETURN jsonb_build_object('ok',false,'error','server');
END;
$function$;

REVOKE ALL ON FUNCTION public.lookup_campaign_invoice(text,text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.submit_campaign_invoice_momo_proof(text,text,text,text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.submit_campaign_invoice_crypto_proof(text,text,text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.lookup_campaign_invoice(text,text) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.submit_campaign_invoice_momo_proof(text,text,text,text) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.submit_campaign_invoice_crypto_proof(text,text,text) TO anon, authenticated;
