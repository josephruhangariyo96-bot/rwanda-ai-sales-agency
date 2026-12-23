-- Consolidate overlapping permissive policies without broadening access.
-- Admin ALL policies are split into command-specific policies so member/public
-- read and seller draft workflows share one predicate per table/action.

-- Mining profit settlements: admins or the settlement's member may read.
DROP POLICY IF EXISTS "Admins can read all mining profit settlements"
  ON public.crypto_mining_profit_settlements;
DROP POLICY IF EXISTS "Members can read own mining profit settlements"
  ON public.crypto_mining_profit_settlements;
CREATE POLICY "Admins and members read mining profit settlements"
  ON public.crypto_mining_profit_settlements
  FOR SELECT TO authenticated
  USING (
    (SELECT public.has_role((SELECT auth.uid()), 'admin'::public.app_role))
    OR member_user_id = (SELECT auth.uid())
  );

-- Seller products: public catalog visibility, seller ownership and admin
-- access are combined per action. Admin writes remain unrestricted; sellers
-- remain limited to their own unreviewed drafts.
DROP POLICY IF EXISTS "Admins can manage seller products"
  ON public.marketplace_seller_products;
DROP POLICY IF EXISTS "Approved sellers can create own draft products"
  ON public.marketplace_seller_products;
DROP POLICY IF EXISTS "Public can read active approved seller products"
  ON public.marketplace_seller_products;
DROP POLICY IF EXISTS "Sellers can read own products"
  ON public.marketplace_seller_products;
DROP POLICY IF EXISTS "Approved sellers can update own draft products"
  ON public.marketplace_seller_products;

-- Keep the anonymous catalog policy free of authenticated-only helpers.
CREATE POLICY "Public can read active approved seller products"
  ON public.marketplace_seller_products
  FOR SELECT TO anon
  USING (
    status = 'active'
    AND EXISTS (
      SELECT 1 FROM public.marketplace_sellers s
      WHERE s.id = marketplace_seller_products.seller_id
        AND s.status = 'approved'
    )
  );

CREATE POLICY "Sellers and admins read seller products"
  ON public.marketplace_seller_products
  FOR SELECT TO authenticated
  USING (
    (SELECT public.has_role((SELECT auth.uid()), 'admin'::public.app_role))
    OR (
      status = 'active'
      AND EXISTS (
        SELECT 1 FROM public.marketplace_sellers s
        WHERE s.id = marketplace_seller_products.seller_id
          AND s.status = 'approved'
      )
    )
    OR EXISTS (
      SELECT 1 FROM public.marketplace_sellers s
      WHERE s.id = marketplace_seller_products.seller_id
        AND s.user_id = (SELECT auth.uid())
    )
  );

CREATE POLICY "Approved sellers and admins create seller products"
  ON public.marketplace_seller_products
  FOR INSERT TO authenticated
  WITH CHECK (
    (SELECT public.has_role((SELECT auth.uid()), 'admin'::public.app_role))
    OR (
      status = 'draft'
      AND reviewed_by IS NULL
      AND reviewed_at IS NULL
      AND EXISTS (
        SELECT 1 FROM public.marketplace_sellers s
        WHERE s.id = marketplace_seller_products.seller_id
          AND s.user_id = (SELECT auth.uid())
          AND s.status = 'approved'
      )
    )
  );

CREATE POLICY "Approved sellers and admins update seller products"
  ON public.marketplace_seller_products
  FOR UPDATE TO authenticated
  USING (
    (SELECT public.has_role((SELECT auth.uid()), 'admin'::public.app_role))
    OR (
      status = 'draft'
      AND EXISTS (
        SELECT 1 FROM public.marketplace_sellers s
        WHERE s.id = marketplace_seller_products.seller_id
          AND s.user_id = (SELECT auth.uid())
          AND s.status = 'approved'
      )
    )
  )
  WITH CHECK (
    (SELECT public.has_role((SELECT auth.uid()), 'admin'::public.app_role))
    OR (
      status = 'draft'
      AND reviewed_by IS NULL
      AND reviewed_at IS NULL
      AND EXISTS (
        SELECT 1 FROM public.marketplace_sellers s
        WHERE s.id = marketplace_seller_products.seller_id
          AND s.user_id = (SELECT auth.uid())
          AND s.status = 'approved'
      )
    )
  );

CREATE POLICY "Admins delete seller products"
  ON public.marketplace_seller_products
  FOR DELETE TO authenticated
  USING ((SELECT public.has_role((SELECT auth.uid()), 'admin'::public.app_role)));

-- Seller settlements: one combined read rule; all writes remain admin-only.
DROP POLICY IF EXISTS "Admins can manage seller settlements"
  ON public.marketplace_seller_settlements;
DROP POLICY IF EXISTS "Sellers can read own settlements"
  ON public.marketplace_seller_settlements;
DROP POLICY IF EXISTS "Admins can read seller settlements"
  ON public.marketplace_seller_settlements;
CREATE POLICY "Sellers and admins read own settlements"
  ON public.marketplace_seller_settlements
  FOR SELECT TO authenticated
  USING (
    (SELECT public.has_role((SELECT auth.uid()), 'admin'::public.app_role))
    OR EXISTS (
      SELECT 1 FROM public.marketplace_sellers s
      WHERE s.id = marketplace_seller_settlements.seller_id
        AND s.user_id = (SELECT auth.uid())
    )
  );
CREATE POLICY "Admins insert seller settlements"
  ON public.marketplace_seller_settlements
  FOR INSERT TO authenticated
  WITH CHECK ((SELECT public.has_role((SELECT auth.uid()), 'admin'::public.app_role)));
CREATE POLICY "Admins update seller settlements"
  ON public.marketplace_seller_settlements
  FOR UPDATE TO authenticated
  USING ((SELECT public.has_role((SELECT auth.uid()), 'admin'::public.app_role)))
  WITH CHECK ((SELECT public.has_role((SELECT auth.uid()), 'admin'::public.app_role)));
CREATE POLICY "Admins delete seller settlements"
  ON public.marketplace_seller_settlements
  FOR DELETE TO authenticated
  USING ((SELECT public.has_role((SELECT auth.uid()), 'admin'::public.app_role)));

-- Seller profiles: own profile or admin read; pending self-application or
-- admin insert; profile management after creation remains admin-only.
DROP POLICY IF EXISTS "Admins can manage seller profiles"
  ON public.marketplace_sellers;
DROP POLICY IF EXISTS "Users can apply as sellers"
  ON public.marketplace_sellers;
DROP POLICY IF EXISTS "Sellers can read own seller profile"
  ON public.marketplace_sellers;
CREATE POLICY "Sellers and admins read seller profiles"
  ON public.marketplace_sellers
  FOR SELECT TO authenticated
  USING (
    user_id = (SELECT auth.uid())
    OR (SELECT public.has_role((SELECT auth.uid()), 'admin'::public.app_role))
  );
CREATE POLICY "Users and admins create seller profiles"
  ON public.marketplace_sellers
  FOR INSERT TO authenticated
  WITH CHECK (
    (SELECT public.has_role((SELECT auth.uid()), 'admin'::public.app_role))
    OR (
      user_id = (SELECT auth.uid())
      AND status = 'pending'
      AND reviewed_by IS NULL
      AND reviewed_at IS NULL
    )
  );
CREATE POLICY "Admins update seller profiles"
  ON public.marketplace_sellers
  FOR UPDATE TO authenticated
  USING ((SELECT public.has_role((SELECT auth.uid()), 'admin'::public.app_role)))
  WITH CHECK ((SELECT public.has_role((SELECT auth.uid()), 'admin'::public.app_role)));
CREATE POLICY "Admins delete seller profiles"
  ON public.marketplace_sellers
  FOR DELETE TO authenticated
  USING ((SELECT public.has_role((SELECT auth.uid()), 'admin'::public.app_role)));
