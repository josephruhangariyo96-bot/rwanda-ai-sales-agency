import { createFileRoute } from "@tanstack/react-router";

const SOURCES = [
  { provider: "ViaBTC", url: "https://www.viabtc.com/" },
  { provider: "AntPool", url: "https://www.antpool.com/" },
];

function json(body: unknown, status = 200) {
  return Response.json(body, { status, headers: { "Cache-Control": "no-store" } });
}

async function run(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || request.headers.get("authorization") !== `Bearer ${secret}`) {
    return json({ error: "Unauthorized" }, 401);
  }

  const { getAdmin } = await import("@/lib/public.server");
  const admin = await getAdmin();
  const results: { provider: string; status: string }[] = [];

  for (const source of SOURCES) {
    try {
      const response = await fetch(source.url, {
        redirect: "follow",
        signal: AbortSignal.timeout(12_000),
      });
      if (!response.ok || !response.url.startsWith("https://")) {
        results.push({ provider: source.provider, status: "source_unavailable" });
        continue;
      }

      const { data, error } = await admin
        .from("crypto_opportunities")
        .select("id")
        .eq("official_url", source.url)
        .limit(1)
        .maybeSingle();
      if (error) throw new Error(error.message);
      if (data) {
        results.push({ provider: source.provider, status: "already_catalogued" });
        continue;
      }

      const { error: insertError } = await admin.from("crypto_opportunities").insert({
        title: `${source.provider} — Bitcoin mining pool (review required)`,
        category: "pow_mining",
        network: "Bitcoin",
        official_url: source.url,
        eligibility: "ASIC hardware and provider account required; check Rwanda access.",
        geography: "Rwanda eligibility is not confirmed; admin review is required.",
        fees_note: "Check provider fees, payout threshold, hardware and electricity costs.",
        payout_conditions: "Pool payouts depend on accepted hashrate and provider rules.",
        risk_level: "unverified",
        verification_status: "pending",
        access_model: "hardware",
        asset_kind: "unknown",
        reward_details: "Official source candidate only; no contract or earnings are verified.",
        supported_devices: "Compatible ASIC mining hardware; check provider requirements.",
      });
      if (insertError) throw new Error(insertError.message);
      results.push({ provider: source.provider, status: "added_pending_review" });
    } catch (error) {
      console.error("[Mining opportunity discovery]", source.provider, error);
      results.push({ provider: source.provider, status: "scan_failed" });
    }
  }

  return json({
    ok: true,
    scope: "curated_official_pool_sources_only",
    note: "Reachability is not verification. Admin approval is required before publication.",
    scanned: SOURCES.length,
    results,
  });
}

export const Route = createFileRoute("/api/crypto-opportunity-discovery")({
  server: {
    handlers: {
      GET: async ({ request }) => run(request),
      POST: async ({ request }) => run(request),
    },
  },
});
