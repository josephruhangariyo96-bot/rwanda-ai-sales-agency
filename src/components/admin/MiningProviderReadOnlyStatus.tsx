import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { getAntPoolReadOnlyStatus } from "@/lib/antpool.functions";
import { getF2PoolReadOnlyStatus } from "@/lib/f2pool.functions";
import { getViaBTCReadOnlyStatus } from "@/lib/viabtc.functions";

const antminerPools = {
  viabtc: {
    label: "ViaBTC",
    workerHint: "Pool user ID",
    urls: [
      "stratum+tcp://btc.viabtc.io:3333",
      "stratum+tcp://btc.viabtc.io:443",
      "stratum+tcp://btc.viabtc.cc:3333",
    ],
    workerFormat: "userID.workerID",
    docs: "https://support.viabtc.com/hc/en-us/articles/7207401012879-BTC-Mining",
  },
  f2pool: {
    label: "F2Pool",
    workerHint: "F2Pool account name",
    urls: [
      "stratum+tcp://btc-africa.f2pool.com:1314",
      "stratum+tcp://btc-africa.f2pool.com:25",
      "stratum+tcp://btc-africa.f2pool.com:3333",
    ],
    workerFormat: "accountname.workername",
    docs: "https://f2pool.io/mining/guides/how-to-mine-bitcoin/",
  },
  antpool: {
    label: "AntPool",
    workerHint: "AntPool BTC sub-account",
    urls: [
      "stratum+tcp://ss.antpool.com:3333",
      "stratum+tcp://ss.antpool.com:443",
      "stratum+tcp://ss.antpool.com:25",
    ],
    workerFormat: "subaccount.workername",
    docs: "https://antpoolsupport-hc.zendesk.com/hc/en-us/articles/5984340865177-BTC-BCH-Mining-Tutorial",
  },
} as const;

function AntminerSetupAssistant() {
  const [provider, setProvider] = useState<
    keyof typeof antminerPools
  >("viabtc");
  const [account, setAccount] = useState("");
  const [worker, setWorker] = useState("antminer01");
  const [password, setPassword] = useState("x");
  const [copied, setCopied] = useState(false);
  const selected = antminerPools[provider];
  const workerName =
    account.trim() && worker.trim()
      ? `${account.trim()}.${worker.trim()}`
      : "";
  const config = selected.urls
    .map(
      (url, index) =>
        `Pool ${index + 1}: ${url}\nWorker: ${workerName || "<account>.<worker>"}\nPassword: ${password || "x"}`,
    )
    .join("\n\n");

  async function copyConfig() {
    try {
      await navigator.clipboard.writeText(config);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  }

  return (
    <section
      className="space-y-4 rounded-2xl border border-primary/30 bg-card p-5"
    >
      <div>
        <h2 className="text-xl font-bold">Unified Antminer setup</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Prepare a verified BTC Stratum profile for one selected pool. Save the
          profile in the Antminer web interface; this dashboard does not
          remotely start the ASIC.
        </p>
      </div>
      <div className="grid gap-2 sm:grid-cols-3">
        {(["viabtc", "f2pool", "antpool"] as const).map((key) => (
          <Button
            key={key}
            type="button"
            variant={provider === key ? "default" : "outline"}
            onClick={() => {
              setProvider(key);
              setCopied(false);
            }}
          >
            {antminerPools[key].label}
          </Button>
        ))}
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="space-y-1">
          <Label htmlFor="antminer-pool-account">{selected.workerHint}</Label>
          <Input
            id="antminer-pool-account"
            autoComplete="off"
            value={account}
            onChange={(event) => {
              setAccount(event.target.value);
              setCopied(false);
            }}
            placeholder="Enter exact pool account / sub-account"
          />
        </div>
        <div className="space-y-1">
          <Label htmlFor="antminer-worker-name">Worker label</Label>
          <Input
            id="antminer-worker-name"
            autoComplete="off"
            value={worker}
            onChange={(event) => {
              setWorker(event.target.value);
              setCopied(false);
            }}
            placeholder="antminer01"
          />
        </div>
        <div className="space-y-1 sm:col-span-2">
          <Label htmlFor="antminer-worker-password">
            Worker password (not your pool login password)
          </Label>
          <Input
            id="antminer-worker-password"
            autoComplete="off"
            value={password}
            onChange={(event) => {
              setPassword(event.target.value);
              setCopied(false);
            }}
            placeholder="x"
          />
        </div>
      </div>
      <div className="rounded-xl border bg-muted/30 p-3">
        <div className="mb-2 flex items-center justify-between gap-2">
          <h3 className="font-semibold">Antminer Pool 1–3 configuration</h3>
          <Button
            type="button"
            size="sm"
            variant="outline"
            disabled={!account.trim() || !worker.trim()}
            onClick={() => void copyConfig()}
          >
            {copied ? "Copied" : "Copy settings"}
          </Button>
        </div>
        <pre
          className="overflow-x-auto whitespace-pre-wrap break-all text-xs leading-6"
        >
          {config}
        </pre>
        <p className="mt-2 text-xs text-muted-foreground">
          These three slots are failover endpoints for the selected provider,
          not three simultaneous pools. Choose a different provider above to
          generate its own profile.
        </p>
      </div>
      <ol className="list-decimal space-y-1 pl-5 text-sm text-muted-foreground">
        <li>
          Confirm the exact Antminer model and that it supports SHA-256 /
          Bitcoin.
        </li>
        <li>
          Connect the miner by Ethernet and find its local IP address in your
          router.
        </li>
        <li>
          Open that IP on a device on the same network; sign in to the miner's
          own
          interface.
        </li>
        <li>
          Open Miner Configuration / Pool, paste the three entries, then Save &
          Apply.
        </li>
        <li>
          After 10–15 minutes, confirm accepted hashrate and active worker on
          the selected pool.
        </li>
      </ol>
      <p className="text-xs text-muted-foreground">
        Official setup reference:{" "}
        <a
          className="underline"
          href={selected.docs}
          target="_blank"
          rel="noreferrer"
        >
          {selected.label} BTC mining instructions
        </a>
        . Check your model-specific firmware manual before saving.
      </p>
      <p className="text-xs text-amber-600">
        Keep API keys and API secrets only in server-side Vercel environment
        variables. Never enter them in Antminer worker fields or share them in
        chat. Pool telemetry is not a wallet payout.
      </p>
    </section>
  );
}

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
            Provider observations are saved as timestamped mining telemetry
            in the database. Pool estimates and balances never credit member
            wallets or the 20% commission ledger.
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
        <p className="font-semibold">
          Mobile + Windows support · No miner connected
        </p>
        <p className="mt-1 text-muted-foreground">
          Members can use the dashboard on Android phones and Windows computers.
          Actual Bitcoin pool mining still requires compatible mining hardware
          (normally an ASIC) or independently verified hosted hashrate connected
          to the provider account. Provider checks here are read-only: they
          do not start mining, create workers, or generate rewards.
        </p>
      </div>
      <AntminerSetupAssistant />
      <div className="grid gap-3 lg:grid-cols-3">
        <article className="rounded-xl border bg-card p-4">
          <h3 className="font-semibold">ViaBTC · BTC</h3>
          <p className="mt-2 text-sm">
            {statusText(
              via.isFetching,
              via.isError,
              via.isFetched,
              via.data?.configured,
            )}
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
              {via.error instanceof Error
                ? via.error.message
                : "ViaBTC check failed."}
            </p>
          ) : null}
          {via.data?.message ? (
            <p className="mt-2 text-xs text-muted-foreground">
              {via.data.message}
            </p>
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
                  Object.values(f2.data.connectionStatus).some(
                    (value) => value === false,
                  ),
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
              {f2.error instanceof Error
                ? f2.error.message
                : "F2Pool check failed."}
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
            <p className="mt-2 text-xs text-muted-foreground">
              {f2.data.message}
            </p>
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
            {statusText(
              ant.isFetching,
              ant.isError,
              ant.isFetched,
              ant.data?.configured,
            )}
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
              {ant.error instanceof Error
                ? ant.error.message
                : "AntPool check failed."}
            </p>
          ) : null}
          {ant.data?.message ? (
            <p className="mt-2 text-xs text-muted-foreground">
              {ant.data.message}
            </p>
          ) : null}
          {ant.data?.checkedAt ? (
            <p className="mt-3 text-xs text-muted-foreground">
              Checked: {new Date(ant.data.checkedAt).toLocaleString()}
            </p>
          ) : null}
        </article>
      </div>
      <p className="text-xs text-muted-foreground">
        Provider API sync records pool-reported hashrate, workers, balances and
        payout history. It does not remotely start mining hardware or prove a
        payout reached a member wallet; verified receipts remain a separate
        financial step.
      </p>
    </section>
  );
}
