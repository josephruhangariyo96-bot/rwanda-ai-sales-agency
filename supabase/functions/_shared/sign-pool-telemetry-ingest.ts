export type PoolTelemetryIngestPayload = {
  watcher_id: string;
  event_id: string;
  source_url: string;
  hashrate: number | null;
  hashrate_unit: string | null;
  active_workers: number | null;
  provider_reported_unpaid_amount: number | null;
  provider_reported_asset: string | null;
  provider_payout_status: string | null;
  source_observed_at: string | null;
};

export type SignedPoolTelemetryRequest = {
  body: string;
  headers: {
    "content-type": "application/json";
    "x-chh-timestamp": string;
    "x-chh-signature": string;
  };
};

function toHex(bytes: ArrayBuffer): string {
  return Array.from(new Uint8Array(bytes), (byte) => byte.toString(16).padStart(2, "0")).join("");
}

/**
 * Signs the exact serialized body expected by ingest-pool-telemetry.
 * Keep this helper in trusted server code only; never bundle it into a browser app.
 */
export async function signPoolTelemetryIngestRequest(
  payload: PoolTelemetryIngestPayload,
  secret: string,
  nowMs = Date.now(),
): Promise<SignedPoolTelemetryRequest> {
  if (secret.length < 32) throw new Error("ingest_secret_invalid");
  if (!Number.isSafeInteger(nowMs) || nowMs < 0) throw new Error("timestamp_invalid");

  const body = JSON.stringify(payload);
  const timestamp = String(Math.floor(nowMs / 1000));
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const signature = await crypto.subtle.sign(
    "HMAC",
    key,
    new TextEncoder().encode(timestamp + "." + body),
  );

  return {
    body,
    headers: {
      "content-type": "application/json",
      "x-chh-timestamp": timestamp,
      "x-chh-signature": toHex(signature),
    },
  };
}
