import { createServerFn } from "@tanstack/react-start";
import { getAdmin } from "@/lib/public.server";

export const listCryptoMarketAssets = createServerFn({ method: "GET" }).handler(async () => {
  const admin = await getAdmin();
  // This endpoint intentionally exposes only public market metadata and educational AI summaries.
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { data, error } = await (admin as any)
    .from("crypto_market_assets")
    .select("id,coingecko_id,name,symbol,image_url,current_price_usd,market_cap_usd,market_cap_rank,price_change_percentage_24h,market_source_url,ai_summary,last_ai_generated_at,last_market_synced_at")
    .eq("is_listed", true)
    .order("market_cap_rank", { ascending: true })
    .limit(100);
  if (error) throw new Error("Crypto market data is temporarily unavailable.");
  return data ?? [];
});
