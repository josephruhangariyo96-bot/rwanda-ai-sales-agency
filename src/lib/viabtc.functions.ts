import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseFunctionAuth } from "@/lib/supabase-function-auth";
import {
  persistMiningProviderFailure,
  persistMiningProviderSnapshot,
  safeProviderFailureCode,
} from "@/lib/mining-telemetry.server";

type JsonRecord = Record<string, unknown>;
const COINS = ["BTC", "BCH", "LTC", "ZEC", "DASH", "KAS"] as const;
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

async function viaBtcGet(
  path: string,
  params: Record<string, string>,
  apiKey: string,
): Promise<JsonRecord> {
  const query = new URLSearchParams(params);
  const response = await fetch(
    `https://www.viabtc.net/res/openapi/v1/${path}?${query.toString()}`,
    {
      method: "GET",
      headers: { "X-API-KEY": apiKey, Accept: "application/json" },
      signal: AbortSignal.timeout(10_000),
      cache: "no-store",
    },
  );
  if (!response.ok) {
    throw new Error(`ViaBTC request failed (HTTP ${response.status}).`);
  }
  const payload = record(await response.json());
  if (Number(payload.code) !== 0) {
    const code =
      String(payload.code ?? "unknown")
        .replace(/[^a-zA-Z0-9_-]/g, "")
        .slice(0, 24) || "unknown";
    throw new Error(
      `ViaBTC provider API rejected request (code ${code}). Check API key, IP whitelist and coin.`,
    );
  }
  return payload;
}

export const getViaBTCReadOnlyStatus = createServerFn({ method: "GET" })
  .validator((data: { coin: string }) => {
    if (!COINS.includes(data.coin as Coin)) {
      throw new Error("Unsupported ViaBTC coin.");
    }
    return { coin: data.coin as Coin };
  })
  .middleware([requireSupabaseFunctionAuth])
  .handler(async ({ data, context }) => {
    const { data: isAdmin, error: roleError } = await context.supabase.rpc("has_role", {
      _user_id: context.userId,
      _role: "admin",
    });
    if (roleError || isAdmin !== true) {
      throw new Error("Admin access required.");
    }

    const apiKey = [process.env.VIABTC_API_KEY, process.env.VIABTC_API_JOSEMIKE1]
      .map((value) => value?.trim())
      .find((value) => Boolean(value));
    if (!apiKey) {
      return {
        configured: false as const,
        message:
          "Add VIABTC_API_KEY as a server-only Vercel environment variable. " +
          "These read-only endpoints use API-key authentication; configure " +
          "the provider IP whitelist to match the hosting egress IP.",
      };
    }

    const params = { coin: data.coin };
    let hashPayload: JsonRecord;
    let profitPayload: JsonRecord;
    let paymentPayload: JsonRecord;
    try {
      [hashPayload, profitPayload, paymentPayload] = await Promise.all([
        viaBtcGet("hashrate", params, apiKey),
        viaBtcGet("profit", params, apiKey),
        viaBtcGet("wallet/payment/history", { ...params, limit: "10" }, apiKey),
      ]);
    } catch (error) {
      const failureCode = safeProviderFailureCode(error);
      await persistMiningProviderFailure(
        context.supabase,
        context.userId,
        "viabtc",
        data.coin,
        error,
      );
      throw new Error(
        `ViaBTC read-only check failed (${failureCode}). ` +
          "Review API key, IP whitelist and account permissions.",
      );
    }
    const hash = record(hashPayload.data);
    const profit = record(profitPayload.data);
    const paymentRows = Array.isArray(paymentPayload.data) ? paymentPayload.data : [];
    const payouts = paymentRows.slice(0, 10).map((item) => {
      const row = record(item);
      return {
        id: typeof row.id === "number" || typeof row.id === "string" ? String(row.id) : null,
        amount: numberOrNull(row.amount),
        transactionId: typeof row.tx === "string" ? row.tx : null,
        destination: maskAddress(row.address),
        createdAt: numberOrNull(row.create_time),
      };
    });

    const snapshot = {
      configured: true as const,
      coin: data.coin,
      checkedAt: new Date().toISOString(),
      hashrate10m: numberOrNull(hash.hashrate_10min),
      hashrate1h: numberOrNull(hash.hashrate_1hour),
      hashrate24h: numberOrNull(hash.hashrate_24hour),
      activeWorkers: numberOrNull(hash.active_workers),
      inactiveWorkers: numberOrNull(hash.unactive_workers),
      totalProfit: numberOrNull(profit.total_profit),
      ppsProfit: numberOrNull(profit.pps_profit),
      pplnsProfit: numberOrNull(profit.pplns_profit),
      recentPayouts: payouts,
      payoutCount: numberOrNull(paymentPayload.total),
      source: "ViaBTC official Pool API",
      note:
        "Read-only provider telemetry. Pool profit and payout history are not " +
        "proof of receipt and never credit the member wallet or commission ledger.",
    };
    await persistMiningProviderSnapshot(
      context.supabase,
      context.userId,
      "viabtc",
      data.coin,
      snapshot,
    );
    return snapshot;
  });
