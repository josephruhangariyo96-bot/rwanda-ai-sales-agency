import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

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
  if (!response.ok) throw new Error(`F2Pool request failed (HTTP ${response.status}).`);
  const payload: unknown = await response.json();
  if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
    throw new Error("F2Pool returned an unexpected response.");
  }
  const data = payload as JsonRecord;
  if (data.code !== undefined && data.code !== 0 && data.code !== "0") {
    throw new Error("F2Pool rejected the read-only request. Check token permissions and account name.");
  }
  return data;
}

function numeric(source: unknown, key: string): number | null {
  if (!source || typeof source !== "object") return null;
  const value = (source as JsonRecord)[key];
  const parsed = typeof value === "number" ? value : typeof value === "string" && value.trim() !== "" ? Number(value) : NaN;
  return Number.isFinite(parsed) ? parsed : null;
}

export const getF2PoolReadOnlyStatus = createServerFn({ method: "GET" })
  .inputValidator((data: { currency: string }) => {
    const supportedCurrencies = ["bitcoin", "bitcoin-cash", "litecoin"];
    if (!supportedCurrencies.includes(data.currency)) {
      throw new Error("F2Pool hashrate API supports BTC, BCH and LTC only.");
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

    const token = process.env.F2POOL_API_TOKEN;
    const username = process.env.F2POOL_MINING_USERNAME;
    if (!token || !username) {
      return {
        configured: false as const,
        message: "Add F2POOL_API_TOKEN and F2POOL_MINING_USERNAME as server-only environment variables in Vercel.",
      };
    }

    const request = { currency: data.currency, mining_user_name: username };
    const [balanceResult, hashrateResult, workersResult] = await Promise.allSettled([
      f2poolRead("assets/balance", {
        ...request,
        calculate_estimated_income: false,
        historical_total_income_outcome: false,
      }, token),
      f2poolRead("hash_rate/info", request, token),
      f2poolRead("hash_rate/worker/list", request, token),
    ]);

    const balanceData = balanceResult.status === "fulfilled" ? balanceResult.value.balance_info : null;
    const hashData = hashrateResult.status === "fulfilled" ? hashrateResult.value.info : null;
    const workersData = workersResult.status === "fulfilled" ? workersResult.value.workers : null;
    const workers = Array.isArray(workersData) ? workersData : [];
    const onlineWorkers = workers.filter((worker) =>
      !!worker && typeof worker === "object" &&
      ((worker as JsonRecord).status === 0 || (worker as JsonRecord).status === "0")
    ).length;
    const connectionStatus = {
      balance: balanceResult.status === "fulfilled",
      hashrate: hashrateResult.status === "fulfilled",
      workers: workersResult.status === "fulfilled",
    };
    if (!connectionStatus.balance && !connectionStatus.hashrate && !connectionStatus.workers) {
      throw new Error("F2Pool did not return any account data. Check API access, token permissions and mining account name.");
    }

    return {
      configured: true as const,
      account: username,
      currency: data.currency === "bitcoin" ? "BTC" : data.currency === "bitcoin-cash" ? "BCH" : "LTC",
      checkedAt: new Date().toISOString(),
      connectionStatus,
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
      note: "Read-only pool data. Estimates are not guaranteed payouts; actual mining requires connected compatible hardware.",
    };
  });
