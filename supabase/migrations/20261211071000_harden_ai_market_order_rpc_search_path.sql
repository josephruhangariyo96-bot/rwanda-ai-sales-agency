-- Keep the public order-intake RPC callable by visitors, but remove writable schemas
-- from its SECURITY DEFINER search path to prevent object-shadowing attacks.
alter function public.submit_marketplace_order_request(text, text, text, text, text, boolean, integer)
  set search_path = pg_catalog;
