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
  if (!secret || !supabaseUrl || !serviceKey) {
    return json({ error: "ingest_not_configured" }, 503);
  }

  const raw = await request.text();
  if (new TextEncoder().encode(raw).byteLength > MAX_BODY_BYTES) {
    return json({ error: "payload_too_large" }, 413);
  }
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
    body = JSON.parse(raw);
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
      suppliedUrl.username || suppliedUrl.password || suppliedUrl.search || suppliedUrl.hash) {
    return json({ error: "source_url_not_allowed" }, 400);
  }

  const hashrate = optionalNumber(body.hashrate);
  const workers = optionalNumber(body.active_workers);
  const unpaid = optionalNumber(body.provider_reported_unpaid_amount);
  if (hashrate === undefined || workers === undefined || unpaid === undefined ||
      (workers !== null && !Number.isSafeInteger(workers))) {
    return json({ error: "invalid_telemetry_values" }, 400);
  }
  const unit = body.hashrate_unit ?? null;
  const asset = body.provider_reported_asset ?? null;
  const payoutStatus = body.provider_payout_status ?? null;
  if ((unit !== null && (typeof unit !== "string" || unit.length > 24)) ||
      (asset !== null && (typeof asset !== "string" || !/^[A-Z0-9._-]{2,16}$/.test(asset))) ||
      (payoutStatus !== null && (typeof payoutStatus !== "string" || payoutStatus.length > 80))) {
    return json({ error: "invalid_telemetry_labels" }, 400);
  }

  const sourceObservedAt = body.source_observed_at ?? null;
  if (sourceObservedAt !== null) {
    if (typeof sourceObservedAt !== "string" || !Number.isFinite(Date.parse(sourceObservedAt)) ||
        Date.parse(sourceObservedAt) > Date.now() + MAX_CLOCK_SKEW_MS ||
        Date.parse(sourceObservedAt) < Date.now() - 7 * 24 * 60 * 60 * 1000) {
      return json({ error: "invalid_observation_time" }, 400);
    }
  }

  const headers = {
    apikey: serviceKey,
    authorization: "Bearer " + serviceKey,
    "content-type": "application/json",
  };
  const rest = supabaseUrl.replace(/\/$/, "") + "/rest/v1";
  const watcherQuery = new URLSearchParams({
    select: "id,user_id,provider,read_only_url",
    id: "eq." + watcherId,
    limit: "1",
  });
  const watcherResponse = await fetch(rest + "/crypto_member_pool_watchers?" + watcherQuery, { headers });
  if (!watcherResponse.ok) return json({ error: "watcher_lookup_failed" }, 502);
  const watchers = await watcherResponse.json();
  const watcher = Array.isArray(watchers) ? watchers[0] : null;
  if (!watcher || watcher.provider !== "f2pool" || watcher.read_only_url !== suppliedUrl.toString()) {
    return json({ error: "watcher_source_mismatch" }, 403);
  }

  // Best-effort replay protection. A unique database constraint should be added
  // before relying on concurrent collectors for exactly-once ingestion.
  const eventKey = "ingest:" + eventId;
  const duplicateQuery = new URLSearchParams({
    select: "id",
    watcher_id: "eq." + watcherId,
    provider_account_ref: "eq." + eventKey,
    limit: "1",
  });
  const duplicateResponse = await fetch(rest + "/crypto_member_pool_snapshots?" + duplicateQuery, { headers });
  if (!duplicateResponse.ok) return json({ error: "replay_check_failed" }, 502);
  const duplicates = await duplicateResponse.json();
  if (Array.isArray(duplicates) && duplicates.length > 0) {
    return json({ accepted: true, duplicate: true, data_status: "observed" }, 200);
  }

  const note = "Collector-authenticated observation only; F2Pool source data has not been independently verified.";
  const insertResponse = await fetch(rest + "/crypto_member_pool_snapshots", {
    method: "POST",
    headers: { ...headers, Prefer: "return=representation" },
    body: JSON.stringify({
      watcher_id: watcherId,
      user_id: watcher.user_id,
      provider: "f2pool",
      provider_account_ref: eventKey,
      hashrate,
      hashrate_unit: unit,
      active_workers: workers,
      provider_reported_unpaid_amount: unpaid,
      provider_reported_asset: asset,
      provider_payout_status: payoutStatus,
      data_status: "observed",
      source_observed_at: sourceObservedAt,
      fetched_at: new Date().toISOString(),
      verification_note: note,
    }),
  });
  if (!insertResponse.ok) return json({ error: "snapshot_insert_failed" }, 502);
  return json({ accepted: true, data_status: "observed" }, 201);
});
