import { QueryClient } from "@tanstack/react-query";
import { createRouter, rootRouteId } from "@tanstack/react-router";
import { describe, expect, it } from "vitest";

import { routeTree } from "@/routeTree.gen";
import { Route as sellerApplicationRoute } from "@/routes/ai-market.sell";

// Match routes without running loaders or rendering: loaders may need a server or
// network the test run lacks, and jsdom never loads the stylesheets React waits on.
describe("App routing", () => {
  it.each(["/", "/pay", "/auth", "/admin"])(
    "matches a page for %s instead of falling back to not found",
    (path) => {
      const router = createRouter({
        routeTree,
        context: { queryClient: new QueryClient() },
      });

      const matches = router.matchRoutes(path);

      expect(matches.at(-1)?.routeId).not.toBe(rootRouteId);
    },
  );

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
});
