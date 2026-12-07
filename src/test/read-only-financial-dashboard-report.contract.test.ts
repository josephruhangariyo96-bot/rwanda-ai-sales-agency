import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const migration = readFileSync(
  resolve(process.cwd(), "supabase/migrations/20261207270000_add_read_only_financial_dashboard_report.sql"),
  "utf8",
);

describe("read-only financial dashboard reporting RPC", () => {
  it("enforces admin access in the database function", () => {
    expect(migration).toContain("security definer");
    expect(migration).toContain("set search_path = ''");
    expect(migration).toContain("auth.uid() is null or not public.has_role(auth.uid(), 'admin')");
    expect(migration).toContain("financial_report_admin_only");
    expect(migration).toContain("grant execute on function public.get_crypto_financial_dashboard_report");
    expect(migration).toContain("to authenticated");
    expect(migration).toContain("from public, anon");
  });

  it("bounds the reporting period and uses posted journal entries only", () => {
    expect(migration).toContain("p_to - p_from > interval '366 days'");
    expect(migration).toContain("t.status = 'posted'");
    expect(migration).toContain("t.effective_at >= p_from");
    expect(migration).toContain("t.effective_at < p_to");
  });

  it("calculates member liabilities cumulatively through the report end, not only within the selected period", () => {
    expect(migration).toContain("liability_balances as");
    expect(migration).toContain("t.effective_at < p_to");
    expect(migration).toContain("Cumulative net journal balances through p_to");
    expect(migration).toContain("having count(p.id) >= 2");
    expect(migration).toContain("balanced");
    expect(migration).toContain("union");
    expect(migration).toContain("left join liability_balances lb");
  });

  it("keeps assets separate and excludes unbalanced transactions from totals", () => {
    expect(migration).toContain("select asset_code from valid_postings");
    expect(migration).toContain("select asset_code from liability_balances");
    expect(migration).toContain("group by asset_codes.asset_code");
    expect(migration).toContain("where posting_count >= 2 and debits = credits");
    expect(migration).toContain("where posting_count < 2 or debits <> credits");
    expect(migration).toContain("'exception_count'");
  });

  it("does not write to balances, claims, or payouts", () => {
    expect(migration).not.toMatch(/\b(insert|update|delete)\s+into?\s+public\.(crypto_member_balances|crypto_reward_ledger|crypto_withdrawal)/i);
    expect(migration).not.toMatch(/\b(insert|update|delete)\s+public\.(crypto_member_balances|crypto_reward_ledger|crypto_withdrawal)/i);
  });

  it("exports admin report summaries and reconciliation exceptions as formula-safe CSV", () => {
    const route = readFileSync(resolve(process.cwd(), "src/routes/_authenticated/crypto-financials.tsx"), "utf8");
    expect(route).toContain("function downloadFinancialReportCsv(report: FinancialReport)");
    expect(route).toContain("reconciliation_exception");
    expect(route).toContain("member_available_liability_since_ledger_start");
    expect(route).toContain("typeof value !== \"number\"");
    expect(route).toContain("text/csv;charset=utf-8");
    expect(route).toContain("^[\\s]*[=+\\-@]");
    expect(route).toContain("disabled={!report || reportQuery.isFetching}");
  });
  it("returns explicit period and as-of metadata without currency conversion", () => {
    expect(migration).toContain("'period'");
    expect(migration).toContain("'as_of'");
    expect(migration).toContain("'asset_code'");
    expect(migration).not.toMatch(/exchange_rate|convert_currency/i);
  });
});
