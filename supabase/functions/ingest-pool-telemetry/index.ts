// Signed, server-to-server ingestion for read-only pool telemetry.
// The HMAC authenticates the collector, not F2Pool itself. Every row remains "observed".
const json = (body: Record<string, unknown>, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json", "cache-control": "no-store" },
  });

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const MAX_BODY_BYTES = 16_384;
const MAX_CLOCK_SKEW_MS = 5 * 60 * 1000;
const ALLOWED_HASHRATE_UNITS = new Set(["H/s", "KH/s", "MH/s", "GH/s", "TH/s", "PH/s", "EH/s"]);

function safeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

function hex(bytes: ArrayBuffer): string {
  return [...new Uint8Array(bytes)].map((value) => value.toString(16).padStart(2, "0")).join("");
}

async function sign(secret: string, message: string): Promise<string> {
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  return hex(await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(message)));
}

async function readBoundedBody(request: Request): Promise<{ raw: string | null; tooLarge: boolean }> {
  const declaredLength = request.headers.get("content-length");
  if (declaredLength && /^\d+$/.test(declaredLength) && Number(declaredLength) > MAX_BODY_BYTES) {
    return { raw: null, tooLarge: true };
  }
  if (!request.body) return { raw: null, tooLarge: false };

  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      total += value.byteLength;
      if (total > MAX_BODY_BYTES) {
        await reader.cancel();
        return { raw: null, tooLarge: true };
      }
      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }

  const bytes = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.byteLength;
  }
  try {
    return { raw: new TextDecoder("utf-8", { fatal: true }).decode(bytes), tooLarge: false };
  } catch {
    return { raw: null, tooLarge: false };
  }
}

function optionalNumber(value: unknown): number | null | undefined {
  if (value === undefined || value === null || value === "") return null;
  if (typeof value !== "number" || !Number.isFinite(value) || value < 0) return undefined;
  return value;
}

Deno.serve(async (request: Request) => {
  if (request.method !== "POST") return json({ error: "method_not_allowed" }, 405);
  const secret = Deno.env.get("POOL_TELEMETRY_INGEST_SECRET");
  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!secret || secret.length < 32 || !supabaseUrl || !serviceKey) {
    return json({ error: "ingest_not_configured" }, 503);
  }

  const contentType = request.headers.get("content-type") ?? "";
  if (!/^application\/json(?:\s*;|$)/i.test(contentType)) {
    return json({ error: "content_type_must_be_json" }, 415);
  }
  const { raw, tooLarge } = await readBoundedBody(request);
  if (tooLarge) return json({ error: "payload_too_large" }, 413);
  if (raw === null) return json({ error: "invalid_body_encoding" }, 400);
  const timestamp = request.headers.get("x-chh-timestamp") ?? "";
  const signature = request.headers.get("x-chh-signature") ?? "";
  if (!/^\d{10,13}$/.test(timestamp) || !/^[0-9a-f]{64}$/i.test(signature)) {
    return json({ error: "missing_signature" }, 401);
  }
  const timestampMs = Number(timestamp) * (timestamp.length === 10 ? 1000 : 1);
  if (!Number.isSafeInteger(timestampMs) || Math.abs(Date.now() - timestampMs) > MAX_CLOCK_SKEW_MS) {
    return json({ error: "expired_signature" }, 401);
  }
  const expected = await sign(secret, timestamp + "." + raw);
  if (!safeEqual(signature.toLowerCase(), expected)) return json({ error: "invalid_signature" }, 401);

  let body: Record<string, unknown>;
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      return json({ error: "invalid_json_object" }, 400);
    }
    body = parsed as Record<string, unknown>;
  } catch {
    return json({ error: "invalid_json" }, 400);
  }
  const watcherId = body.watcher_id;
  const eventId = body.event_id;
  const sourceUrl = body.source_url;
  if (typeof watcherId !== "string" || !UUID.test(watcherId) ||
      typeof eventId !== "string" || !UUID.test(eventId) ||
      typeof sourceUrl !== "string" || sourceUrl.length > 2048) {
    return json({ error: "invalid_identity_fields" }, 400);
  }

  let suppliedUrl: URL;
  try {
    suppliedUrl = new URL(sourceUrl);
  } catch {
    return json({ error: "invalid_source_url" }, 400);
  }
  if (suppliedUrl.protocol !== "https:" ||
      (suppliedUrl.hostname !== "f2pool.com" && !suppliedUrl.hostname.endsWith(".f2pool.com")) ||
      suppliedUrl.port !== "" ||
      !/^\/mining-user-[a-z0-9-]+\/[A-Za-z0-9_-]+$/.test(suppliedUrl.pathname) ||
      suppliedUrl.username || suppliedUrl.password || suppliedUrl.search || suppliedUrl.hash) {
    return json({ error: "source_url_not_allowed" }, 400);
  }

  const hashrate = body.hashrate;
  const workers = body.active_workers;
  const unit = body.hashrate_unit;
  if (typeof hashrate !== "number" || !Number.isFinite(hashrate) || hashrate < 0 || hashrate > 1e30 ||
      typeof workers !== "number" || !Number.isSafeInteger(workers) || workers < 0 || workers > 1_000_000 ||
      typeof unit !== "string" || !ALLOWED_HASHRATE_UNITS.has(unit)) {
    return json({ error: "invalid_permission_one_metrics" }, 400);
  }
  const unpaid = optionalNumber(body.provider_reported_unpaid_amount);
  const asset = body.provider_reported_asset === "" ? null : (body.provider_reported_asset ?? null);
  const payoutStatus = body.provider_payout_status === "" ? null : (body.provider_payout_status ?? null);
  // Permission level 1 must never submit revenue or payout information.
  // Reject non-null values even though the database RPC would discard them.
  if (unpaid !== null || unpaid === undefined || (asset !== null && asset !== "") ||
      (payoutStatus !== null && payoutStatus !== "")) {
    return json({ error: "permission_level_one_metrics_only" }, 400);
  }

  const sourceObservedAt = body.source_observed_at;
  if (typeof sourceObservedAt !== "string" || !Number.isFinite(Date.parse(sourceObservedAt)) ||
      Date.parse(sourceObservedAt) > Date.now() + MAX_CLOCK_SKEW_MS ||
      Date.parse(sourceObservedAt) < Date.now() - 7 * 24 * 60 * 60 * 1000) {
    return json({ error: "invalid_observation_time" }, 400);
  }

  // The database RPC rechecks the kill switch and member consent under row locks,
  // then inserts the snapshot in the same transaction. This closes the race
  // between a successful check and a concurrent opt-out/kill-switch update.
  const rpcUrl = supabaseUrl.replace(/\/$/, "") + "/rest/v1/rpc/ingest_crypto_pool_telemetry_snapshot";
  const rpcResponse = await fetch(rpcUrl, {
    method: "POST",
    headers: {
      apikey: serviceKey,
      authorization: "Bearer " + serviceKey,
      "content-type": "application/json",
    },
    body: JSON.stringify({
      p_watcher_id: watcherId,
      p_event_id: eventId,
      p_source_url: suppliedUrl.toString(),
      p_hashrate: hashrate,
      p_hashrate_unit: unit,
      p_active_workers: workers,
      p_source_observed_at: sourceObservedAt,
    }),
  });
  if (!rpcResponse.ok) {
    let databaseCode = "";
    try {
      const errorBody = await rpcResponse.json();
      if (errorBody && typeof errorBody === "object" && "code" in errorBody &&
          typeof errorBody.code === "string") databaseCode = errorBody.code;
    } catch {
      // Keep database response details out of the public API.
    }
    if (databaseCode === "42501" || databaseCode === "55000") {
      return json({ error: "collector_or_watcher_not_authorized" }, 403);
    }
    if (databaseCode === "22023") return json({ error: "invalid_permission_one_metrics" }, 400);
    if (databaseCode === "23505") return json({ error: "event_id_payload_conflict" }, 409);
    return json({ error: "snapshot_insert_failed" }, 502);
  }
  const result = await rpcResponse.json();
  if (!result || typeof result !== "object" || result.accepted !== true ||
      typeof result.duplicate !== "boolean" || result.data_status !== "observed") {
    return json({ error: "snapshot_insert_failed" }, 502);
  }
  if (result.duplicate) return json({ accepted: true, duplicate: true, data_status: "observed" }, 200);
  return json({ accepted: true, duplicate: false, data_status: "observed" }, 201);
});
