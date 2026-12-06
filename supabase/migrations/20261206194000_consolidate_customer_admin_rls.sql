-- Consolidate overlapping customer/admin RLS policies without changing access boundaries.
-- Admins retain full management access; customers retain only their own read/evidence flows.

-- orders: one combined SELECT policy; explicit admin-only writes.
drop policy if exists "Admins manage all orders" on public.orders;
drop policy if exists "Customers read own orders" on public.orders;
create policy "Admins and customers read permitted orders"
  on public.orders for select to authenticated
  using (
    user_id = (select auth.uid())
    or public.has_role((select auth.uid()), 'admin'::public.app_role)
  );
create policy "Admins insert orders"
  on public.orders for insert to authenticated
  with check (public.has_role((select auth.uid()), 'admin'::public.app_role));
create policy "Admins update orders"
  on public.orders for update to authenticated
  using (public.has_role((select auth.uid()), 'admin'::public.app_role))
  with check (public.has_role((select auth.uid()), 'admin'::public.app_role));
create policy "Admins delete orders"
  on public.orders for delete to authenticated
  using (public.has_role((select auth.uid()), 'admin'::public.app_role));

-- order_items: customers read only items belonging to their own orders.
drop policy if exists "Admins manage all order items" on public.order_items;
drop policy if exists "Customers read items in own orders" on public.order_items;
create policy "Admins and customers read permitted order items"
  on public.order_items for select to authenticated
  using (
    public.has_role((select auth.uid()), 'admin'::public.app_role)
    or exists (
      select 1 from public.orders o
      where o.id = order_items.order_id
        and o.user_id = (select auth.uid())
    )
  );
create policy "Admins insert order items"
  on public.order_items for insert to authenticated
  with check (public.has_role((select auth.uid()), 'admin'::public.app_role));
create policy "Admins update order items"
  on public.order_items for update to authenticated
  using (public.has_role((select auth.uid()), 'admin'::public.app_role))
  with check (public.has_role((select auth.uid()), 'admin'::public.app_role));
create policy "Admins delete order items"
  on public.order_items for delete to authenticated
  using (public.has_role((select auth.uid()), 'admin'::public.app_role));

-- payment_requests: preserve customer create/read/evidence-submit restrictions.
drop policy if exists "Admins manage all payment requests" on public.payment_requests;
drop policy if exists "Customers create own awaiting payment requests" on public.payment_requests;
drop policy if exists "Customers read own payment requests" on public.payment_requests;
drop policy if exists "Customers submit evidence for own payment requests" on public.payment_requests;
create policy "Admins and customers read permitted payment requests"
  on public.payment_requests for select to authenticated
  using (
    user_id = (select auth.uid())
    or public.has_role((select auth.uid()), 'admin'::public.app_role)
  );
create policy "Admins and customers create permitted payment requests"
  on public.payment_requests for insert to authenticated
  with check (
    public.has_role((select auth.uid()), 'admin'::public.app_role)
    or (
      user_id = (select auth.uid())
      and status = 'awaiting_payment'::public.payment_status
      and verified_at is null
      and verified_by is null
    )
  );
create policy "Admins and customers update permitted payment requests"
  on public.payment_requests for update to authenticated
  using (
    public.has_role((select auth.uid()), 'admin'::public.app_role)
    or (
      user_id = (select auth.uid())
      and status = 'awaiting_payment'::public.payment_status
    )
  )
  with check (
    public.has_role((select auth.uid()), 'admin'::public.app_role)
    or (
      user_id = (select auth.uid())
      and status = 'submitted'::public.payment_status
      and verified_at is null
      and verified_by is null
    )
  );
create policy "Admins delete payment requests"
  on public.payment_requests for delete to authenticated
  using (public.has_role((select auth.uid()), 'admin'::public.app_role));

-- profiles: a single SELECT policy for self or admin; keep self-only writes intact.
drop policy if exists "Admins read all profiles" on public.profiles;
drop policy if exists "Users can view their own profile" on public.profiles;
create policy "Admins and users read permitted profiles"
  on public.profiles for select to authenticated
  using (
    id = (select auth.uid())
    or public.has_role((select auth.uid()), 'admin'::public.app_role)
  );
