-- Prevent an administrator from reviewing a mining purchase or payment
-- when the administrator is the requester, payer, or linked purchase owner.
-- Keep the authenticated admin gate and require the payment to remain bound
-- to the same non-self-owned parent request for both old and new row states.

DROP POLICY IF EXISTS "Admins review mining purchase requests"
  ON public.crypto_mining_purchase_requests;

CREATE POLICY "Admins review mining purchase requests"
  ON public.crypto_mining_purchase_requests
  FOR UPDATE
  TO authenticated
  USING (
    public.has_role((SELECT auth.uid()), 'admin'::public.app_role)
    AND user_id <> (SELECT auth.uid())
  )
  WITH CHECK (
    public.has_role((SELECT auth.uid()), 'admin'::public.app_role)
    AND user_id <> (SELECT auth.uid())
    AND reviewed_by = (SELECT auth.uid())
    AND reviewed_at IS NOT NULL
  );

DROP POLICY IF EXISTS "Admins verify or reject mining payment proofs"
  ON public.crypto_mining_contract_payments;

CREATE POLICY "Admins verify or reject mining payment proofs"
  ON public.crypto_mining_contract_payments
  FOR UPDATE
  TO authenticated
  USING (
    public.has_role((SELECT auth.uid()), 'admin'::public.app_role)
    AND user_id <> (SELECT auth.uid())
    AND EXISTS (
      SELECT 1
      FROM public.crypto_mining_purchase_requests AS request
      WHERE request.id = crypto_mining_contract_payments.purchase_request_id
        AND request.user_id = crypto_mining_contract_payments.user_id
        AND request.user_id <> (SELECT auth.uid())
    )
  )
  WITH CHECK (
    public.has_role((SELECT auth.uid()), 'admin'::public.app_role)
    AND user_id <> (SELECT auth.uid())
    AND reviewed_by = (SELECT auth.uid())
    AND reviewed_at IS NOT NULL
    AND EXISTS (
      SELECT 1
      FROM public.crypto_mining_purchase_requests AS request
      WHERE request.id = crypto_mining_contract_payments.purchase_request_id
        AND request.user_id = crypto_mining_contract_payments.user_id
        AND request.user_id <> (SELECT auth.uid())
    )
  );
