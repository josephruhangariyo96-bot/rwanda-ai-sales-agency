import type { Lang } from "@/lib/i18n-dict";

export interface AIMarketSearchableService {
  category: string;
  copy: Record<Lang, { title: string; summary: string; includes: string[] }>;
}

function normalizeSearchText(value: string, lang: Lang): string {
  return value
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLocaleLowerCase(lang);
}

export function filterAIMarketServices<T extends AIMarketSearchableService>(
  services: readonly T[],
  category: string,
  search: string,
  lang: Lang,
): T[] {
  const term = normalizeSearchText(search.trim(), lang);

  return services.filter((service) => {
    const copy = service.copy[lang];
    return (
      (category === "all" || service.category === category) &&
      (!term ||
        [copy.title, copy.summary, ...copy.includes]
          .join(" ")
          .normalize("NFD")
          .replace(/\p{Diacritic}/gu, "")
          .toLocaleLowerCase(lang)
          .includes(term))
    );
  });
}

export function hasAIMarketActiveFilters(category: string, search: string): boolean {
  return category !== "all" || search.trim().length > 0;
}
