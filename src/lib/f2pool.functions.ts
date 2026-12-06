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
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}

export const getF2PoolReadOnlyStatus = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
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

    const request = { currency: "bitcoin", mining_user_name: username };
    const [balanceResult, hashrateResult, workersResult] = await Promise.all([
      f2poolRead("assets/balance", {
        ...request,
        calculate_estimated_income: false,
        historical_total_income_outcome: false,
      }, token),
      f2poolRead("hash_rate/info", request, token),
      f2poolRead("hash_rate/worker/list", request, token),
    ]);

    const balanceInfo = balanceResult.balance_info;
    const hashInfo = hashrateResult.info;
    const workers = Array.isArray(workersResult.workers) ? workersResult.workers : [];
    const onlineWorkers = workers.filter((worker) =>
      !!worker && typeof worker === "object" &&
      (worker as JsonRecord).status === 0
    ).length;

    return {
      configured: true as const,
      account: username,
      currency: "BTC",
      checkedAt: new Date().toISOString(),
      balance: numeric(balanceInfo, "balance"),
      totalIncome: numeric(balanceInfo, "total_income"),
      paid: numeric(balanceInfo, "paid"),
      yesterdayIncome: numeric(balanceInfo, "yesterday_income"),
      immatureBalance: numeric(balanceInfo, "immature_balance"),
      currentHashrate: numeric(hashInfo, "hash_rate"),
      average24hHashrate: numeric(hashInfo, "h24_hash_rate"),
      workerCount: workers.length,
      onlineWorkers,
      source: "F2Pool API v2",
      note: "Read-only pool data. Estimates are not guaranteed payouts; actual mining requires connected compatible hardware.",
    };
  });
