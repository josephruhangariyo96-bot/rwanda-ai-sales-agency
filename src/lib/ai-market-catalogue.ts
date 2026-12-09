import type { Lang } from "@/lib/i18n-dict";

export interface AIMarketSearchableService {
  category: string;
  copy: Record<Lang, { title: string; summary: string; includes: string[] }>;
}

export function filterAIMarketServices<T extends AIMarketSearchableService>(
  services: readonly T[],
  category: string,
  search: string,
  lang: Lang,
): T[] {
  const term = search.trim().toLocaleLowerCase(lang);

  return services.filter((service) => {
    const copy = service.copy[lang];
    return (
      (category === "all" || service.category === category) &&
      (!term ||
        [copy.title, copy.summary, ...copy.includes]
          .join(" ")
          .toLocaleLowerCase(lang)
          .includes(term))
    );
  });
}

export function hasAIMarketActiveFilters(category: string, search: string): boolean {
  return category !== "all" || search.trim().length > 0;
}
