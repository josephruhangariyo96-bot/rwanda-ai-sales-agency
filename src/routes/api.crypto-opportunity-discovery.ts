import { createFileRoute } from "@tanstack/react-router";
import { countIncompleteSourceChecks } from "@/lib/crypto-opportunity-monitor";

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

const SOURCE_TIMEOUT_MS = 8_000;

function getCheckDetail(status: "unreachable" | "redirected" | "reachable") {
  if (status === "reachable") {
    return "HTTP endpoint responded; reward availability and eligibility remain unverified.";
  }
  if (status === "redirected") {
    return "HTTPS redirect observed; admin review is required.";
  }
  return "Source did not return a successful HTTP response.";
}

function json(body: unknown, status = 200) {
  return Response.json(body, {
    status,
    headers: { "Cache-Control": "no-store" },
  });
}

// prettier-ignore
async function run(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || request.headers.get("authorization") !== `Bearer ${secret}`) {
    return json({ error: "Unauthorized" }, 401);
  }

  const { getAdmin } = await import("@/lib/public.server");
  const admin = await getAdmin();

  // Resolve all known opportunity IDs in one query instead of serial lookups.
  // This keeps the scheduled scan inside the short execution window available
  // on the project's free hosting tier.
  const { data: opportunities, error: lookupError } = await admin
    .from("crypto_opportunities")
    .select("id,official_url")
    .in("official_url", SOURCES.map((source) => source.url));

  if (lookupError) {
    console.error(
      "[Opportunity monitor] Could not load opportunity IDs",
      lookupError.message,
    );
    return json({ error: "Could not load opportunity records." }, 500);
  }

  const opportunityIds = new Map(
    (opportunities ?? []).map((opportunity) => [opportunity.official_url, opportunity.id]),
  );

  // Check sources concurrently: seven serial network checks could exceed the
  // serverless request duration even when every individual source is healthy.
  const results = await Promise.all(
    SOURCES.map(async (source) => {
      const opportunityId = opportunityIds.get(source.url) ?? null;

      try {
        const response = await fetch(source.url, {
          method: "GET",
          redirect: "follow",
          headers: {
            "User-Agent": "RwandaAI-OpportunityMonitor/1.0",
            Range: "bytes=0-0",
          },
          signal: AbortSignal.timeout(SOURCE_TIMEOUT_MS),
        });

        const httpStatus = response.status;
        const finalUrl = response.url.startsWith("https://")
          ? response.url
          : null;
        let status: "unreachable" | "redirected" | "reachable";
        if (!response.ok) {
          status = "unreachable";
        } else if (finalUrl !== source.url) {
          status = "redirected";
        } else {
          status = "reachable";
        }

        // We only need response headers to establish reachability.
        try {
          await response.body?.cancel();
        } catch {
          // A body cancellation failure does not change the HTTP check result.
        }

        const { error: insertError } = await admin
          .from("crypto_opportunity_source_checks")
          .insert({
            opportunity_id: opportunityId,
            source_name: source.name,
            source_url: source.url,
            check_status: status,
            http_status: httpStatus,
            final_url: finalUrl,
            detail: getCheckDetail(status),
          });

        if (insertError) throw new Error(insertError.message);
        return {
          source: source.name,
          category: source.category,
          status,
          httpStatus,
          persisted: true,
        };
      } catch (error) {
        const detail =
          error instanceof Error
            ? error.message.slice(0, 240)
            : "Unknown source check error";

        let persisted = false;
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
          } else {
            persisted = true;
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
        return {
          source: source.name,
          category: source.category,
          status: "error",
          persisted,
        };
      }
    }),
  );

  // A redirect is not a verified source check: it may point to a regional,
  // login, or changed destination that needs admin review. Keep the run partial
  // until the source is reachable at its configured official URL.
  const failed = countIncompleteSourceChecks(results);
  const persisted = results.filter((result) => result.persisted).length;

  return json(
    {
      ok: failed === 0,
      status: failed === 0 ? "completed" : "partial",
      checkedAt: new Date().toISOString(),
      scanned: SOURCES.length,
      persisted,
      failed,
      results,
      note: [
        "HTTP reachability only; rewards, Rwanda eligibility, claims,",
        "token value and transfers require separate verification.",
      ].join(" "),
    },
    failed === 0 ? 200 : 207,
  );
}

export const Route = createFileRoute("/api/crypto-opportunity-discovery")({
  server: {
    handlers: {
      GET: async ({ request }) => run(request),
      POST: async ({ request }) => run(request),
    },
  },
});
