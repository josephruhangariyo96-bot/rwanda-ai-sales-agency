type TelemetryDb = {
  from: (table: string) => {
    insert: (row: Record<string, unknown>) => Promise<{ error: { message: string } | null }>;
  };
};

export function safeProviderFailureCode(error: unknown): string {
  if (error instanceof Error && (error.name === "AbortError" || error.name === "TimeoutError")) {
    return "timeout";
  }
  const message = error instanceof Error ? error.message : "";
  const httpStatus = message.match(/HTTP (\d{3})/i)?.[1];
  if (httpStatus) return `http_${httpStatus}`;
  if (/rejected the read-only request/i.test(message)) return "provider_rejected";
  if (/unexpected response/i.test(message)) return "invalid_response";
  return "network_or_provider_error";
}

/**
 * Persist an immutable provider observation. This is operational telemetry only:
 * it must never be used as a wallet credit or as proof of platform revenue.
 */
export async function persistMiningProviderSnapshot(
  supabase: unknown,
  userId: string,
  provider: "viabtc" | "f2pool" | "antpool",
  asset: string,
  snapshot: Record<string, unknown>,
) {
  const db = supabase as TelemetryDb;
  const observedAt =
    typeof snapshot.checkedAt === "string" ? snapshot.checkedAt : new Date().toISOString();
  const connectionStatus = snapshot.connectionStatus;
  const requestStatus =
    connectionStatus && typeof connectionStatus === "object"
      ? Object.values(connectionStatus as Record<string, unknown>).some((value) => value === false)
        ? "partial"
        : "success"
      : "success";
  const { error } = await db.from("crypto_provider_telemetry").insert({
    provider_name: provider,
    asset_symbol: asset.toUpperCase(),
    account_label: typeof snapshot.account === "string" ? snapshot.account : null,
    request_status: requestStatus,
    observed_at: observedAt,
    payload: snapshot,
    created_by: userId,
  });
  if (error) {
    throw new Error("Provider data was received but could not be saved to the mining database.");
  }
}

/** Persist a failed provider check without exposing credentials or response bodies. */
export async function persistMiningProviderFailure(
  supabase: unknown,
  userId: string,
  provider: "viabtc" | "f2pool" | "antpool",
  asset: string,
  cause?: unknown,
) {
  const db = supabase as TelemetryDb;
  const { error } = await db.from("crypto_provider_telemetry").insert({
    provider_name: provider,
    asset_symbol: asset.toUpperCase(),
    account_label: null,
    request_status: "failed",
    observed_at: new Date().toISOString(),
    payload: {
      configured: true,
      error:
        "Provider check failed. Review the API credential, " +
          "permissions, account name and network allowlist.",
      failureCode:
        typeof cause === "string" && /^[a-z0-9_,]+$/.test(cause)
          ? cause
          : safeProviderFailureCode(cause),
      source: "server-side provider health check",
    },
    created_by: userId,
  });
  if (error) {
    throw new Error("Provider failure was detected but could not be saved to the mining database.");
  }
}
