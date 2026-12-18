import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import {
  persistMiningProviderFailure,
  persistMiningProviderSnapshot,
  safeProviderFailureCode,
} from "@/lib/mining-telemetry.server";

type JsonRecord = Record<string, unknown>;

async function f2poolRead(endpoint: string, body: JsonRecord, token: string): Promise<JsonRecord> {
  const response = await fetch(`https://api.f2pool.com/v2/${endpoint}`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "F2P-API-SECRET": token,
    },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(10_000),
    cache: "no-store",
  });
  if (!response.ok) {
    throw new Error(`F2Pool request failed (HTTP ${response.status}).`);
  }
  const payload: unknown = await response.json();
  if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
    throw new Error("F2Pool returned an unexpected response.");
  }
  const data = payload as JsonRecord;
  if (data.code !== undefined && data.code !== 0 && data.code !== "0") {
    throw new Error(
      "F2Pool rejected the read-only request. Check token permissions and account name.",
    );
  }
  return data;
}

function numeric(source: unknown, key: string): number | null {
  if (!source || typeof source !== "object") return null;
  const value = (source as JsonRecord)[key];
  const parsed =
    typeof value === "number"
      ? value
      : typeof value === "string" && value.trim() !== ""
        ? Number(value)
        : NaN;
  return Number.isFinite(parsed) ? parsed : null;
}

export const getF2PoolReadOnlyStatus = createServerFn({ method: "GET" })
  .validator((data: { currency: string }) => {
    const supportedCurrencies = [
      "bitcoin",
      "bitcoin-cash",
      "litecoin",
      "dogecoin",
      "ethereum-classic",
      "zcash",
      "dash",
      "conflux",
      "decred",
      "handshake",
      "kadena",
      "nervos",
    ];
    if (!supportedCurrencies.includes(data.currency)) {
      throw new Error("This currency is not enabled in the F2Pool dashboard integration.");
    }
    return data;
  })
  .middleware([requireSupabaseAuth])
  .handler(async ({ data, context }) => {
    const { data: isAdmin, error: roleError } = await context.supabase.rpc("has_role", {
      _user_id: context.userId,
      _role: "admin",
    });
    if (roleError || !isAdmin) throw new Error("Admin access required.");

    const token = [process.env.F2POOL_API_TOKEN, process.env.F2POOL_API_JOSEMIKE]
      .map((value) => value?.trim())
      .find((value) => Boolean(value));
    const username = [process.env.F2POOL_MINING_USERNAME, process.env.F2POOL_MINING_JOSEMIKE]
      .map((value) => value?.trim())
      .find((value) => Boolean(value));
    if (!token || !username) {
      return {
        configured: false as const,
        message:
          "Add F2POOL_API_TOKEN and F2POOL_MINING_USERNAME as server-only " +
          "environment variables in Vercel.",
      };
    }

    const request = { currency: data.currency, mining_user_name: username };
    const supportsHashrate = ["bitcoin", "bitcoin-cash", "litecoin"].includes(data.currency);
    const [balanceResult, hashrateResult, workersResult] = await Promise.allSettled([
      f2poolRead(
        "assets/balance",
        {
          ...request,
          calculate_estimated_income: false,
          historical_total_income_outcome: false,
        },
        token,
      ),
      supportsHashrate ? f2poolRead("hash_rate/info", request, token) : Promise.resolve(null),
      supportsHashrate
        ? f2poolRead("hash_rate/worker/list", request, token)
        : Promise.resolve(null),
    ]);

    const balanceData =
      balanceResult.status === "fulfilled" ? balanceResult.value.balance_info : null;
    const hashData =
      hashrateResult.status === "fulfilled" && hashrateResult.value
        ? hashrateResult.value.info
        : null;
    const workersData =
      workersResult.status === "fulfilled" && workersResult.value
        ? workersResult.value.workers
        : null;
    const workers = Array.isArray(workersData) ? workersData : [];
    const onlineWorkers = workers.filter((worker) => {
      if (!worker || typeof worker !== "object" || Array.isArray(worker)) return false;
      const status = (worker as JsonRecord).status;
      return status === 0 || status === "0";
    }).length;
    const connectionStatus = {
      balance: balanceResult.status === "fulfilled",
      hashrate: supportsHashrate ? hashrateResult.status === "fulfilled" : null,
      workers: supportsHashrate ? workersResult.status === "fulfilled" : null,
    };
    const connectionErrors = {
      balance:
        balanceResult.status === "rejected" ? safeProviderFailureCode(balanceResult.reason) : null,
      hashrate:
        hashrateResult.status === "rejected"
          ? safeProviderFailureCode(hashrateResult.reason)
          : null,
      workers:
        workersResult.status === "rejected" ? safeProviderFailureCode(workersResult.reason) : null,
    };
    if (
      !connectionStatus.balance &&
      connectionStatus.hashrate !== true &&
      connectionStatus.workers !== true
    ) {
      const telemetryAsset =
        (
          {
            bitcoin: "BTC",
            "bitcoin-cash": "BCH",
            litecoin: "LTC",
            dogecoin: "DOGE",
            "ethereum-classic": "ETC",
            zcash: "ZEC",
            dash: "DASH",
            conflux: "CFX",
            decred: "DCR",
            handshake: "HNS",
            kadena: "KDA",
            nervos: "CKB",
          } as Record<string, string>
        )[data.currency] ?? "BTC";
      const failureCodes = [
        balanceResult.status === "rejected" ? safeProviderFailureCode(balanceResult.reason) : null,
        hashrateResult.status === "rejected"
          ? safeProviderFailureCode(hashrateResult.reason)
          : null,
        workersResult.status === "rejected"
          ? safeProviderFailureCode(workersResult.reason)
          : null,
      ].filter((value): value is string => Boolean(value));
      await persistMiningProviderFailure(
        context.supabase,
        context.userId,
        "f2pool",
        telemetryAsset,
        failureCodes.join(","),
      );
      throw new Error(
        `F2Pool account check failed (${failureCodes.join(",") || "no_data"}). ` +
          "Check token permissions and mining account name.",
      );
    }

    const snapshot = {
      configured: true as const,
      account: username,
      currency: (
        {
          bitcoin: "BTC",
          "bitcoin-cash": "BCH",
          litecoin: "LTC",
          dogecoin: "DOGE",
          "ethereum-classic": "ETC",
          zcash: "ZEC",
          dash: "DASH",
          conflux: "CFX",
          decred: "DCR",
          handshake: "HNS",
          kadena: "KDA",
          nervos: "CKB",
        } as Record<string, string>
      )[data.currency],
      supportsHashrate,
      checkedAt: new Date().toISOString(),
      connectionStatus,
      connectionErrors,
      balance: numeric(balanceData, "balance"),
      totalIncome: numeric(balanceData, "total_income"),
      paid: numeric(balanceData, "paid"),
      yesterdayIncome: numeric(balanceData, "yesterday_income"),
      immatureBalance: numeric(balanceData, "immature_balance"),
      currentHashrate: numeric(hashData, "hash_rate"),
      average1hHashrate: numeric(hashData, "h1_hash_rate"),
      average24hHashrate: numeric(hashData, "h24_hash_rate"),
      stale24hHashrate: numeric(hashData, "h24_stale_hash_rate"),
      workerCount: connectionStatus.workers ? workers.length : null,
      onlineWorkers: connectionStatus.workers ? onlineWorkers : null,
      source: "F2Pool API v2",
      note: supportsHashrate
        ? "Read-only pool data. Estimates are not guaranteed payouts; actual " +
          "mining requires connected compatible hardware."
        : "Balance endpoint only for this coin in the current integration. " +
          "Hashrate and worker metrics are not available through this F2Pool API module.",
    };
    await persistMiningProviderSnapshot(
      context.supabase,
      context.userId,
      "f2pool",
      String(snapshot.currency ?? data.currency).toUpperCase(),
      snapshot,
    );
    return snapshot;
  });
