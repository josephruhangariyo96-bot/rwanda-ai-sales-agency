import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useState } from "react";
import { ArrowLeft, RefreshCw, ShieldCheck } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { getFinancialDashboardReport } from "@/lib/financial-dashboard.functions";
import { pageHead } from "@/lib/seo";

export const Route = createFileRoute("/_authenticated/crypto-financials")({
  head: () => pageHead("Crypto Harvest Hub financial dashboard", "Admin-only, read-only financial reporting.", { noindex: true }),
  component: FinancialDashboardPage,
});

type AssetReport = {
  asset_code: string;
  company_cash_receipts: number | string;
  recognized_revenue: number | string;
  operating_expenses: number | string;
  operating_result_before_other_costs: number | string;
  settled_payouts: number | string;
  member_pending_liability: number | string;
  member_available_liability: number | string;
  member_withdrawal_liability: number | string;
};
type ExceptionRow = {
  transaction_id: string;
  event_key: string;
  event_type: string;
  asset_code: string;
  effective_at: string;
  source_system: string;
  source_reference: string | null;
  debits: number | string;
  credits: number | string;
  posting_count: number;
};
type FinancialReport = {
  period: { from: string; to: string };
  as_of: string;
  assets: AssetReport[];
  exception_count: number;
  exceptions: ExceptionRow[];
};

const money = (value: number | string, asset: string) =>
  `${Number(value).toLocaleString(undefined, { maximumFractionDigits: 8 })} ${asset}`;
const dateInput = (date: Date) => date.toISOString().slice(0, 10);

function csvCell(value: unknown) {
  let text = String(value ?? "");
  if (typeof value !== "number" && /^[\s]*[=+\-@]/.test(text)) text = "'" + text;
  return '"' + text.replace(/"/g, '""') + '"';
}

function downloadFinancialReportCsv(report: FinancialReport) {
  const rows: unknown[][] = [
    ["record_type", "period_from", "period_to", "as_of", "asset", "metric", "amount", "status", "event", "source_reference", "date", "debits", "credits", "posting_count"],
    ["report_metadata", report.period.from, report.period.to, report.as_of, "", "exception_count", report.exception_count, "", "", "", "", "", "", ""],
  ];
  for (const asset of report.assets) {
    for (const [metric, amount] of Object.entries({
      company_cash_receipts: asset.company_cash_receipts,
      recognized_revenue: asset.recognized_revenue,
      operating_expenses: asset.operating_expenses,
      operating_result_before_other_costs: asset.operating_result_before_other_costs,
      settled_payouts: asset.settled_payouts,
      member_pending_liability_since_ledger_start: asset.member_pending_liability,
      member_available_liability_since_ledger_start: asset.member_available_liability,
      member_withdrawal_liability_since_ledger_start: asset.member_withdrawal_liability,
    })) rows.push(["asset_summary", report.period.from, report.period.to, report.as_of, asset.asset_code, metric, amount, "", "", "", "", "", "", ""]);
  }
  for (const item of report.exceptions) {
    rows.push(["reconciliation_exception", report.period.from, report.period.to, report.as_of, item.asset_code, "unbalanced_or_incomplete_posting", "", "investigate", item.event_type, item.source_reference ?? item.event_key, item.effective_at, item.debits, item.credits, item.posting_count]);
  }
  const csv = rows.map((row) => row.map(csvCell).join(",")).join("\r\n");
  const blob = new Blob(["\uFEFF", csv], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `crypto-harvest-hub-financial-report-${report.period.from.slice(0, 10)}-to-${report.period.to.slice(0, 10)}.csv`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
function FinancialDashboardPage() {
  const loadReport = useServerFn(getFinancialDashboardReport);
  const today = new Date();
  const monthAgo = new Date(today);
  monthAgo.setUTCDate(monthAgo.getUTCDate() - 30);
  const [from, setFrom] = useState(dateInput(monthAgo));
  const [to, setTo] = useState(dateInput(today));
  const reportQuery = useQuery<FinancialReport>({
    queryKey: ["crypto-financial-report", from, to],
    queryFn: () => loadReport({
      data: {
        from: new Date(`${from}T00:00:00.000Z`).toISOString(),
        to: new Date(new Date(`${to}T00:00:00.000Z`).getTime() + 86400000).toISOString(),
      },
    }) as Promise<FinancialReport>,
    retry: false,
    enabled: Boolean(from && to && from <= to),
  });
  const report = reportQuery.data;

  return (
    <main className="mx-auto max-w-7xl space-y-6 px-4 py-8 sm:py-10">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <Button asChild variant="ghost" size="sm"><Link to="/crypto-admin"><ArrowLeft className="mr-2 size-4" />Crypto admin</Link></Button>
          <h1 className="mt-3 text-3xl font-bold">Financial dashboard</h1>
          <p className="mt-1 text-sm text-muted-foreground">Company receipts, member liabilities, payouts and costs — from posted journal entries only.</p>
        </div>
        <Badge variant="outline" className="gap-1"><ShieldCheck className="size-3" />Admin · read only</Badge>
      </div>

      <section className="flex flex-wrap items-end gap-3 rounded-xl border bg-card p-4">
        <div className="grid gap-1"><label htmlFor="report-from" className="text-sm font-medium">From</label><input id="report-from" type="date" value={from} max={to} onChange={(event) => setFrom(event.target.value)} className="h-10 rounded-md border bg-background px-3 text-sm" /></div>
        <div className="grid gap-1"><label htmlFor="report-to" className="text-sm font-medium">To</label><input id="report-to" type="date" value={to} min={from} max={dateInput(today)} onChange={(event) => setTo(event.target.value)} className="h-10 rounded-md border bg-background px-3 text-sm" /></div>
        <Button variant="outline" onClick={() => void reportQuery.refetch()} disabled={reportQuery.isFetching}><RefreshCw className={`mr-2 size-4 ${reportQuery.isFetching ? "animate-spin" : ""}`} />Refresh report</Button>
        <Button variant="outline" onClick={() => report && downloadFinancialReportCsv(report)} disabled={!report || reportQuery.isFetching}>Export CSV</Button>
      </section>

      {reportQuery.isPending && <div className="rounded-xl border p-8 text-center text-muted-foreground">Loading secure financial report…</div>}
      {reportQuery.isError && <section role="alert" className="rounded-xl border border-warning/50 bg-warning/5 p-5"><h2 className="font-semibold">Report unavailable</h2><p className="mt-2 text-sm text-muted-foreground">{reportQuery.error instanceof Error ? reportQuery.error.message : "The report could not be loaded."}</p><p className="mt-2 text-xs text-muted-foreground">No sample amounts are shown. This page does not create or change balances or payouts.</p></section>}

      {report && <>
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
          <span>Period: {new Date(report.period.from).toLocaleDateString()} – {new Date(report.period.to).toLocaleDateString()}</span>
          <span>As of: {new Date(report.as_of).toLocaleString()}</span>
        </div>
        {report.assets.length === 0 ? <section className="rounded-xl border p-8 text-center"><h2 className="font-semibold">No posted financial activity</h2><p className="mt-1 text-sm text-muted-foreground">The journal contains no reportable transactions for this period.</p></section> :
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {report.assets.map((asset) => <section key={asset.asset_code} className="space-y-4 rounded-xl border bg-card p-5">
              <div className="flex items-center justify-between"><h2 className="text-lg font-bold">{asset.asset_code}</h2><Badge variant="secondary">Journal totals</Badge></div>
              <Metric label="Company cash receipts" value={money(asset.company_cash_receipts, asset.asset_code)} />
              <Metric label="Recognized revenue" value={money(asset.recognized_revenue, asset.asset_code)} />
              <Metric label="Operating expenses" value={money(asset.operating_expenses, asset.asset_code)} />
              <Metric label="Operating result before other costs" value={money(asset.operating_result_before_other_costs, asset.asset_code)} />
              <Metric label="Settled payouts" value={money(asset.settled_payouts, asset.asset_code)} />
              <div className="border-t pt-3"><p className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">Member liability balances · since ledger start</p>
                <Metric label="Pending rewards" value={money(asset.member_pending_liability, asset.asset_code)} />
                <Metric label="Available rewards" value={money(asset.member_available_liability, asset.asset_code)} />
                <Metric label="Withdrawals in process" value={money(asset.member_withdrawal_liability, asset.asset_code)} />
              </div>
            </section>)}
          </div>}
        <section className="overflow-hidden rounded-xl border">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b p-4"><div><h2 className="font-semibold">Reconciliation exceptions</h2><p className="text-xs text-muted-foreground">Transactions with missing or unbalanced postings require investigation.</p></div><Badge variant={report.exception_count ? "destructive" : "secondary"}>{report.exception_count} exceptions</Badge></div>
          {report.exceptions.length === 0 ? <p className="p-6 text-sm text-muted-foreground">No journal imbalance exceptions in this period.</p> :
            <div className="overflow-x-auto"><table className="w-full min-w-[720px] text-left text-sm"><thead className="bg-muted/50"><tr>{["Date","Event","Asset","Debits","Credits","Postings","Source reference"].map((label) => <th key={label} className="px-3 py-2 font-medium">{label}</th>)}</tr></thead><tbody>{report.exceptions.map((item) => <tr key={item.transaction_id} className="border-t"><td className="px-3 py-2">{new Date(item.effective_at).toLocaleDateString()}</td><td className="px-3 py-2">{item.event_type}</td><td className="px-3 py-2">{item.asset_code}</td><td className="px-3 py-2">{Number(item.debits).toLocaleString()}</td><td className="px-3 py-2">{Number(item.credits).toLocaleString()}</td><td className="px-3 py-2">{item.posting_count}</td><td className="px-3 py-2">{item.source_reference ?? "—"}</td></tr>)}</tbody></table></div>}
        </section>
      </>}
      <p className="text-xs text-muted-foreground">Read-only reporting. Provider unpaid estimates, pending claims and referral registrations are excluded. Member liability figures are cumulative net journal balances since ledger inception as of the selected period end; they are not complete real-world balances until opening balances are recorded. Assets are never combined or converted. No balance credit or payout is performed here.</p>
    </main>
  );
}

function Metric({ label, value }: { label: string; value: string }) {
  return <div className="flex items-start justify-between gap-3 text-sm"><span className="text-muted-foreground">{label}</span><strong className="text-right tabular-nums">{value}</strong></div>;
}
