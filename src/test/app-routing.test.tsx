import { QueryClient } from "@tanstack/react-query";
import { createRouter, rootRouteId } from "@tanstack/react-router";
import { describe, expect, it } from "vitest";

import { routeTree } from "@/routeTree.gen";
import { Route as sellerApplicationRoute } from "@/routes/ai-market.sell";
import { Route as studioRoute } from "@/routes/ai-world-studio";
import { Route as businessHubRoute } from "@/routes/business-hub";
import { Route as cryptoHubRoute } from "@/routes/crypto-harvest-hub";

// Match routes without running loaders or rendering: loaders may need a server or
// network the test run lacks, and jsdom never loads the stylesheets React waits on.
describe("App routing", () => {
  it.each([
    "/",
    "/pay",
    "/auth",
    "/admin",
    "/ai-world-studio",
    "/business-hub",
    "/crypto-harvest-hub",
  ])("matches a page for %s instead of falling back to not found", (path) => {
    const router = createRouter({
      routeTree,
      context: { queryClient: new QueryClient() },
    });

    const matches = router.matchRoutes(path);

    expect(matches.at(-1)?.routeId).not.toBe(rootRouteId);
  });

  it("exports the AI Market seller application page and canonical SEO metadata", () => {
    expect(sellerApplicationRoute.options.component).toBeTypeOf("function");
    const head = sellerApplicationRoute.options.head;
    expect(head).toBeTypeOf("function");

    const metadata = head?.();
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

  it.each([
    [businessHubRoute, "AI Africa Business Hub", "/business-hub"],
    [studioRoute, "AI World Studio | AI Content Tools", "/ai-world-studio"],
  ])("exports SEO metadata for %s", (route, title, path) => {
    expect(route.options.component).toBeTypeOf("function");
    const metadata = route.options.head?.();
    expect(metadata?.meta).toEqual(
      expect.arrayContaining([expect.objectContaining({ title })]),
    );
    expect(metadata?.links).toContainEqual(
      expect.objectContaining({
        rel: "canonical",
        href: `https://rwanda-ai-sales-agency.vercel.app${path}`,
      }),
    );
  });

  it("exports the Crypto Harvest Hub page with clear SEO metadata", () => {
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
