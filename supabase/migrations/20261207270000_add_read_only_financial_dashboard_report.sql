-- Read-only, admin-gated financial reporting. Applying this migration is a separate approval.
create or replace function public.get_crypto_financial_dashboard_report(
  p_from timestamptz,
  p_to timestamptz
) returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_report jsonb;
begin
  if auth.uid() is null or not public.has_role(auth.uid(), 'admin') then
    raise exception 'financial_report_admin_only' using errcode = '42501';
  end if;

  if p_from is null or p_to is null or p_from >= p_to
     or p_to - p_from > interval '366 days' then
    raise exception 'invalid_financial_report_period' using errcode = '22023';
  end if;

  with scoped_transactions as (
    select t.id, t.event_key, t.event_type, t.asset_code, t.effective_at,
           t.source_system, t.source_reference
    from public.crypto_financial_transactions t
    where t.status = 'posted'
      and t.effective_at >= p_from
      and t.effective_at < p_to
  ),
  transaction_totals as (
    select st.id, st.event_key, st.event_type, st.asset_code, st.effective_at,
           st.source_system, st.source_reference,
           coalesce(sum(p.amount) filter (where p.side = 'debit'), 0) as debits,
           coalesce(sum(p.amount) filter (where p.side = 'credit'), 0) as credits,
           count(p.id) as posting_count
    from scoped_transactions st
    left join public.crypto_financial_postings p on p.transaction_id = st.id
    group by st.id, st.event_key, st.event_type, st.asset_code, st.effective_at,
             st.source_system, st.source_reference
  ),
  valid_transactions as (
    select * from transaction_totals
    where posting_count >= 2 and debits = credits
  ),
  valid_postings as (
    select vt.event_type, vt.asset_code, vt.effective_at, vt.source_system,
           vt.source_reference, p.account_code, p.side, p.amount
    from valid_transactions vt
    join public.crypto_financial_postings p on p.transaction_id = vt.id
  ),
  liability_balances as (
    -- Cumulative net journal balances through p_to, not period activity.
    -- Only balanced posted transactions are included. Figures cover ledger inception;
    -- opening balances must be journaled before treating them as complete liabilities.
    select balanced.asset_code,
      coalesce(sum(p.amount) filter (where p.account_code = 'member_pending_liability' and p.side = 'credit'), 0)
        - coalesce(sum(p.amount) filter (where p.account_code = 'member_pending_liability' and p.side = 'debit'), 0) as member_pending_liability,
      coalesce(sum(p.amount) filter (where p.account_code = 'member_available_liability' and p.side = 'credit'), 0)
        - coalesce(sum(p.amount) filter (where p.account_code = 'member_available_liability' and p.side = 'debit'), 0) as member_available_liability,
      coalesce(sum(p.amount) filter (where p.account_code = 'member_withdrawal_liability' and p.side = 'credit'), 0)
        - coalesce(sum(p.amount) filter (where p.account_code = 'member_withdrawal_liability' and p.side = 'debit'), 0) as member_withdrawal_liability
    from (
      select t.id, t.asset_code
      from public.crypto_financial_transactions t
      join public.crypto_financial_postings p on p.transaction_id = t.id
      where t.status = 'posted' and t.effective_at < p_to
      group by t.id, t.asset_code
      having count(p.id) >= 2
        and coalesce(sum(p.amount) filter (where p.side = 'debit'), 0)
          = coalesce(sum(p.amount) filter (where p.side = 'credit'), 0)
    ) balanced
    join public.crypto_financial_postings p on p.transaction_id = balanced.id
    where p.account_code in ('member_pending_liability','member_available_liability','member_withdrawal_liability')
    group by balanced.asset_code
  ),
  asset_totals as (
    select asset_codes.asset_code,
      coalesce(sum(vp.amount) filter (
        where vp.account_code = 'company_cash'
          and vp.side = 'debit'
          and vp.event_type in (
            'provider_payout_received','partner_commission_received',
            'subscription_payment_received'
          )
      ), 0) as company_cash_receipts,
      coalesce(sum(vp.amount) filter (
        where vp.account_code in ('partner_revenue','subscription_revenue','service_fee_revenue')
          and vp.side = 'credit'
      ), 0) as recognized_revenue,
      coalesce(sum(vp.amount) filter (
        where vp.account_code in ('provider_fees','payment_processing_fees','operating_expenses')
          and vp.side = 'debit'
      ), 0) as operating_expenses,
      coalesce(sum(vp.amount) filter (
        where vp.account_code = 'company_cash'
          and vp.side = 'credit'
          and vp.event_type = 'member_withdrawal_paid'
      ), 0) as settled_payouts,
      coalesce(lb.member_pending_liability, 0) as member_pending_liability,
      coalesce(lb.member_available_liability, 0) as member_available_liability,
      coalesce(lb.member_withdrawal_liability, 0) as member_withdrawal_liability
    from (
      select asset_code from valid_postings
      union
      select asset_code from liability_balances
    ) asset_codes
    left join valid_postings vp on vp.asset_code = asset_codes.asset_code
    left join liability_balances lb on lb.asset_code = asset_codes.asset_code
    group by asset_codes.asset_code, lb.member_pending_liability,
             lb.member_available_liability, lb.member_withdrawal_liability
  ),
  exceptions as (
    select id, event_key, event_type, asset_code, effective_at,
           source_system, source_reference, debits, credits, posting_count
    from transaction_totals
    where posting_count < 2 or debits <> credits
    order by effective_at desc
    limit 100
  )
  select jsonb_build_object(
    'period', jsonb_build_object('from', p_from, 'to', p_to),
    'as_of', now(),
    'assets', coalesce((
      select jsonb_agg(jsonb_build_object(
        'asset_code', a.asset_code,
        'company_cash_receipts', a.company_cash_receipts,
        'recognized_revenue', a.recognized_revenue,
        'operating_expenses', a.operating_expenses,
        'operating_result_before_other_costs', a.recognized_revenue - a.operating_expenses,
        'settled_payouts', a.settled_payouts,
        'member_pending_liability', a.member_pending_liability,
        'member_available_liability', a.member_available_liability,
        'member_withdrawal_liability', a.member_withdrawal_liability
      ) order by a.asset_code)
      from asset_totals a
    ), '[]'::jsonb),
    'exception_count', (select count(*) from transaction_totals where posting_count < 2 or debits <> credits),
    'exceptions', coalesce((
      select jsonb_agg(jsonb_build_object(
        'transaction_id', e.id,
        'event_key', e.event_key,
        'event_type', e.event_type,
        'asset_code', e.asset_code,
        'effective_at', e.effective_at,
        'source_system', e.source_system,
        'source_reference', e.source_reference,
        'debits', e.debits,
        'credits', e.credits,
        'posting_count', e.posting_count
      ) order by e.effective_at desc)
      from exceptions e
    ), '[]'::jsonb)
  ) into v_report;

  return v_report;
end;
$$;

revoke all on function public.get_crypto_financial_dashboard_report(timestamptz,timestamptz)
  from public, anon;
grant execute on function public.get_crypto_financial_dashboard_report(timestamptz,timestamptz)
  to authenticated;
