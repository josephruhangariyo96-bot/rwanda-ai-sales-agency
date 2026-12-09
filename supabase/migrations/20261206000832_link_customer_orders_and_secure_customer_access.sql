
alter table public.orders
  add column user_id uuid references auth.users(id) on delete set null;

alter table public.payment_requests
  add column user_id uuid references auth.users(id) on delete set null;

create index orders_user_id_idx on public.orders(user_id);
create index payment_requests_user_id_idx on public.payment_requests(user_id);

-- Profiles: allow administrators to view customer profiles.
create policy "Admins read all profiles"
on public.profiles for select
to authenticated
using ((select public.has_role((select auth.uid()), 'admin'::public.app_role)));

-- Orders: customers can create and view only their own orders.
grant select, insert on public.orders to authenticated;
grant select, insert on public.order_items to authenticated;
grant select, insert, update on public.payment_requests to authenticated;

create policy "Customers read own orders"
on public.orders for select
to authenticated
using (user_id = (select auth.uid()));

create policy "Customers create own pending orders"
on public.orders for insert
to authenticated
with check (
  user_id = (select auth.uid())
  and status = 'pending'
);

create policy "Admins manage all orders"
on public.orders for all
to authenticated
using ((select public.has_role((select auth.uid()), 'admin'::public.app_role)))
with check ((select public.has_role((select auth.uid()), 'admin'::public.app_role)));

create policy "Customers read items in own orders"
on public.order_items for select
to authenticated
using (
  exists (
    select 1 from public.orders o
    where o.id = order_items.order_id
      and o.user_id = (select auth.uid())
  )
);

create policy "Customers add items to own pending orders"
on public.order_items for insert
to authenticated
with check (
  exists (
    select 1 from public.orders o
    where o.id = order_items.order_id
      and o.user_id = (select auth.uid())
      and o.status = 'pending'
  )
);

create policy "Admins manage all order items"
on public.order_items for all
to authenticated
using ((select public.has_role((select auth.uid()), 'admin'::public.app_role)))
with check ((select public.has_role((select auth.uid()), 'admin'::public.app_role)));

-- Payment requests: customer can create, view and submit payment evidence
-- only for their own request. Column grants prevent editing price or verification fields.
grant select, insert on public.payment_requests to authenticated;
revoke update on public.payment_requests from authenticated;
grant update (payer_momo_number, momo_transaction_id, crypto_network, crypto_tx_hash, status)
on public.payment_requests to authenticated;

create policy "Customers read own payment requests"
on public.payment_requests for select
to authenticated
using (user_id = (select auth.uid()));

create policy "Customers create own awaiting payment requests"
on public.payment_requests for insert
to authenticated
with check (
  user_id = (select auth.uid())
  and status = 'awaiting_payment'
  and verified_at is null
  and verified_by is null
);

create policy "Customers submit evidence for own payment requests"
on public.payment_requests for update
to authenticated
using (
  user_id = (select auth.uid())
  and status = 'awaiting_payment'
)
with check (
  user_id = (select auth.uid())
  and status = 'submitted'
  and verified_at is null
  and verified_by is null
);

create policy "Admins manage all payment requests"
on public.payment_requests for all
to authenticated
using ((select public.has_role((select auth.uid()), 'admin'::public.app_role)))
with check ((select public.has_role((select auth.uid()), 'admin'::public.app_role)));
