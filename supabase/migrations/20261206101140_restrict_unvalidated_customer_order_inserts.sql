-- Customer-facing order creation is not implemented in the current app.
-- Prevent authenticated customers from inserting arbitrary order prices/totals
-- directly through the Data API. Admins retain their existing management policy.
drop policy if exists "Customers create own pending orders" on public.orders;
drop policy if exists "Customers add items to own pending orders" on public.order_items;
