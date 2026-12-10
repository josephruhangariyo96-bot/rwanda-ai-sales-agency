import { describe, expect, it } from "vitest";

import {
  filterAIMarketServices,
  hasAIMarketActiveFilters,
  type AIMarketSearchableService,
} from "@/lib/ai-market-catalogue";

const catalogue: AIMarketSearchableService[] = [
  {
    category: "automation",
    copy: {
      en: { title: "AI assistant", summary: "Customer support", includes: ["FAQ setup"] },
      fr: { title: "Assistant IA", summary: "Service client", includes: ["Configuration FAQ"] },
      rw: {
        title: "Umufasha wa AI",
        summary: "Serivisi ku bakiriya",
        includes: ["Ibibazo bikunze kubazwa"],
      },
    },
  },
  {
    category: "content",
    copy: {
      en: { title: "Video package", summary: "Short video scripts", includes: ["Social media"] },
      fr: { title: "Pack vidéo", summary: "Scripts vidéo courts", includes: ["Réseaux sociaux"] },
      rw: {
        title: "Videwo",
        summary: "Inyandiko za videwo ngufi",
        includes: ["Imbuga nkoranyambaga"],
      },
    },
  },
];

describe("AI Market catalogue filtering", () => {
  it("returns every service when no filters are active", () => {
    expect(filterAIMarketServices(catalogue, "all", "", "en")).toHaveLength(2);
  });

  it("filters by category and localized searchable copy", () => {
    expect(filterAIMarketServices(catalogue, "automation", "", "en")).toEqual([
      catalogue[0],
    ]);
    expect(filterAIMarketServices(catalogue, "all", "  FAQ  ", "fr")).toEqual([
      catalogue[0],
    ]);
    expect(filterAIMarketServices(catalogue, "all", "reseaux sociaux", "fr")).toEqual([
      catalogue[1],
    ]);
    expect(
      filterAIMarketServices(catalogue, "all", "NKORANYAMBAGA", "rw"),
    ).toEqual([
      catalogue[1],
    ]);
  });

  it("returns no results for an unmatched category or search term", () => {
    expect(filterAIMarketServices(catalogue, "web", "", "en")).toEqual([]);
    expect(filterAIMarketServices(catalogue, "all", "not-found", "en")).toEqual([]);
  });

  it("does not treat whitespace-only search as an active filter", () => {
    expect(hasAIMarketActiveFilters("all", "   ")).toBe(false);
    expect(hasAIMarketActiveFilters("content", "   ")).toBe(true);
    expect(hasAIMarketActiveFilters("all", " video ")).toBe(true);
  });
});
