import { createFileRoute } from "@tanstack/react-router";
import { generateWithFreeProviders } from "@/lib/ai-provider";

type CoinMarket = {
  id: string;
  name: string;
  symbol: string;
  image?: string;
  current_price?: number | null;
  market_cap?: number | null;
  market_cap_rank?: number | null;
  total_volume?: number | null;
  price_change_percentage_24h?: number | null;
};

const MARKET_LIMIT = 20;
// OpenRouter's free variants are capped at 50 requests/day, and failed
// attempts count toward that limit. This provider currently tries the free
// router plus five explicit free-model fallbacks (six requests per key).
// Two distinct supported env keys could therefore consume up to twelve
// requests per summary. Limit this scheduled batch to two summaries (at most
// 24 attempts in the worst case), preserving the remaining daily quota for
// member-facing AI features. All attempts remain zero-cost model variants.
const AI_SUMMARIES_PER_RUN = 2;
const SUMMARY_REFRESH_DAYS = 7;
const MODEL = "openrouter/free (zero-cost only)";

function json(body: unknown, status = 200) {
  return Response.json(body, {
    status,
    headers: { "Cache-Control": "no-store" },
  });
}

async function generateSummary(coin: Record<string, unknown>) {
  const systemPrompt =
    "Write a concise educational crypto asset profile in 2-3 sentences. Use only the supplied data and generally known facts you can state confidently. Do not invent mining, staking, airdrop, reward, exchange, contract, or eligibility claims. Do not give investment advice or predict returns. Explicitly distinguish market listing from proof of mining/reward availability.";
  const userPrompt = JSON.stringify(coin);
  const openRouterKeys = [process.env.OPENROUTER_API_KEY, process.env.OPENROUTERAPIKEY];
  const generated = await generateWithFreeProviders(
    { systemPrompt, userPrompt },
    { openRouterApiKeys: openRouterKeys, minContentLength: 30, maxContentLength: 1200 },
  );
  const providerFailures = generated.ok ? [] : [generated.error];

  if (!generated.ok) {
    const diagnostic = providerFailures.length
      ? providerFailures.join(", ")
      : "No AI provider key is configured";
    console.error("[Crypto AI] Provider attempts failed", {
      openRouterConfigured: openRouterKeys.some((key) => Boolean(key?.trim())),
      policy: "free_only",
      failures: providerFailures,
    });
    throw new Error(`Configured AI providers failed: ${diagnostic}`);
  }
  const content = generated.content.trim();
  if (content.length < 30 || content.length > 1200) {
    throw new Error("AI provider returned an empty or invalid summary.");
  }
  return content;
}

async function runScan(request: Request) {
  const cronSecret = process.env.CRON_SECRET;
  if (!cronSecret || request.headers.get("authorization") !== `Bearer ${cronSecret}`) {
    return json({ error: "Unauthorized" }, 401);
  }

  // Load server-only helpers only inside the server route handler.
  const { getAdmin } = await import("@/lib/public.server");
  const admin = await getAdmin();
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { data: lockRows, error: lockError } = await (admin as any).rpc(
    "start_crypto_ai_generation_run",
    { p_task_name: "daily_coin_market_and_ai_enrichment", p_model: MODEL },
  );
  const run = Array.isArray(lockRows) ? lockRows[0] : null;
  if (lockError || !run?.run_id) {
    console.error("Could not acquire the daily AI scan lock", lockError?.message);
    return json({ error: "Could not start the AI scan." }, 500);
  }
  if (!run.should_run) {
    return json({ ok: true, status: "already_completed", skipped: true });
  }
  const runId = run.run_id;

  try {
    const marketUrl = new URL("https://api.coingecko.com/api/v3/coins/markets");
    marketUrl.search = new URLSearchParams({
      vs_currency: "usd",
      order: "market_cap_desc",
      per_page: String(MARKET_LIMIT),
      page: "1",
      sparkline: "false",
      price_change_percentage: "24h",
    }).toString();
    const marketHeaders: Record<string, string> = { Accept: "application/json" };
    const coinGeckoKey = process.env.COINGECKO_DEMO_API_KEY;
    // CoinGecko's public endpoint can be used at its public rate limit when a
    // Demo API key is not configured. If one is present, use it to raise limits.
    if (coinGeckoKey) marketHeaders["x-cg-demo-api-key"] = coinGeckoKey;

    const marketResponse = await fetch(marketUrl, {
      headers: marketHeaders,
      signal: AbortSignal.timeout(20_000),
    });
    if (!marketResponse.ok) {
      throw new Error(`CoinGecko market API returned HTTP ${marketResponse.status}`);
    }
    const coins = (await marketResponse.json()) as CoinMarket[];
    if (!Array.isArray(coins) || coins.length === 0) {
      throw new Error("CoinGecko returned no market assets.");
    }

    const now = new Date().toISOString();
    const rows = coins
      .filter((coin) => coin.id && coin.name && coin.symbol)
      .map((coin) => ({
        coingecko_id: coin.id,
        name: coin.name,
        symbol: coin.symbol.toUpperCase(),
        image_url: coin.image ?? null,
        current_price_usd: coin.current_price ?? null,
        market_cap_usd: coin.market_cap ?? null,
        market_cap_rank: coin.market_cap_rank ?? null,
        price_change_percentage_24h: coin.price_change_percentage_24h ?? null,
        total_volume_usd: coin.total_volume ?? null,
        market_source_url: `https://www.coingecko.com/en/coins/${encodeURIComponent(coin.id)}`,
        last_market_synced_at: now,
        updated_at: now,
        is_listed: true,
      }));

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const { error: upsertError } = await (admin as any)
      .from("crypto_market_assets")
      .upsert(rows, { onConflict: "coingecko_id" });
    if (upsertError) throw new Error(`Market asset sync failed: ${upsertError.message}`);

    let summariesGenerated = 0;
    let summariesFailed = 0;
    let aiError: string | null = null;
    const openRouterKeys = [process.env.OPENROUTER_API_KEY, process.env.OPENROUTERAPIKEY];
    if (openRouterKeys.some((key) => Boolean(key?.trim()))) {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const { data: storedCoins, error: selectError } = await (admin as any)
        .from("crypto_market_assets")
        .select(
          "id,coingecko_id,name,symbol,current_price_usd,market_cap_usd,market_cap_rank,price_change_percentage_24h,last_ai_generated_at",
        )
        .eq("is_listed", true)
        .order("market_cap_rank", { ascending: true })
        .limit(MARKET_LIMIT);
      if (selectError) {
        throw new Error(`Could not load market assets for AI: ${selectError.message}`);
      }

      const cutoff = Date.now() - SUMMARY_REFRESH_DAYS * 24 * 60 * 60 * 1000;
      const due = (storedCoins ?? [])
        .filter(
          (coin: Record<string, unknown>) =>
            !coin.last_ai_generated_at ||
            new Date(String(coin.last_ai_generated_at)).getTime() < cutoff,
        )
        .slice(0, AI_SUMMARIES_PER_RUN);

      for (const coin of due) {
        try {
          const summary = await generateSummary(coin);
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          const { error: updateError } = await (admin as any)
            .from("crypto_market_assets")
            .update({
              ai_summary: summary,
              ai_model: MODEL,
              last_ai_generated_at: new Date().toISOString(),
              updated_at: new Date().toISOString(),
            })
            .eq("id", coin.id);
          if (updateError) throw new Error(updateError.message);
          summariesGenerated += 1;
        } catch (error) {
          summariesFailed += 1;
          aiError = error instanceof Error ? error.message : "AI summary generation failed.";
          console.error("Crypto AI summary generation failed", aiError);
          // One provider/model failure must not prevent later assets from being attempted.
          continue;
        }
      }
    } else {
      aiError = "No OpenRouter API key is configured for free-only AI generation.";
    }

    const status = aiError ? "partial" : "completed";
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    await (admin as any)
      .from("crypto_ai_generation_runs")
      .update({
        status,
        assets_synced: rows.length,
        summaries_generated: summariesGenerated,
        error_message: aiError,
        finished_at: new Date().toISOString(),
      })
      .eq("id", runId);

    return json(
      {
        ok: !aiError,
        status,
        assets_synced: rows.length,
        summaries_generated: summariesGenerated,
        summaries_failed: summariesFailed,
        ai_note: aiError,
        model: MODEL,
      },
      aiError ? 207 : 200,
    );
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown crypto AI scan error.";
    console.error("Crypto AI market scan failed", message);
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    await (admin as any)
      .from("crypto_ai_generation_runs")
      .update({
        status: "failed",
        error_message: message.slice(0, 500),
        finished_at: new Date().toISOString(),
      })
      .eq("id", runId);
    return json({ error: message }, 502);
  }
}

export const Route = createFileRoute("/api/crypto-ai-scan")({
  server: {
    handlers: {
      GET: async ({ request }) => runScan(request),
      POST: async ({ request }) => runScan(request),
    },
  },
});
