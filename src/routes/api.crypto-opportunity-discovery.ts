import { createFileRoute } from "@tanstack/react-router";

const SOURCES = [
  {
    name: "ViaBTC",
    url: "https://www.viabtc.com/",
    category: "pow_mining",
  },
  {
    name: "F2Pool",
    url: "https://www.f2pool.com/",
    category: "pow_mining",
  },
  {
    name: "AntPool",
    url: "https://www.antpool.com/",
    category: "pow_mining",
  },
  {
    name: "Coinbase Developer Platform Faucets",
    url: "https://www.coinbase.com/developer-platform/products/faucet",
    category: "faucet",
  },
  {
    name: "Chainlink Official Testnet Faucets",
    url: "https://faucets.chain.link",
    category: "faucet",
  },
  {
    name: "Solana Foundation Devnet Faucet",
    url: "https://faucet.solana.com",
    category: "faucet",
  },
  {
    name: "Alchemy Testnet Faucets",
    url: "https://www.alchemy.com/faucets",
    category: "faucet",
  },
] as const;

function json(body: unknown, status = 200) {
  return Response.json(body, {
    status,
    headers: { "Cache-Control": "no-store" },
  });
}

async function run(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || request.headers.get("authorization") !== `Bearer ${secret}`) {
    return json({ error: "Unauthorized" }, 401);
  }

  const { getAdmin } = await import("@/lib/public.server");
  const admin = await getAdmin();
  const results: {
    source: string;
    category: string;
    status: string;
    httpStatus?: number;
  }[] = [];

  for (const source of SOURCES) {
    let opportunityId: string | null = null;

    try {
      const { data: opportunity, error: lookupError } = await admin
        .from("crypto_opportunities")
        .select("id")
        .eq("official_url", source.url)
        .limit(1)
        .maybeSingle();

      if (lookupError) throw new Error(lookupError.message);
      opportunityId = opportunity?.id ?? null;

      const response = await fetch(source.url, {
        method: "GET",
        redirect: "follow",
        headers: {
          "User-Agent": "RwandaAI-OpportunityMonitor/1.0",
          Range: "bytes=0-0",
        },
        signal: AbortSignal.timeout(12_000),
      });

      const finalUrl = response.url.startsWith("https://")
        ? response.url
        : null;
      const status = !response.ok
        ? "unreachable"
        : finalUrl !== source.url
          ? "redirected"
          : "reachable";

      const { error: insertError } = await admin
        .from("crypto_opportunity_source_checks")
        .insert({
          opportunity_id: opportunityId,
          source_name: source.name,
          source_url: source.url,
          check_status: status,
          http_status: response.status,
          final_url: finalUrl,
          detail:
            status === "reachable"
              ? "HTTP endpoint responded; reward availability and eligibility remain unverified."
              : status === "redirected"
                ? "HTTPS redirect observed; admin review is required."
                : "Source did not return a successful HTTP response.",
        });

      if (insertError) throw new Error(insertError.message);
      results.push({
        source: source.name,
        category: source.category,
        status,
        httpStatus: response.status,
      });
    } catch (error) {
      const detail =
        error instanceof Error
          ? error.message.slice(0, 240)
          : "Unknown source check error";

      try {
        const { error: insertError } = await admin
          .from("crypto_opportunity_source_checks")
          .insert({
            opportunity_id: opportunityId,
            source_name: source.name,
            source_url: source.url,
            check_status: "error",
            detail,
          });

        if (insertError) {
          console.error(
            "[Opportunity monitor] Could not persist check",
            source.name,
            insertError.message,
          );
        }
      } catch (persistError) {
        console.error(
          "[Opportunity monitor] Persist failed",
          source.name,
          persistError,
        );
      }

      console.error(
        "[Opportunity monitor] Source check failed",
        source.name,
        detail,
      );
      results.push({
        source: source.name,
        category: source.category,
        status: "error",
      });
    }
  }

  return json({
    ok: true,
    checkedAt: new Date().toISOString(),
    scanned: SOURCES.length,
    results,
    note:
      "Daily HTTP reachability only. No listing is auto-verified, no reward is claimed, and no funds or tokens are transferred. Admin review and independent on-chain/provider payout evidence remain required.",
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
