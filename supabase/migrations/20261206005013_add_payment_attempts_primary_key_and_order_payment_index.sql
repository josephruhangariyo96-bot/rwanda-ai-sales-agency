ALTER TABLE public.payment_access_attempts ADD CONSTRAINT payment_access_attempts_pkey PRIMARY KEY (attempt_key);
CREATE INDEX IF NOT EXISTS orders_payment_request_id_idx ON public.orders (payment_request_id);
