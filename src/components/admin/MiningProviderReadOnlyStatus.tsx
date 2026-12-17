import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Button } from "@/components/ui/button";
import { getViaBTCReadOnlyStatus } from "@/lib/viabtc.functions";
import { getF2PoolReadOnlyStatus } from "@/lib/f2pool.functions";
import { getAntPoolReadOnlyStatus } from "@/lib/antpool.functions";

function StatusCard({
  name,
  loading,
  error,
  configured,
  checkedAt,
  metrics,
}: {
  name: string;
  loading: boolean;
  error: boolean;
  configured?: boolean;
  checkedAt?: string;
  metrics?: Array<[string, string | number | null | undefined]>;
}) {
  return (
    <article className="rounded-xl border bg-card p-4">
      <div className="flex items-center justify-between gap-2">
        <h3 className="font-semibold">{name}</h3>
        <span className="text-xs text-muted-foreground">
          {loading
            ? "Checking…"
            : error
              ? "Request failed"
              : configured
                ? "Connected"
                : "Not configured"}
        </span>
      </div>
      {error ? (
        <p className="mt-2 text-sm text-destructive">
          Provider request failed. Check API permissions, account name and provider IP
          restrictions.
        </p>
      ) : configured === false ? (
        <p className="mt-2 text-sm text-muted-foreground">
          Credentials were not detected by the server. Confirm the server-only Vercel variables.
        </p>
      ) : (
        <dl className="mt-3 grid grid-cols-2 gap-2 text-sm">
          {(metrics ?? []).map(([label, value]) => (
            <div key={label} className="rounded-md bg-muted/40 p-2">
              <dt className="text-xs text-muted-foreground">{label}</dt>
              <dd className="font-medium">{value ?? "—"}</dd>
            </div>
          ))}
        </dl>
      )}
      {checkedAt ? (
        <p className="mt-3 text-xs text-muted-foreground">
          Checked: {new Date(checkedAt).toLocaleString()}
        </p>
      ) : null}
    </article>
  );
}

export function MiningProviderReadOnlyStatus() {
  const queryClient = useQueryClient();
  const viaBTC = useServerFn(getViaBTCReadOnlyStatus);
  const f2pool = useServerFn(getF2PoolReadOnlyStatus);
  const antpool = useServerFn(getAntPoolReadOnlyStatus);

  const viaQuery = useQuery({
    queryKey: ["provider-readonly-status", "viabtc", "BTC"],
    queryFn: () => viaBTC({ data: { coin: "BTC" } }),
    retry: false,
    staleTime: 60_000,
    refetchOnWindowFocus: false,
  });
  const f2Query = useQuery({
    queryKey: ["provider-readonly-status", "f2pool", "bitcoin"],
    queryFn: () => f2pool({ data: { currency: "bitcoin" } }),
    retry: false,
    staleTime: 60_000,
    refetchOnWindowFocus: false,
  });
  const antQuery = useQuery({
    queryKey: ["provider-readonly-status", "antpool", "BTC"],
    queryFn: () => antpool({ data: { coin: "BTC" } }),
    retry: false,
    staleTime: 60_000,
    refetchOnWindowFocus: false,
  });

  const refresh = () =>
    queryClient.invalidateQueries({ queryKey: ["provider-readonly-status"] });

  const via = viaQuery.data;
  const f2 = f2Query.data;
  const ant = antQuery.data;

  return (
    <section className="space-y-4 rounded-2xl border p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold">Mining provider API checks</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Admin-only, read-only checks. Pool balances and estimated earnings never credit member
            wallets or the 20% commission ledger.
          </p>
        </div>
        <Button type="button" variant="outline" onClick={() => void refresh()}>
          Refresh providers
        </Button>
      </div>
      <div className="grid gap-3 lg:grid-cols-3">
        <StatusCard
          name="ViaBTC · BTC"
          loading={viaQuery.isPending}
          error={viaQuery.isError}
          configured={via?.configured}
          checkedAt={via?.checkedAt}
          metrics={
            via?.configured
              ? [
                  ["10m hashrate", via.hashrate10m],
                  ["Active workers", via.activeWorkers],
                  ["Pool profit", via.totalProfit],
                  ["Recent payouts", via.payoutCount],
                ]
              : []
          }
        />
        <StatusCard
          name="F2Pool · Bitcoin"
          loading={f2Query.isPending}
          error={f2Query.isError}
          configured={f2?.configured}
          checkedAt={f2?.checkedAt}
          metrics={
            f2?.configured
              ? [
                  ["Balance", f2.balance],
                  ["24h hashrate", f2.average24hHashrate],
                  ["Online workers", f2.onlineWorkers],
                  ["Paid", f2.paid],
                ]
              : []
          }
        />
        <StatusCard
          name="AntPool · BTC"
          loading={antQuery.isPending}
          error={antQuery.isError}
          configured={ant?.configured}
          checkedAt={ant?.checkedAt}
          metrics={
            ant?.configured
              ? [
                  ["Balance", ant.balance],
                  ["24h hashrate", ant.hashrate1d],
                  ["Active workers", ant.activeWorkers],
                  ["Paid out", ant.paidOut],
                ]
              : []
          }
        />
      </div>
      <p className="text-xs text-muted-foreground">
        A successful API response confirms read-only account access only. It does not prove that a
        miner is running, that a payout reached a wallet, or that the platform earned revenue.
      </p>
    </section>
  );
}
