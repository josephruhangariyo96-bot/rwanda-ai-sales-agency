import { createHmac } from "node:crypto";
import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import {
  persistMiningProviderFailure,
  persistMiningProviderSnapshot,
  safeProviderFailureCode,
} from "@/lib/mining-telemetry.server";

type JsonRecord = Record<string, unknown>;
const COINS = ["BTC", "LTC", "ETH", "ZEC"] as const;
type Coin = (typeof COINS)[number];

function record(value: unknown): JsonRecord {
  return value && typeof value === "object" && !Array.isArray(value) ? (value as JsonRecord) : {};
}

function numberOrNull(value: unknown): number | null {
  const parsed =
    typeof value === "number"
      ? value
      : typeof value === "string" && value.trim()
        ? Number(value)
        : NaN;
  return Number.isFinite(parsed) && parsed >= 0 ? parsed : null;
}

function maskAddress(value: unknown): string | null {
  if (typeof value !== "string" || !value) return null;
  return value.length < 12 ? "••••" : value.slice(0, 5) + "…" + value.slice(-5);
}

function envValue(...values: Array<string | undefined>): string | undefined {
  return values.map((value) => value?.trim()).find((value) => Boolean(value));
}

function sign(userId: string, apiKey: string, nonce: string, secret: string) {
  return createHmac("sha256", secret)
    .update(userId + apiKey + nonce, "utf8")
    .digest("hex")
    .toUpperCase();
}

async function antPoolPost(
  endpoint: string,
  fields: Record<string, string>,
  credentials: { apiKey: string; apiSecret: string; userId: string },
  nonce: string,
): Promise<JsonRecord> {
  const signature = sign(credentials.userId, credentials.apiKey, nonce, credentials.apiSecret);
  const body = new URLSearchParams({
    ...fields,
    key: credentials.apiKey,
    nonce,
    signature,
    userId: credentials.userId,
  });
  const response = await fetch(`https://antpool.com/api/${endpoint}.htm`, {
    method: "POST",
    headers: {
      "Content-Type": "application/x-www-form-urlencoded",
      Accept: "application/json",
    },
    body,
    signal: AbortSignal.timeout(10_000),
    cache: "no-store",
  });
  if (!response.ok) {
    throw new Error(`AntPool request failed (HTTP ${response.status}).`);
  }
  const payload = record(await response.json());
  if (Number(payload.code) !== 0) {
    const code =
      String(payload.code ?? "unknown")
        .replace(/[^a-zA-Z0-9_-]/g, "")
        .slice(0, 24) || "unknown";
    throw new Error(
      `AntPool provider API rejected request (code ${code}). Check API key, secret, user ID and permissions.`,
    );
  }
  return record(payload.data);
}

export const getAntPoolReadOnlyStatus = createServerFn({ method: "GET" })
  .validator((data: { coin: string }) => {
    if (!COINS.includes(data.coin as Coin)) {
      throw new Error("Unsupported AntPool coin.");
    }
    return { coin: data.coin as Coin };
  })
  .middleware([requireSupabaseAuth])
  .handler(async ({ data, context }) => {
    const { data: isAdmin, error: roleError } = await context.supabase.rpc("has_role", {
      _user_id: context.userId,
      _role: "admin",
    });
    if (roleError || isAdmin !== true) {
      throw new Error("Admin access required.");
    }

    const apiKey = envValue(process.env.ANTPOOL_API_KEY, process.env.ANTPOOL_API_JOSEMIKE);
    const apiSecret = envValue(process.env.ANTPOOL_API_SECRET, process.env.ANTPOOL_AI_SECRET);
    // AntPool's official guide defines userId as the mining sub-account name.
    // ANTPOOL_API_USERNAME is therefore a valid fallback for deployments that
    // already store the sub-account there; it is not the API key's client ID.
    const userId = envValue(
      process.env.ANTPOOL_USER_ID,
      process.env.ANTPOOL_API_USERNAME,
      process.env.ANTPOOL_USER_JOSEMIKE,
    );
    if (!apiKey || !apiSecret || !userId) {
      return {
        configured: false as const,
        message:
          "Add ANTPOOL_API_KEY, ANTPOOL_API_SECRET and ANTPOOL_USER_ID (or " +
          "ANTPOOL_API_USERNAME containing the exact AntPool sub-account name) " +
          "as server-only Vercel environment variables. Limit API permissions " +
          "to read-only endpoints.",
      };
    }

    const credentials = { apiKey, apiSecret, userId };
    const baseNonce = Date.now() * 10;
    let account: JsonRecord;
    let hashrate: JsonRecord;
    let workersResponse: JsonRecord;
    let payoutsResponse: JsonRecord;
    try {
      account = await antPoolPost("account", { coin: data.coin }, credentials, String(baseNonce));
      hashrate = await antPoolPost(
        "hashrate",
        { coin: data.coin },
        credentials,
        String(baseNonce + 1),
      );
      workersResponse = await antPoolPost(
        "workers",
        {
          coin: data.coin,
          clientUserId: userId,
          groupId: "All",
          pageEnable: "1",
          page: "1",
          pageSize: "50",
        },
        credentials,
        String(baseNonce + 2),
      );
      payoutsResponse = await antPoolPost(
        "paymentHistoryV2",
        {
          coin: data.coin,
          pageEnable: "1",
          type: "payout",
          page: "1",
          pageSize: "10",
        },
        credentials,
        String(baseNonce + 3),
      );
    } catch (error) {
      const failureCode = safeProviderFailureCode(error);
      await persistMiningProviderFailure(
        context.supabase,
        context.userId,
        "antpool",
        data.coin,
        error,
      );
      throw new Error(
        `AntPool read-only check failed (${failureCode}). ` +
          "Review API key, secret, sub-account name and permissions.",
      );
    }

    const workerRows = Array.isArray(workersResponse.rows) ? workersResponse.rows : [];
    const payoutRows = Array.isArray(payoutsResponse.rows) ? payoutsResponse.rows : [];
    const payouts = payoutRows.slice(0, 10).map((item) => {
      const row = record(item);
      return {
        id: typeof row.id === "number" || typeof row.id === "string" ? String(row.id) : null,
        amount: numberOrNull(
          typeof row.amount === "string" ? row.amount.replace(/^-/, "") : row.amount,
        ),
        transactionId: typeof row.txId === "string" ? row.txId : null,
        destination: maskAddress(row.walletAddress),
        timestamp: typeof row.timestamp === "string" ? row.timestamp : null,
      };
    });

    const snapshot = {
      configured: true as const,
      coin: data.coin,
      checkedAt: new Date().toISOString(),
      balance: numberOrNull(account.balance),
      totalEarned: numberOrNull(account.earnTotal),
      paidOut: numberOrNull(account.paidOut),
      last24hEarnings: numberOrNull(account.earn24Hours),
      hashrate10m: numberOrNull(hashrate.last10m),
      hashrate1h: numberOrNull(hashrate.last1h),
      hashrate1d: numberOrNull(hashrate.last1d),
      activeWorkers: numberOrNull(hashrate.activeWorkers),
      totalWorkers: numberOrNull(hashrate.totalWorkers),
      workers: workerRows.slice(0, 50).map((item) => {
        const row = record(item);
        return {
          name: maskAddress(row.worker),
          hashrate1h: numberOrNull(row.last1h),
          hashrate1d: numberOrNull(row.last1d),
        };
      }),
      recentPayouts: payouts,
      source: "AntPool official User API",
      note:
        "Read-only pool telemetry. Pool balance and payment history are not " +
        "proof of receipt and never credit the member wallet or commission ledger.",
    };
    await persistMiningProviderSnapshot(
      context.supabase,
      context.userId,
      "antpool",
      data.coin,
      snapshot,
    );
    return snapshot;
  });
