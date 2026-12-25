-- Require an independent administrator to confirm personal mining payouts.
-- Owners may reject their own pending evidence, but cannot confirm their own income.
create table if not exists public.owner_mining_payout_reviews (
  id uuid primary key default gen_random_uuid(),
  payout_id uuid not null references public.owner_mining_payouts(id) on delete restrict,
  owner_user_id uuid not null references auth.users(id) on delete restrict,
  reviewer_user_id uuid not null references auth.users(id) on delete restrict,
  decision text not null check (decision in ('confirmed', 'rejected')),
  review_note text,
  created_at timestamptz not null default now()
);

alter table public.owner_mining_payout_reviews enable row level security;
revoke all on table public.owner_mining_payout_reviews from anon, authenticated;
grant select on table public.owner_mining_payout_reviews to service_role;

-- Prevent clients from bypassing the review RPC with a direct status UPDATE.
revoke update on table public.owner_mining_payouts from authenticated;

create or replace function public.review_owner_mining_payout(
  p_payout_id uuid,
  p_status text,
  p_note text default null
)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_actor uuid := auth.uid();
  v_owner uuid;
  v_current_status text;
  v_transaction_hash text;
  v_evidence_url text;
begin
  if v_actor is null then
    raise exception 'Authentication required';
  end if;

  if p_status is null or p_status not in ('confirmed', 'rejected') then
    raise exception 'Invalid payout review decision';
  end if;

  if not exists (
    select 1 from public.user_roles r
    where r.user_id = v_actor and r.role::text = 'admin'
  ) then
    raise exception 'Administrator access required';
  end if;

  select p.owner_user_id, p.status, p.transaction_hash, p.evidence_url
    into v_owner, v_current_status, v_transaction_hash, v_evidence_url
  from public.owner_mining_payouts p
  where p.id = p_payout_id
  for update;

  if not found then
    raise exception 'Payout evidence not found';
  end if;

  if v_current_status <> 'pending_evidence' then
    raise exception 'Payout evidence has already been reviewed';
  end if;

  if p_status = 'confirmed' then
    if v_actor = v_owner then
      raise exception 'A payout owner cannot confirm their own payout';
    end if;
    if v_transaction_hash is null or length(trim(v_transaction_hash)) < 12
       or v_evidence_url is null or v_evidence_url !~ '^https://[^[:space:]]+$' then
      raise exception 'Independent provider and blockchain evidence is required';
    end if;
  elsif v_actor <> v_owner and not exists (
    select 1 from public.user_roles r
    where r.user_id = v_actor and r.role::text = 'admin'
  ) then
    raise exception 'Only the owner or an administrator may reject pending evidence';
  end if;

  update public.owner_mining_payouts
  set status = p_status,
      confirmed_at = case when p_status = 'confirmed' then now() else null end
  where id = p_payout_id and status = 'pending_evidence';

  if not found then
    raise exception 'Payout review lost a concurrent update';
  end if;

  insert into public.owner_mining_payout_reviews
    (payout_id, owner_user_id, reviewer_user_id, decision, review_note)
  values
    (p_payout_id, v_owner, v_actor, p_status, nullif(trim(coalesce(p_note, '')), ''));

  return p_status;
end;
$$;

revoke all on function public.review_owner_mining_payout(uuid, text, text) from public, anon;
grant execute on function public.review_owner_mining_payout(uuid, text, text) to authenticated;

do $$
begin
  if has_table_privilege('authenticated', 'public.owner_mining_payouts', 'UPDATE') then
    raise exception 'authenticated must not have direct UPDATE on owner_mining_payouts';
  end if;
  if not has_function_privilege('authenticated', 'public.review_owner_mining_payout(uuid,text,text)', 'EXECUTE') then
    raise exception 'authenticated must be able to call the scoped review RPC';
  end if;
end;
$$;
