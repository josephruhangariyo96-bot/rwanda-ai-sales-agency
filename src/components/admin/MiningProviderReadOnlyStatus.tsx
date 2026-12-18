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
  const [provider, setProvider] = useState<keyof typeof antminerPools>("viabtc");
  const [account, setAccount] = useState("");
  const [worker, setWorker] = useState("antminer01");
  const [password, setPassword] = useState("x");
  const [copied, setCopied] = useState(false);
  const selected = antminerPools[provider];
  const workerName = account.trim() && worker.trim() ? `${...[truncated]    refetchOnWindowFocus: false,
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
      <AntminerSetupAssistant ...[truncated]