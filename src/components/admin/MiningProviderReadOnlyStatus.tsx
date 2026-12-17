import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Button } from "@/components/ui/button";
import { getAntPoolReadOnlyStatus } from "@/lib/antpool.functions";
import { getF2PoolReadOnlyStatus } from "@/lib/f2pool.functions";
import { getViaBTCReadOnlyStatus } from "@/lib/viabtc.functions";

export function MiningProviderReadOnlyStatus() {
  const queryClient = useQueryClient();
  const viaBTC = useServerFn(getViaBTCReadOnlyStatus);
  const f2pool = useServerFn(getF2PoolReadOnlyStatus);
  const antpool = useServerFn(getAntPoolReadOnlyStatus);

  const via = useQuery({
    queryKey: ["provider-readonly-status", "viabtc", "BTC"],
    queryFn: () => viaBTC({ data: { coin: "BTC" } }),
    retry: false,
    staleTime: 60_000,
    refetchOnWindowFocus: false,
  });
  const f2 = useQuery({
    queryKey: ["provider-readonly-status", "f2pool", "bitcoin"],
    queryFn: () => f2pool({ data: { currency: "bitcoin" } }),
    retry: false,
    staleTime: 60_000,
    refetchOnWindowFocus: false,
  });
  const ant = useQuery({
    queryKey: ["provider-readonly-status", "antpool", "BTC"],
    queryFn: () => antpool({ data: { coin: "BTC" } }),
    retry: false,
    staleTime: 60_000,
    refetchOnWindowFocus: false,
  });

  const refresh = () =>
    queryClient.invalidateQueries({
      queryKey: ["provider-readonly-status"],
    });

  return (
    <section className="space-y-4 rounded-2xl border p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold">Mining provider API checks</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Admin-only read-only checks. Provider balances and estimates never credit
            member wallets or the 20% commission ledger.
          </p>
        </div>
        <Button
          type="button"
          variant="outline"
          onClick={() => void refresh()}
        >
          Refresh providers
        </Button>
      </div>

      <div className="grid gap-3 lg:grid-cols-3">
        <article className="rounded-xl border bg-card p-4">
          <h3 className="font-semibold">ViaBTC · BTC</h3>
          <p className="mt-2 text-sm">
            {via.isPending
              ? "Checking connection…"
              : via.isError
                ? "Request failed"
                : via.data?.configured
                  ? "Connected"
                  : "Credentials not detected"}
          </p>
          {via.data?.configured ? (
            <dl className="mt-3 space-y-1 text-sm">
              <div>10m hashrate: {via.data.hashrate10m ?? "—"}</div>
              <div>Active workers: {via.data.activeWorkers ?? "—"}</div>
              <div>Pool profit: {via.data.totalProfit ?? "—"}</div>
              <div>Recent payouts: {via.data.payoutCount ?? "—"}</div>
            </dl>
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
            {f2.isPending
              ? "Checking connection…"
              : f2.isError
                ? "Request failed"
                : f2.data?.configured
                  ? "Connected"
                  : "Credentials not detected"}
          </p>
          {f2.data?.configured ? (
            <dl className="mt-3 space-y-1 text-sm">
              <div>Balance: {f2.data.balance ?? "—"}</div>
              <div>24h hashrate: {f2.data.average24hHashrate ?? "—"}</div>
              <div>Online workers: {f2.data.onlineWorkers ?? "—"}</div>
              <div>Paid: {f2.data.paid ?? "—"}</div>
            </dl>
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
            {ant.isPending
              ? "Checking connection…"
              : ant.isError
                ? "Request failed"
                : ant.data?.configured
                  ? "Connected"
                  : "Credentials not detected"}
          </p>
          {ant.data?.configured ? (
            <dl className="mt-3 space-y-1 text-sm">
              <div>Balance: {ant.data.balance ?? "—"}</div>
              <div>24h hashrate: {ant.data.hashrate1d ?? "—"}</div>
              <div>Active workers: {ant.data.activeWorkers ?? "—"}</div>
              <div>Paid out: {ant.data.paidOut ?? "—"}</div>
            </dl>
          ) : null}
          {ant.data?.checkedAt ? (
            <p className="mt-3 text-xs text-muted-foreground">
              Checked: {new Date(ant.data.checkedAt).toLocaleString()}
            </p>
          ) : null}
        </article>
      </div>

      <p className="text-xs text-muted-foreground">
        A successful response confirms read-only account access only. It does not
        prove that mining hardware is running, a payout reached a wallet, or the
        platform earned revenue.
      </p>
    </section>
  );
}
