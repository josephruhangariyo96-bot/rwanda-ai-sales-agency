const corsHeaders = {
  "access-control-allow-origin": "*",
  "access-control-allow-headers": "authorization, x-client-info, apikey, content-type, x-chh-dispatch-secret",
  "access-control-allow-methods": "POST, OPTIONS",
};

function json(status: number, body: Record<string, unknown>) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "content-type": "application/json; charset=utf-8", "cache-control": "no-store" },
  });
}

function constantTimeEqual(a: string, b: string): boolean {
  const encoder = new TextEncoder();
  const left = encoder.encode(a);
  const right = encoder.encode(b);
  let diff = left.length ^ right.length;
  const length = Math.max(left.length, right.length);
  for (let i = 0; i < length; i++) diff |= (left[i] ?? 0) ^ (right[i] ?? 0);
  return diff === 0;
}

Deno.serve(async (request) => {
  if (request.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (request.method !== "POST") return json(405, { error: "method_not_allowed" });

  const secret = Deno.env.get("POOL_COLLECTOR_DISPATCH_SECRET") ?? "";
  const supplied = request.headers.get("x-chh-dispatch-secret") ?? "";
  if (secret.length < 32 || !constantTimeEqual(secret, supplied)) {
    return json(401, { error: "unauthorized" });
  }

  const supabaseUrl = Deno.env.get("SUPABASE_URL") ?? "";
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
  if (!supabaseUrl || !serviceKey) return json(503, { error: "server_not_configured" });

  const contentLength = Number(request.headers.get("content-length") ?? "0");
  if (contentLength > 2048) return json(413, { error: "payload_too_large" });
  let body: unknown;
  try {
    if (!request.body) return json(400, { error: "invalid_json" });
    const reader = request.body.getReader();
    const chunks: Uint8Array[] = [];
    let total = 0;
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      total += value.byteLength;
      if (total > 2048) {
        await reader.cancel();
        return json(413, { error: "payload_too_large" });
      }
      chunks.push(value);
    }
    const bytes = new Uint8Array(total);
    let offset = 0;
    for (const chunk of chunks) {
      bytes.set(chunk, offset);
      offset += chunk.byteLength;
    }
    body = JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(bytes));
  } catch {
    return json(400, { error: "invalid_json" });
  }
  if (!body || typeof body !== "object" || Array.isArray(body)) return json(400, { error: "invalid_payload" });
  const input = body as Record<string, unknown>;
  const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
  if (typeof input.job_id !== "string" || !uuid.test(input.job_id)
      || !Number.isInteger(input.attempt_count) || (input.attempt_count as number) < 1
      || (input.attempt_count as number) > 10) {
    return json(400, { error: "invalid_job_lease" });
  }

  try {
    const response = await fetch(`${supabaseUrl}/rest/v1/rpc/get_leased_pool_watcher_source`, {
      method: "POST",
      headers: {
        apikey: serviceKey,
        authorization: `Bearer ${serviceKey}`,
        "content-type": "application/json",
      },
      body: JSON.stringify({
        p_job_id: input.job_id,
        p_attempt_count: input.attempt_count,
      }),
      signal: AbortSignal.timeout(5000),
    });
    if (!response.ok) return json(502, { error: "lease_source_lookup_failed" });
    const rows: unknown = await response.json();
    if (!Array.isArray(rows) || rows.length === 0) return json(409, { error: "lease_not_active_or_consent_revoked" });
    const row = rows[0] as Record<string, unknown>;
    if (typeof row.read_only_url !== "string" || row.provider !== "f2pool"
        || typeof row.watcher_id !== "string" || typeof row.user_id !== "string") {
      return json(502, { error: "lease_source_invalid" });
    }
    // The URL is a bearer credential. Return it only to the authenticated server-side collector.
    return json(200, {
      watcher_id: row.watcher_id,
      user_id: row.user_id,
      provider: "f2pool",
      read_only_url: row.read_only_url,
      lease_until: row.lease_until,
    });
  } catch {
    return json(502, { error: "lease_source_lookup_failed" });
  }
});
