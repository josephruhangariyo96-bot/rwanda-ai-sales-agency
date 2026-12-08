-- Preserve public reads of verified networks and admin management while
-- avoiding two permissive SELECT policies for authenticated users.
DROP POLICY IF EXISTS "Crypto admins manage proof of work networks"
  ON public.crypto_pow_networks;
DROP POLICY IF EXISTS "Public can read verified proof of work networks"
  ON public.crypto_pow_networks;

CREATE POLICY "Read verified proof of work networks or manage as admin"
  ON public.crypto_pow_networks
  FOR SELECT
  TO anon, authenticated
  USING (
    verification_status = 'verified_protocol'
    OR (
      (SELECT auth.uid()) IS NOT NULL
      AND public.has_role((SELECT auth.uid()), 'admin'::public.app_role)
    )
  );

CREATE POLICY "Crypto admins insert proof of work networks"
  ON public.crypto_pow_networks
  FOR INSERT
  TO authenticated
  WITH CHECK (public.has_role((SELECT auth.uid()), 'admin'::public.app_role));

CREATE POLICY "Crypto admins update proof of work networks"
  ON public.crypto_pow_networks
  FOR UPDATE
  TO authenticated
  USING (public.has_role((SELECT auth.uid()), 'admin'::public.app_role))
  WITH CHECK (public.has_role((SELECT auth.uid()), 'admin'::public.app_role));

CREATE POLICY "Crypto admins delete proof of work networks"
  ON public.crypto_pow_networks
  FOR DELETE
  TO authenticated
  USING (public.has_role((SELECT auth.uid()), 'admin'::public.app_role));
