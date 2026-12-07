// Enqueues eligible F2Pool watcher IDs for a future collector worker.
// This dispatcher does not fetch provider pages and never returns/stores bearer URLs.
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
  const dispatchSecret = Deno.env.get("POOL_COLLECTOR_DISPATCH_SECRET");
  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!dispatchSecret || dispatchSecret.length < 32 || !supabaseUrl || !serviceKey) {
    return respond({ error: "dispatcher_not_configured" }, 503);
  }
  const suppliedSecret = request.headers.get("x-chh-dispatch-secret") ?? "";
  if (!constantTimeEqual(suppliedSecret, dispatchSecret)) return respond({ error: "unauthorized" }, 401);

  const rest = supabaseUrl.replace(/\/$/, "") + "/rest/v1";
  const headers = {
    apikey: serviceKey,
    authorization: "Bearer " + serviceKey,
    "content-type": "application/json",
  };
  const controlResponse = await fetch(
    rest + "/crypto_pool_collector_control?select=enabled&singleton=eq.true&limit=1",
    { headers },
  );
  if (!controlResponse.ok) return respond({ error: "control_lookup_failed" }, 502);
  const controlRows = await controlResponse.json();
  if (!Array.isArray(controlRows) || controlRows.length !== 1 || controlRows[0].enabled !== true) {
    return respond({ queued: 0, disabled: true, collector_running: false });
  }

  // Select only IDs. A watcher URL is a bearer credential and is not needed to enqueue work.
  const watcherQuery = new URLSearchParams({
    select: "id,user_id",
    provider: "eq.f2pool",
    auto_sync_enabled: "eq.true",
    watcher_permission_level: "eq.1",
    order: "created_at.asc",
    limit: "25",
  });
  const watcherResponse = await fetch(
    rest + "/crypto_member_pool_watchers?" + watcherQuery,
    { headers },
  );
  if (!watcherResponse.ok) return respond({ error: "eligible_watcher_lookup_failed" }, 502);
  const watchers = await watcherResponse.json();
  if (!Array.isArray(watchers)) return respond({ error: "invalid_watcher_response" }, 502);

  const now = new Date();
  const slotMs = 30 * 60 * 1000;
  const slot = new Date(Math.floor(now.getTime() / slotMs) * slotMs).toISOString();
  const jobs = watchers
    .filter((watcher) => watcher && typeof watcher.id === "string" && typeof watcher.user_id === "string")
    .map((watcher) => ({
      watcher_id: watcher.id,
      user_id: watcher.user_id,
      scheduled_slot: slot,
      status: "pending",
      next_attempt_at: now.toISOString(),
    }));
  if (jobs.length === 0) return respond({ queued: 0, disabled: false, collector_running: false });

  const queueQuery = new URLSearchParams({ on_conflict: "watcher_id,scheduled_slot" });
  const queueResponse = await fetch(rest + "/crypto_pool_telemetry_jobs?" + queueQuery, {
    method: "POST",
    headers: { ...headers, Prefer: "resolution=ignore-duplicates,return=representation" },
    body: JSON.stringify(jobs),
  });
  if (!queueResponse.ok) return respond({ error: "queue_insert_failed" }, 502);
  const inserted = await queueResponse.json();
  return respond({
    queued: Array.isArray(inserted) ? inserted.length : 0,
    eligible_seen: jobs.length,
    batch_limit: 25,
    disabled: false,
    collector_running: false,
  });
});
