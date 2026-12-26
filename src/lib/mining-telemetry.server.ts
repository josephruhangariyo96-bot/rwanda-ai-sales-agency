type TelemetryDb = {
  from: (table: string) => {
    insert: (row: Record<string, unknown>) => Promise<{ error: { message: string } | null }>;
  };
};

export function safeProviderFailureCode(error: unknown): string {
  if (error instanceof Error && /timeout|abort/i.test(error.name)) return "timeout";
  const message = error instanceof Error ? error.message : "";
  const status = /HTTP (\d{3})/i.exec(message)?.[1];
  if (status) return `http_${status}`;
  const providerCode = /provider API rejected request \(code ([a-z0-9_-]{1,24})\)/i.exec(
    message,
  )?.[1];
  if (providerCode) return `provider_code_${providerCode.toLowerCase()}`;
  if (message.includes("rejected the read-only request")) return "provider_rejected";
  if (message.includes("unexpected response")) return "invalid_response";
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
  const failureCode =
    typeof cause === "string" && /^[a-z0-9_,]+$/.test(cause)
      ? cause
      : safeProviderFailureCode(cause);
  const { error } = await db.from("crypto_provider_telemetry").insert({
    provider_name: provider,
    asset_symbol: asset.toUpperCase(),
    account_label: null,
    request_status: "failed",
    observed_at: new Date().toISOString(),
    payload: {
      configured: true,
      error:
        "Provider check failed; review credentials, permissions, account and network allowlist.",
      failureCode,
      source: "server-side provider health check",
    },
    created_by: userId,
  });
  if (error) {
    throw new Error("Provider failure was detected but could not be saved to the mining database.");
  }
}
