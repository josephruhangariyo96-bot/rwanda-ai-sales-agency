drop policy if exists "Admins insert crypto audit events" on public.crypto_audit_events;
create policy "Admins insert crypto audit events"
on public.crypto_audit_events
for insert
to authenticated
with check (public.has_role((select auth.uid()), 'admin'::public.app_role));

grant insert on public.crypto_audit_events to authenticated;

create or replace function public.admin_update_crypto_withdrawal(
  p_id uuid,
  p_status text,
  p_tx_hash text default null,
  p_provider_reference text default null
)
returns void
language plpgsql
security invoker
set search_path = public, pg_temp
as $$
declare
  v_actor uuid := auth.uid();
  v_old public.crypto_withdrawal_records%rowtype;
begin
  if v_actor is null or not public.has_role(v_actor, 'admin'::public.app_role) then
    raise exception 'Forbidden: administrator access required.' using errcode = '42501';
  end if;
  if p_status not in ('reviewing', 'rejected', 'paid') then
    raise exception 'Unsupported withdrawal status.' using errcode = '22023';
  end if;
  if p_status = 'paid' and (p_tx_hash is null or length(btrim(p_tx_hash)) < 8 or length(btrim(p_tx_hash)) > 200) then
    raise exception 'A valid transaction reference is required before recording payment.' using errcode = '22023';
  end if;
  if p_tx_hash is not null and length(btrim(p_tx_hash)) > 200 then
    raise exception 'Transaction hash is too long.' using errcode = '22023';
  end if;
  if p_provider_reference is not null and length(btrim(p_provider_reference)) > 200 then
    raise exception 'Provider reference is too long.' using errcode = '22023';
  end if;

  select * into v_old from public.crypto_withdrawal_records where id = p_id for update;
  if not found then
    raise exception 'Withdrawal record not found.' using errcode = 'P0002';
  end if;
  if v_old.status in ('paid', 'rejected') then
    raise exception 'A paid or rejected withdrawal is closed and cannot be changed.' using errcode = '55000';
  end if;

  update public.crypto_withdrawal_records
  set status = p_status,
      tx_hash = coalesce(nullif(btrim(p_tx_hash), ''), tx_hash),
      provider_reference = coalesce(nullif(btrim(p_provider_reference), ''), provider_reference)
  where id = p_id;

  insert into public.crypto_audit_events(actor_user_id, action, target_type, target_id, metadata)
  values (
    v_actor, 'crypto_withdrawal_status_updated', 'crypto_withdrawal', p_id::text,
    jsonb_build_object(
      'previous_status', v_old.status, 'new_status', p_status,
      'asset', v_old.asset, 'network', v_old.network, 'amount', v_old.amount,
      'tx_hash_provided', (nullif(btrim(p_tx_hash), '') is not null),
      'provider_reference_provided', (nullif(btrim(p_provider_reference), '') is not null)
    )
  );
end;
$$;
revoke all on function public.admin_update_crypto_withdrawal(uuid, text, text, text) from public, anon;
grant execute on function public.admin_update_crypto_withdrawal(uuid, text, text, text) to authenticated;
