import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { ExternalLink, RefreshCw, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { pageHead } from "@/lib/seo";
import { listCryptoMarketAssets } from "@/lib/crypto-market.functions";

export const Route = createFileRoute("/crypto-market")({
  head: () =>
    pageHead(
      "Global Crypto Market & AI Insights",
      "Live market metadata for real crypto assets, with concise AI-generated " +
        "educational summaries. Market listings do not prove mining or reward eligibility.",
      { path: "/crypto-market" },
    ),
  component: CryptoMarketPage,
});

type Asset = Awaited<ReturnType<typeof listCryptoMarketAssets>>[number];
const marketBadgeClassName =
  "inline-flex items-center gap-2 rounded-full border px-3 py-1 text-xs font-semibold text-muted-foreground";
const money = (value: number | null | undefined) =>
  value == null
    ? "—"
    : new Intl.NumberFormat("en-US", {
        style: "currency",
        currency: "USD",
        maximumFractionDigits: value < 1 ? 6 : 2,
      }).format(value);
const compactMoney = (value: number | null | undefined) =>
  value == null
    ? "—"
    : new Intl.NumberFormat("en-US", {
        style: "currency",
        currency: "USD",
        notation: "compact",
        maximumFractionDigits: 2,
      }).format(value);

function CryptoMarketPage() {
  const loadAssets = useServerFn(listCryptoMarketAssets);
  const query = useQuery<Asset[]>({
    queryKey: ["crypto-market-assets"],
    queryFn: () => loadAssets(),
    staleTime: 60_000,
    retry: 1,
  });
  const assets = query.data ?? [];
  const lastSync = assets[0]?.last_market_synced_at;

  return (
    <main className="mx-auto max-w-7xl space-y-8 px-4 py-10">
      <header className="max-w-3xl space-y-3">
        <div className={marketBadgeClassName}>
          <Sparkles className="size-4" /> AI-assisted market intelligence
        </div>
        <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">
          Global Crypto Market
        </h1>
        <p className="text-muted-foreground">
          Real crypto assets matched by their CoinGecko IDs, with market data
          refreshed automatically and short AI-generated educational profiles.
        </p>
        <div className="flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
          <span>Source: CoinGecko</span>
          <span>•</span>
          <span>
            {lastSync
              ? `Last market sync: ${new Date(lastSync).toLocaleString()}`
              : "Waiting for the first scheduled sync"}
          </span>
          <Button
            size="sm"
            variant="outline"
            onClick={() => void query.refetch()}
            disabled={query.isFetching}
          >
            <RefreshCw
              className={`mr-2 size-4 ${query.isFetching ? "animate-spin" : ""}`}
            />
            Refresh
          </Button>
        </div>
      </header>

      <section className="rounded-xl border border-amber-500/30 bg-amber-500/5 p-4 text-sm">
        **Important:** A market listing or AI summary does not mean a coin can be mined, staked,
        claimed for free, or earned on a phone. Mining and reward opportunities will only appear
        in the separate directory after official-source verification. Prices and market data can
        change rapidly; this page is educational, not investment advice.
      </section>

      {query.isPending ? (
        <div className="rounded-xl border p-8 text-center text-muted-foreground">
          Loading verified market-source data…
        </div>
      ) : query.isError ? (
        <div className="rounded-xl border p-8 text-center">
          <p className="font-semibold">Market data could not be loaded.</p>
          <p className="mt-2 text-sm text-muted-foreground">Please try again shortly.</p>
          <Button className="mt-4" onClick={() => void query.refetch()}>
            Try again
          </Button>
        </div>
      ) : assets.length === 0 ? (
        <div className="rounded-xl border p-8 text-center">
          <p className="font-semibold">The first automatic market sync is pending.</p>
          <p className="mt-2 text-sm text-muted-foreground">
            The daily scheduled job will populate this page after the updated production
            deployment is active.
          </p>
        </div>
      ) : (
        <section className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {assets.map((asset) => (
            <article
              key={asset.coingecko_id}
              className="space-y-4 rounded-xl border bg-card p-5"
            >
              <div className="flex items-center gap-3">
                {asset.image_url ? (
                  <img
                    src={asset.image_url}
                    alt=""
                    loading="lazy"
                    className="size-10 rounded-full"
                  />
                ) : (
                  <div className="size-10 rounded-full bg-muted" />
                )}
                <div className="min-w-0 flex-1">
                  <h2 className="truncate font-semibold">
                    {asset.market_cap_rank ? `#${asset.market_cap_rank} ` : ""}
                    {asset.name}
                  </h2>
                  <p className="text-xs uppercase text-muted-foreground">{asset.symbol}</p>
                </div>
                <a
                  href={asset.market_source_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={`Open ${asset.name} on CoinGecko`}
                  className="text-muted-foreground hover:text-foreground"
                >
                  <ExternalLink className="size-4" />
                </a>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <p className="text-xs text-muted-foreground">Price</p>
                  <p className="font-semibold tabular-nums">
                    {money(asset.current_price_usd)}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">Market cap</p>
                  <p className="font-semibold tabular-nums">
                    {compactMoney(asset.market_cap_usd)}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">24h change</p>
                  <p
                    className={`font-semibold tabular-nums ${
                      Number(asset.price_change_percentage_24h) >= 0
                        ? "text-emerald-600"
                        : "text-rose-600"
                    }`}
                  >
                    {asset.price_change_percentage_24h == null
                      ? "—"
                      : `${Number(asset.price_change_percentage_24h).toFixed(2)}%`}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">Market rank</p>
                  <p className="font-semibold tabular-nums">
                    {asset.market_cap_rank ?? "—"}
                  </p>
                </div>
              </div>
              <div className="border-t pt-3">
                <div className="mb-2 flex items-center gap-2 text-xs font-semibold">
                  <Sparkles className="size-3.5" /> AI educational profile
                </div>
                <p className="text-sm leading-6 text-muted-foreground">
                  {asset.ai_summary ??
                    "AI profile is queued for automatic generation. This asset's market data is " +
                      "sourced separately from any mining or reward programme."}
                </p>
              </div>
            </article>
          ))}
        </section>
      )}
      <p className="text-xs text-muted-foreground">
        Market metadata source: CoinGecko. AI profiles are generated from the market fields stored
        by the scheduled scanner and may be incomplete. Always check official project documentation
        before using any crypto service.
      </p>
    </main>
  );
}
