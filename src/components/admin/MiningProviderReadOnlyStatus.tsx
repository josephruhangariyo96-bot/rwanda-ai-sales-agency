import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Button } from "@/components/ui/button";
import { getAntPoolReadOnlyStatus } from "@/lib/antpool.functions";
import { getF2PoolReadOnlyStatus } from "@/lib/f2pool.functions";
import { getViaBTCReadOnlyStatus } from "@/lib/viabtc.functions";

function statusText(
  pending: boolean,
  failed: boolean,
  checked: boolean,
  configured?: boolean,
  partial = false,
) {
  if (pending) return "Checking connection…";
  if (failed) return "Request failed";
  if (!checked) return "Not checked yet";
  if (!configured) return "Credentials not detected";
  return partial ? "Partially connected" : "Connected";
}

export function MiningProviderReadOnlyStatus() {
  const viaBTC = useServerFn(getViaBTCReadOnlyStatus);
  const f2pool = useServerFn(getF2PoolReadOnlyStatus);
  const antpool = useServerFn(getAntPoolReadOnlyStatus);

  const via = useQuery({
    queryKey: ["provider-readonly-status", "viabtc", "BTC"],
    queryFn: () => viaBTC({ data: { coin: "BTC" } }),
    enabled: false,
    retry: false,
    staleTime: 60_000,
    refetchOnWindowFocus: false,
  });
  const f2 = useQuery({
    queryKey: ["provider-readonly-status", "f2pool", "bitcoin"],
    queryFn: () => f2pool({ data: { currency: "bitcoin" } }),
    enabled: false,
    retry: false,
    staleTime: 60_000,
    refetchOnWindowFocus: false,
  });
  const ant = useQuery({
    queryKey: ["provider-readonly-status", "antpool", "BTC"],
    queryFn: () => antpool({ data: { coin: "BTC" } }),
    enabled: false,
    retry: false,
    staleTime: 60_000,
    refetchOnWindowFocus: false,
  });

  const refresh = async () => {
    await Promise.all([via.refetch(), f2.refetch(), ant.refetch()]);
  };

  return (
    <section className="space-y-4 rounded-2xl border p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold">Mining provider sync</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Provider observations are saved as timestamped mining telemetry in the database. Pool
            estimates and balances never credit member wallets or the 20% commission ledger.
          </p>
        </div>
        <Button type="button" variant="outline" onClick={() => void refresh()}>
          Sync all mining providers
        </Button>
      </div>
      <div
        role="note"
        className="rounded-xl border border-amber-500/40 bg-amber-500/5 p-4 text-sm leading-6"
      >
        <p className="font-semibold">Mobile + Windows support · No miner connected</p>
        <p className="mt-1 text-muted-foreground">
          Members can use the dashboard on Android phones and Windows computers. Actual Bitcoin pool
          mining still requires compatible mining hardware (normally an ASIC) or independently
          verified hosted hashrate connected to the provider account. Provider checks here are
          read-only: they do not start mining, create workers, or generate rewards.
        </p>
      </div>
      <div className="grid gap-3 lg:grid-cols-3">
        <article className="rounded-xl border bg-card p-4">
          <h3 className="font-semibold">ViaBTC · BTC</h3>
          <p className="mt-2 text-sm">
            {statusText(via.isFetching, via.isError, via.isFetched, via.data?.configured)}
          </p>
          {via.data?.configured ? (
            <dl className="mt-3 space-y-1 text-sm">
              <div>10m hashrate: {via.data.hashrate10m ?? "—"}</div>
              <div>Active workers: {via.data.activeWorkers ?? "—"}</div>
              <div>Pool profit: {via.data.totalProfit ?? "—"}</div>
              <div>Recent payouts: {via.data.payoutCount ?? "—"}</div>
            </dl>
          ) : null}
          {via.isError ? (
            <p role="alert" className="mt-2 text-xs text-destructive">
              {via.error instanceof Error ? via.error.message : "ViaBTC check failed."}
            </p>
          ) : null}
          {via.data?.message ? (
            <p className="mt-2 text-xs text-muted-foreground">{via.data.message}</p>
          ) : null}
          {via.data?.checkedAt ? (
            <p className="mt-3 text-xs text-muted-foreground">
              Checked: {new Date(via.data.checkedAt).toLocaleString()}
            </p>
          ) : null}
        </article>
        <article className="rounded-xl border bg-card p-4">
          <h3 className="font-semibold">F2Pool · Bitcoin</h3>
          <p className="mt-2 text-sm">
            {statusText(
              f2.isFetching,
              f2.isError,
              f2.isFetched,
              f2.data?.configured,
              Boolean(
                f2.data?.connectionStatus &&
                Object.values(f2.data.connectionStatus).some((value) => value === false),
              ),
            )}
          </p>
          {f2.data?.configured ? (
            <dl className="mt-3 space-y-1 text-sm">
              <div>Balance: {f2.data.balance ?? "—"}</div>
              <div>24h hashrate: {f2.data.average24hHashrate ?? "—"}</div>
              <div>Online workers: {f2.data.onlineWorkers ?? "—"}</div>
              <div>Paid: {f2.data.paid ?? "—"}</div>
            </dl>
          ) : null}
          {f2.isError ? (
            <p role="alert" className="mt-2 text-xs text-destructive">
              {f2.error instanceof Error ? f2.error.message : "F2Pool check failed."}
            </p>
          ) : null}
          {f2.data?.connectionErrors ? (
            <p className="mt-2 text-xs text-muted-foreground">
              Endpoint diagnostics:{" "}
              {Object.entries(f2.data.connectionErrors)
                .filter(([, code]) => code)
                .map(([endpoint, code]) => endpoint + ": " + code)
                .join(" · ") || "No endpoint errors"}
            </p>
          ) : null}
          {f2.data?.message ? (
            <p className="mt-2 text-xs text-muted-foreground">{f2.data.message}</p>
          ) : null}
          {f2.data?.checkedAt ? (
            <p className="mt-3 text-xs text-muted-foreground">
              Checked: {new Date(f2.data.checkedAt).toLocaleString()}
            </p>
          ) : null}
        </article>
        <article className="rounded-xl border bg-card p-4">
          <h3 className="font-semibold">AntPool · BTC</h3>
          <p className="mt-2 text-sm">
            {statusText(ant.isFetching, ant.isError, ant.isFetched, ant.data?.configured)}
          </p>
          {ant.data?.configured ? (
            <dl className="mt-3 space-y-1 text-sm">
              <div>Balance: {ant.data.balance ?? "—"}</div>
              <div>24h hashrate: {ant.data.hashrate1d ?? "—"}</div>
              <div>Active workers: {ant.data.activeWorkers ?? "—"}</div>
              <div>Paid out: {ant.data.paidOut ?? "—"}</div>
            </dl>
          ) : null}
          {ant.isError ? (
            <p role="alert" className="mt-2 text-xs text-destructive">
              {ant.error instanceof Error ? ant.error.message : "AntPool check failed."}
            </p>
          ) : null}
          {ant.data?.message ? (
            <p className="mt-2 text-xs text-muted-foreground">{ant.data.message}</p>
          ) : null}
          {ant.data?.checkedAt ? (
            <p className="mt-3 text-xs text-muted-foreground">
              Checked: {new Date(ant.data.checkedAt).toLocaleString()}
            </p>
          ) : null}
        </article>
      </div>
      <p className="text-xs text-muted-foreground">
        Provider API sync records pool-reported hashrate, workers, balances and payout history. It
        does not remotely start mining hardware or prove a payout reached a member wallet; verified
        receipts remain a separate financial step.
      </p>
    </section>
  );
}
