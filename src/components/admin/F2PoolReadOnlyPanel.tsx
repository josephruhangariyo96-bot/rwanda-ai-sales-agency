import { useServerFn } from "@tanstack/react-start";
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { getF2PoolReadOnlyStatus } from "@/lib/f2pool.functions";

function formatAsset(value: number | null, symbol: string) {
  return value === null ? "—" : value.toFixed(8) + " " + symbol;
}

function formatHashrate(value: number | null) {
  if (value === null) return "—";
  if (value >= 1e12) return (value / 1e12).toFixed(3) + " TH/s";
  if (value >= 1e9) return (value / 1e9).toFixed(3) + " GH/s";
  if (value >= 1e6) return (value / 1e6).toFixed(3) + " MH/s";
  return value.toLocaleString() + " H/s";
}

export function F2PoolReadOnlyPanel() {
  const [currency, setCurrency] = useState("bitcoin");
  const currencyOptions = [
    { value: "bitcoin", label: "Bitcoin (BTC)" },
    { value: "bitcoin-cash", label: "Bitcoin Cash (BCH)" },
    { value: "litecoin", label: "Litecoin (LTC)" },
    { value: "dogecoin", label: "Dogecoin (DOGE) · balance only" },
    { value: "ethereum-classic", label: "Ethereum Classic (ETC) · balance only" },
    { value: "zcash", label: "Zcash (ZEC) · balance only" },
    { value: "dash", label: "Dash (DASH) · balance only" },
    { value: "conflux", label: "Conflux (CFX) · balance only" },
    { value: "decred", label: "Decred (DCR) · balance only" },
    { value: "handshake", label: "Handshake (HNS) · balance only" },
    { value: "kadena", label: "Kadena (KDA) · balance only" },
    { value: "nervos", label: "Nervos (CKB) · balance only" },
  ];
  const symbol =
    currencyOptions.find((option) => option.value === currency)?.label.match(/\\(([^)]+)\\)/)?.[1] ??
    "COIN";
  const getStatus = useServerFn(getF2PoolReadOnlyStatus);
  const status = useQuery({
    queryKey: ["admin-f2pool-readonly", currency],
    queryFn: () => getStatus({ data: { currency } }),
    enabled: false,
    retry: false,
  });
  const data = status.data;

  return (
    <section className="space-y-4 rounded-2xl border bg-card p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-xl font-semibold">F2Pool · Multi-coin read-only connection</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            BTC, BCH and LTC include balance, hashrate and worker metrics. Other listed coins use
            balance-only mode in this API integration.
          </p>
          <label className="mt-3 block text-sm font-medium" htmlFor="f2pool-currency">
            Mining coin
          </label>
          <select
            id="f2pool-currency"
            value={currency}
            onChange={(event) => setCurrency(event.target.value)}
            className="mt-1 rounded-md border border-input bg-background px-3 py-2 text-sm"
          >
            {currencyOptions.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </div>
        <Button onClick={() => void status.refetch()} disabled={status.isFetching}>
          {status.isFetching ? "Checking…" : "Check F2Pool"}
        </Button>
      </div>
      {!data && !status.isError && (
        <p className="text-sm text-muted-foreground">
          Not checked yet. Configure the server-only API variables before connecting.
        </p>
      )}
      {data && !data.configured && (
        <div className="rounded-xl border border-warning/40 bg-warning/5 p-3 text-sm">
          {data.message}
        </div>
      )}
      {status.isError && (
        <p role="alert" className="text-sm text-destructive">
          {status.error instanceof Error ? status.error.message : "F2Pool could not be checked."}
        </p>
      )}
      {data?.configured && (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="secondary">
              {data.connectionStatus.balance &&
              (!data.supportsHashrate ||
                (data.connectionStatus.hashrate && data.connectionStatus.workers))
                ? data.supportsHashrate
                  ? "Connected · read-only"
                  : "Balance connected · read-only"
                : "Partially connected"}
            </Badge>
            <span className="text-sm text-muted-foreground">Account: {data.account}</span>
          </div>
          {data.supportsHashrate &&
            (!data.connectionStatus.balance ||
              !data.connectionStatus.hashrate ||
              !data.connectionStatus.workers) && (
              <p role="status" className="text-sm text-warning">
                Some F2Pool data endpoints did not respond. Missing values are shown as —; retry
                later or check API permissions.
              </p>
            )}
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-xl bg-background p-3">
              <p className="text-xs text-muted-foreground">Available balance</p>
              <p className="mt-1 font-semibold tabular-nums">
                {formatAsset(data.balance, symbol)}
              </p>
            </div>
            <div className="rounded-xl bg-background p-3">
              <p className="text-xs text-muted-foreground">Total mining income</p>
              <p className="mt-1 font-semibold tabular-nums">
                {formatAsset(data.totalIncome, symbol)}
              </p>
            </div>
            {data.supportsHashrate && (
              <>
                <div className="rounded-xl bg-background p-3">
                  <p className="text-xs text-muted-foreground">Current hashrate</p>
                  <p className="mt-1 font-semibold tabular-nums">
                    {formatHashrate(data.currentHashrate)}
                  </p>
                </div>
                <div className="rounded-xl bg-background p-3">
                  <p className="text-xs text-muted-foreground">Workers online</p>
                  <p className="mt-1 font-semibold tabular-nums">
                    {data.onlineWorkers === null ? "—" : data.onlineWorkers}/
                    {data.workerCount === null ? "—" : data.workerCount}
                  </p>
                </div>
              </>
            )}
          </div>
          <div className="grid gap-2 text-sm sm:grid-cols-3">
            {data.supportsHashrate && (
              <>
                <p>
                  1h average: <strong>{formatHashrate(data.average1hHashrate)}</strong>
                </p>
                <p>
                  24h average: <strong>{formatHashrate(data.average24hHashrate)}</strong>
                </p>
                <p>
                  24h rejected: <strong>{formatHashrate(data.stale24hHashrate)}</strong>
                </p>
              </>
            )}
            <p>
              Paid: <strong>{formatAsset(data.paid, symbol)}</strong>
            </p>
            <p>
              Yesterday: <strong>{formatAsset(data.yesterdayIncome, symbol)}</strong>
            </p>
          </div>
          <p className="text-xs text-muted-foreground">
            {data.note} Last checked: {new Date(data.checkedAt).toLocaleString()}
          </p>
        </div>
      )}
      <p className="text-xs text-muted-foreground">
        The server integration uses read-only API endpoints only. Store the API token only as a
        server-side Vercel environment variable; never put it in frontend code, database rows or
        chat messages.
      </p>
    </section>
  );
}
