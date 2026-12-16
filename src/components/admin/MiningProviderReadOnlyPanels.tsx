import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { getAntPoolReadOnlyStatus } from "@/lib/antpool.functions";
import { getViaBTCReadOnlyStatus } from "@/lib/viabtc.functions";

const selectClass = "mt-1 rounded-md border border-input bg-background px-3 py-2 text-sm";

function amount(value: number | null | undefined, coin: string) {
  return value == null ? "—" : value.toFixed(8) + " " + coin;
}

function speed(value: number | null | undefined, unit: string) {
  return value == null ? "—" : value.toLocaleString() + " " + unit;
}

function Metric({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl bg-background p-3">
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className="mt-1 font-semibold tabular-nums">{value}</p>
    </div>
  );
}

export function ViaBTCReadOnlyPanel() {
  const [coin, setCoin] = useState("BTC");
  const run = useServerFn(getViaBTCReadOnlyStatus);
  const query = useQuery({
    queryKey: ["admin-viabtc-readonly", coin],
    queryFn: () => run({ data: { coin } }),
    enabled: false,
    retry: false,
  });
  const data = query.data;

  return (
    <section className="space-y-4 rounded-2xl border bg-card p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-xl font-semibold">ViaBTC · Read-only API</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Hashrate, pool profit summary and recent payout records. API key and IP whitelist
            required.
          </p>
          <label className="mt-3 block text-sm font-medium" htmlFor="viabtc-coin">
            Coin
          </label>
          <select
            id="viabtc-coin"
            className={selectClass}
            value={coin}
            onChange={(event) => setCoin(event.target.value)}
          >
            {["BTC", "BCH", "LTC", "ZEC", "DASH", "KAS"].map((item) => (
              <option key={item}>{item}</option>
            ))}
          </select>
        </div>
        <Button onClick={() => void query.refetch()} disabled={query.isFetching}>
          {query.isFetching ? "Checking…" : "Check ViaBTC"}
        </Button>
      </div>
      {!data && !query.isError && (
        <p className="text-sm text-muted-foreground">
          Not checked yet. Configure server-only API credentials to connect.
        </p>
      )}
      {data && !data.configured && <p className="rounded-lg border p-3 text-sm">{data.message}</p>}
      {query.isError && (
        <p role="alert" className="text-sm text-destructive">
          {query.error instanceof Error ? query.error.message : "ViaBTC check failed."}
        </p>
      )}
      {data?.configured && (
        <div className="space-y-3">
          <div className="flex items-center gap-2">
            <Badge>Connected · read-only</Badge>
            <span className="text-xs text-muted-foreground">
              {data.coin} · {new Date(data.checkedAt).toLocaleString()}
            </span>
          </div>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <Metric label="Hashrate · 10 min" value={speed(data.hashrate10m, "H/s")} />
            <Metric label="Hashrate · 1 hour" value={speed(data.hashrate1h, "H/s")} />
            <Metric label="Hashrate · 24 hours" value={speed(data.hashrate24h, "H/s")} />
            <Metric
              label="Workers active / inactive"
              value={
                data.activeWorkers == null
                  ? "—"
                  : data.activeWorkers + " / " + (data.inactiveWorkers ?? "—")
              }
            />
            <Metric
              label="Pool total profit (not withdrawable)"
              value={amount(data.totalProfit, data.coin)}
            />
            <Metric label="PPS profit" value={amount(data.ppsProfit, data.coin)} />
            <Metric label="PPLNS profit" value={amount(data.pplnsProfit, data.coin)} />
            <Metric label="Recent payout records" value={String(data.recentPayouts.length)} />
          </div>
          {data.recentPayouts.length > 0 && (
            <div className="space-y-2">
              <h3 className="font-medium">Recent pool payout records · masked</h3>
              {data.recentPayouts.map((payout) => (
                <div
                  key={payout.id ?? payout.transactionId ?? String(payout.createdAt)}
                  className="flex flex-wrap justify-between gap-2 rounded-lg border p-3 text-sm"
                >
                  <span>
                    {amount(payout.amount, data.coin)} ·{" "}
                    {payout.destination ?? "Address unavailable"}
                  </span>
                  <span className="text-muted-foreground">
                    {payout.transactionId ? payout.transactionId.slice(0, 10) + "…" : "No tx hash"}
                  </span>
                </div>
              ))}
            </div>
          )}
          <p className="text-xs text-muted-foreground">{data.note}</p>
        </div>
      )}
    </section>
  );
}

export function AntPoolReadOnlyPanel() {
  const [coin, setCoin] = useState("BTC");
  const run = useServerFn(getAntPoolReadOnlyStatus);
  const query = useQuery({
    queryKey: ["admin-antpool-readonly", coin],
    queryFn: () => run({ data: { coin } }),
    enabled: false,
    retry: false,
  });
  const data = query.data;

  return (
    <section className="space-y-4 rounded-2xl border bg-card p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-xl font-semibold">AntPool · Read-only API</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Account balance, hashrate, worker status and payout history. Uses the provider's
            documented HMAC-SHA256 signature.
          </p>
          <label className="mt-3 block text-sm font-medium" htmlFor="antpool-coin">
            Coin
          </label>
          <select
            id="antpool-coin"
            className={selectClass}
            value={coin}
            onChange={(event) => setCoin(event.target.value)}
          >
            {["BTC", "LTC", "ETH", "ZEC"].map((item) => (
              <option key={item}>{item}</option>
            ))}
          </select>
        </div>
        <Button onClick={() => void query.refetch()} disabled={query.isFetching}>
          {query.isFetching ? "Checking…" : "Check AntPool"}
        </Button>
      </div>
      {!data && !query.isError && (
        <p className="text-sm text-muted-foreground">
          Not checked yet. Configure server-only API credentials to connect.
        </p>
      )}
      {data && !data.configured && <p className="rounded-lg border p-3 text-sm">{data.message}</p>}
      {query.isError && (
        <p role="alert" className="text-sm text-destructive">
          {query.error instanceof Error ? query.error.message : "AntPool check failed."}
        </p>
      )}
      {data?.configured && (
        <div className="space-y-3">
          <div className="flex items-center gap-2">
            <Badge>Connected · read-only</Badge>
            <span className="text-xs text-muted-foreground">
              {data.coin} · {new Date(data.checkedAt).toLocaleString()}
            </span>
          </div>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <Metric label="Pool account balance" value={amount(data.balance, data.coin)} />
            <Metric label="Total earned" value={amount(data.totalEarned, data.coin)} />
            <Metric label="Paid out" value={amount(data.paidOut, data.coin)} />
            <Metric label="Last 24h earnings" value={amount(data.last24hEarnings, data.coin)} />
            <Metric label="Hashrate · 10 min" value={speed(data.hashrate10m, "MH/s")} />
            <Metric label="Hashrate · 1 hour" value={speed(data.hashrate1h, "MH/s")} />
            <Metric label="Hashrate · 1 day" value={speed(data.hashrate1d, "MH/s")} />
            <Metric
              label="Active / total workers"
              value={
                data.activeWorkers == null
                  ? "—"
                  : data.activeWorkers + " / " + (data.totalWorkers ?? "—")
              }
            />
          </div>
          <p className="text-sm font-medium">
            Recent worker records: {data.workers.length} · Payout records:{" "}
            {data.recentPayouts.length}
          </p>
          <p className="text-xs text-muted-foreground">{data.note}</p>
        </div>
      )}
      <p className="text-xs text-muted-foreground">
        API keys and secrets are used only on the server. Do not grant payout, account-management or
        hashrate-distribution permissions.
      </p>
    </section>
  );
}
