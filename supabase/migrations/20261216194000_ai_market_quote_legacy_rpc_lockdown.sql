-- Remove legacy public quote RPC overloads that bypass the trusted server HMAC rate limiter.
-- The only remaining lookup/respond RPCs accept a trusted IP digest and are executable
-- exclusively by service_role; public traffic must go through server functions.
drop function if exists public.lookup_marketplace_order_quote(text, text);
drop function if exists public.respond_to_marketplace_order_quote(text, text, text);

revoke all on function public.lookup_marketplace_order_quote(text, text, text)
  from public, anon, authenticated;
grant execute on function public.lookup_marketplace_order_quote(text, text, text)
  to service_role;

revoke all on function public.respond_to_marketplace_order_quote(text, text, text, text)
  from public, anon, authenticated;
grant execute on function public.respond_to_marketplace_order_quote(text, text, text, text)
  to service_role;
