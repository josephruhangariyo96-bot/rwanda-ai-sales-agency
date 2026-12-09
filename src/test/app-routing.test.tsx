import { QueryClient } from "@tanstack/react-query";
import { createRouter, rootRouteId } from "@tanstack/react-router";
import { describe, expect, it } from "vitest";

import { routeTree } from "@/routeTree.gen";
import { Route as sellerApplicationRoute } from "@/routes/ai-market.sell";
import { Route as studioRoute } from "@/routes/ai-world-studio";
import { Route as businessHubRoute } from "@/routes/business-hub";
import { Route as cryptoHubRoute } from "@/routes/crypto-harvest-hub";

describe("App routing", () => {
  it.each([
    "/",
    "/pay",
    "/auth",
    "/admin",
    "/ai-world-studio",
    "/business-hub",
    "/crypto-harvest-hub",
  ])("matches a page for %s instead of falling back to not found",
    (path) => {
      const router = createRouter({
        routeTree,
        context: { queryClient: new QueryClient() },
      });
      const matches = router.matchRoutes(path);
      expect(matches.at(-1)?.routeId).not.toBe(rootRouteId);
    },
  );

  it("exports AI Market seller application metadata", () => {
    expect(sellerApplicationRoute.options.component).toBeTypeOf("function");
    const metadata = sellerApplicationRoute.options.head?.();
    expect(metadata?.meta).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          title: "Seller application | AI Market | Rwanda AI Sales Agency",
        }),
      ]),
    );
    expect(metadata?.links).toContainEqual(
      expect.objectContaining({
        rel: "canonical",
        href: "https://rwanda-ai-sales-agency.vercel.app/ai-market/sell",
      }),
    );
  });

  it("exports AI Africa Business Hub metadata", () => {
    expect(businessHubRoute.options.component).toBeTypeOf("function");
    const metadata = businessHubRoute.options.head?.();
    expect(metadata?.meta).toEqual(
      expect.arrayContaining([expect.objectContaining({ title: "AI Africa Business Hub" })]),
    );
    expect(metadata?.links).toContainEqual(
      expect.objectContaining({
        rel: "canonical",
        href: "https://rwanda-ai-sales-agency.vercel.app/business-hub",
      }),
    );
  });

  it("exports AI World Studio metadata", () => {
    expect(studioRoute.options.component).toBeTypeOf("function");
    const metadata = studioRoute.options.head?.();
    expect(metadata?.meta).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ title: "AI World Studio | AI Content Tools" }),
      ]),
    );
    expect(metadata?.links).toContainEqual(
      expect.objectContaining({
        rel: "canonical",
        href: "https://rwanda-ai-sales-agency.vercel.app/ai-world-studio",
      }),
    );
  });

  it("exports Crypto Harvest Hub metadata", () => {
    expect(cryptoHubRoute.options.component).toBeTypeOf("function");
    const metadata = cryptoHubRoute.options.head?.();
    expect(metadata?.meta).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          title: "Crypto Harvest Hub | Rwanda AI Sales Agency",
        }),
      ]),
    );
  });
});
