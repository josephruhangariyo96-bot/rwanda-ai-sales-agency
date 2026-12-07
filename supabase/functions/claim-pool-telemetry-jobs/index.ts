// Claims a bounded batch of permission-1 F2Pool telemetry jobs.
// This worker stage leases IDs only; it deliberately does not fetch watcher pages yet.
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

  let body: unknown = {};
  try {
    const raw = await request.text();
    if (raw.length > 1024) return respond({ error: "payload_too_large" }, 413);
    body = raw ? JSON.parse(raw) : {};
  } catch {
    return respond({ error: "invalid_json" }, 400);
  }
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return respond({ error: "invalid_payload" }, 400);
  }
  const input = body as Record<string, unknown>;
  const limit = input.limit === undefined ? 10 : input.limit;
  const leaseSeconds = input.lease_seconds === undefined ? 120 : input.lease_seconds;
  if (!Number.isInteger(limit) || (limit as number) < 1 || (limit as number) > 25) {
    return respond({ error: "invalid_limit" }, 400);
  }
  if (!Number.isInteger(leaseSeconds) || (leaseSeconds as number) < 30 || (leaseSeconds as number) > 600) {
    return respond({ error: "invalid_lease" }, 400);
  }

  const rpc = await fetch(url.replace(/\/$/, "") + "/rest/v1/rpc/claim_crypto_pool_telemetry_jobs", {
    method: "POST",
    headers: {
      apikey: serviceKey,
      authorization: "Bearer " + serviceKey,
      "content-type": "application/json",
    },
    body: JSON.stringify({ p_limit: limit, p_lease_seconds: leaseSeconds }),
  });
  if (!rpc.ok) return respond({ error: "claim_failed" }, 502);
  const jobs = await rpc.json();
  if (!Array.isArray(jobs)) return respond({ error: "invalid_claim_response" }, 502);

  return respond({
    claimed: jobs.length,
    jobs: jobs.map((job) => ({
      job_id: job.job_id,
      watcher_id: job.watcher_id,
      user_id: job.user_id,
      attempt_count: job.attempt_count,
      lease_until: job.lease_until,
    })),
    provider_fetch_enabled: false,
    collector_running: false,
  });
});
