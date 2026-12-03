import { queryOptions } from "@tanstack/react-query";
import { getPublicConfig } from "./public.functions";
import type { Prices } from "./assistant";

export const publicConfigQuery = queryOptions({
  queryKey: ["public-config"],
  queryFn: () => getPublicConfig(),
  staleTime: 60_000,
});

type Config = Awaited<ReturnType<typeof getPublicConfig>>;
export function pricesFrom(c: Config | undefined): Prices {
  const get = (slug: string, fallback: number) => c?.plans.find((p) => p.slug === slug)?.price ?? fallback;
  return { starter: get("starter", 25), professional: get("professional", 50), monthly: get("monthly", 100) };
}