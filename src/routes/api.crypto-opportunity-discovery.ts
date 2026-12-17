import { createFileRoute } from "@tanstack/react-router";

const OFFICIAL_POOL_SOURCES = [
  {
    title: "ViaBTC — Bitcoin mining pool (review required)",
    provider: "ViaBTC",
    official_url: "https://www.viabtc.com/",
  },
  {
    title: "AntPool — Bitcoin mining pool (review required)",
    provider: "AntPool",
    official_url: "https://www.antpool.com/",
  },
];

function json(body: unknown, status = 200) {
  return Response.json(body, {
    status,
    headers: { "Cache-Control": "no-store" },
  });
}

async function runDiscovery(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || request.headers.get("authorization") !== `Bearer ${secret}`) {
    return json({ error: "Unauthorized" }, 401);
  }

  const { getAdmin } = await import("@/lib/public.server");
  const admin = getAdmin();
  const results: Array<{ provider: string; status: string }> = [];

  for (const candidate of OFFICIAL_POOL_SOURCES) {
    try {
      // Reachability does NOT verify a contract, payout, country eligibility,
      // profitability, or the existence of a free/purchased mining offer.
      const response = await fetch(candidate.official_url, {
        method: "GET",
        redirect: "follow",
        headers: { Accept: "text/html,application/xhtml+xml" },
        signal: AbortSignal.timeout(12_000),
      });
      if (!response.ok || !response.url.startsWith("https://")) {
        results.push({
          provider: candidate.provider,
          status: `source_unavailable_${response.status}`,
        });
        continue;
      }

      const { data: existing, error: lookupError } = await admin
        .from("crypto_opportunities")
        .select("id")
        .eq("official_url", candidate.official_url)
        .limit(1)
        .maybeSingle();
      if (lookupError) throw new Error(lookupError.message);
      if (existing) {
        results.push({
          provider: candidate.provider,
          status: "already_catalogued",
        });
        continue;
      }

      const { error: insertError } = await admin
        .from("crypto_opportunities")
        .insert({
          title: candidate.title,
          category: "pow_mining",
          network: "Bitcoin",
          official_url: candidate.official_url,
          eligibility:
            "Requires compatible mining hardware, a provider account and confirmation of current provider terms. Rwanda eligibility is not independently confirmed.",
          geography:
            "Country access must be confirmed against the provider's current terms before publication. A reachable website does not prove Rwanda eligibility.",
          fees_note:
            "Fees, minimum payout, hardware costs and electricity costs must be checked on the provider's current official terms.",
          payout_conditions:
            "Mining pool participation is not a hosted mining contract. Payout depends on actual accepted hashrate, pool rules and the account threshold.",
          risk_level: "unverified",
          verification_status: "pending",
          access_model: "hardware",
          asset_kind: "unknown",
          reward_details:
            "Candidate source discovered by the scheduled official-source scan. Admin review is required; no earnings or contract availability are asserted.",
          supported_devices:
            "Compatible ASIC mining hardware; verify current provider requirements.",
        });
      if (insertError) throw new Error(insertError.message);
      results.push({
        provider: candidate.provider,
        status: "added_pending_review",
      });
    } catch (error) {
      console.error("[Mining opportunity discovery]", candidate.provider, error);
      results.push({
        provider: candidate.provider,
        status: "scan_failed",
      });
    }
  }

  return json({
    ok: true,
    scope: "curated_official_pool_sources_only",
    note:
      "Reachability is not verification. New candidates remain pending until an administrator checks eligibility, terms, fees, hardware and payout evidence.",
    scanned: OFFICIAL_POOL_SOURCES.length,
    results,
  });
}

export const Route = createFileRoute("/api/crypto-opportunity-discovery")({
  server: {
    handlers: {
      GET: async ({ request }) => runDiscovery(request),
      POST: async ({ request }) => runDiscovery(request),
    },
  },
});
