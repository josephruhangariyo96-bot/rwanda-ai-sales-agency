// Settles a claimed job. This endpoint does not fetch F2Pool or create telemetry snapshots.
const respond = (body: Record<string, unknown>, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json", "cache-control": "no-store" },
  });

function constantTimeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let mismatch = 0;
  for (let i = 0; i < a.length; i++) mismatch |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return mismatch === 0;
}

Deno.serve(async (request: Request) => {
  if (request.method !== "POST") return respond({ error: "method_not_allowed" }, 405);
  const secret = Deno.env.get("POOL_COLLECTOR_DISPATCH_SECRET");
  const url = Deno.env.get("SUPABASE_URL");
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!secret || secret.length < 32 || !url || !serviceKey) {
    return respond({ error: "worker_not_configured" }, 503);
  }
  if (!constantTimeEqual(request.headers.get("x-chh-dispatch-secret") ?? "", secret)) {
    return respond({ error: "unauthorized" }, 401);
  }

  let input: unknown;
  try {
    const raw = await request.text();
    if (raw.length > 2048) return respond({ error: "payload_too_large" }, 413);
    input = JSON.parse(raw);
  } catch {
    return respond({ error: "invalid_json" }, 400);
  }
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    return respond({ error: "invalid_payload" }, 400);
  }
  const body = input as Record<string, unknown>;
  const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
  const errors = [
    "provider_timeout", "provider_unavailable", "provider_rate_limited",
    "provider_response_invalid", "provider_access_denied", "internal_error",
  ];
  if (typeof body.job_id !== "string" || !uuid.test(body.job_id)) {
    return respond({ error: "invalid_job_id" }, 400);
  }
  if (!Number.isInteger(body.attempt_count) || (body.attempt_count as number) < 1 || (body.attempt_count as number) > 10) {
    return respond({ error: "invalid_attempt_count" }, 400);
  }
  if (!["completed", "retryable_failure", "permanent_failure"].includes(String(body.outcome))) {
    return respond({ error: "invalid_outcome" }, 400);
  }
  if (body.outcome !== "completed" && !errors.includes(String(body.error_code))) {
    return respond({ error: "invalid_error_code" }, 400);
  }

  const rpc = await fetch(url.replace(/\/$/, "") + "/rest/v1/rpc/settle_crypto_pool_telemetry_job", {
    method: "POST",
    headers: {
      apikey: serviceKey,
      authorization: "Bearer " + serviceKey,
      "content-type": "application/json",
    },
    body: JSON.stringify({
      p_job_id: body.job_id,
      p_attempt_count: body.attempt_count,
      p_outcome: body.outcome,
      p_error_code: body.outcome === "completed" ? null : body.error_code,
    }),
  });
  if (!rpc.ok) return respond({ error: "settle_failed" }, 409);
  const result = await rpc.json();
  return respond({ result, provider_fetch_enabled: false, collector_running: false });
});
