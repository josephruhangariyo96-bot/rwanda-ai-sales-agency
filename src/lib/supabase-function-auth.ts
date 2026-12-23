import { createMiddleware } from "@tanstack/react-start";
import { getRequest } from "@tanstack/react-start/server";
import { createClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import { supabase as browserSupabase } from "@/integrations/supabase/client";

/**
 * Authenticates browser-initiated TanStack server functions with the current
 * Supabase session. The browser phase attaches the session access token to the
 * RPC request; the server phase independently verifies its claims and checks
 * authorization in each handler. Never trust client-supplied user IDs/roles.
 */
export const requireSupabaseFunctionAuth = createMiddleware({
  type: "function",
})
  .client(async ({ next }) => {
    if (typeof window === "undefined") return next();

    const { data, error } = await browserSupabase.auth.getSession();
    const accessToken = data.session?.access_token;
    if (error || !accessToken) {
      throw new Error("Unauthorized: Please sign in again.");
    }

    return next({
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
    });
  })
  .server(async ({ next }) => {
    const supabaseUrl = process.env["SUPABASE_URL"];
    const supabasePublishableKey = process.env["SUPABASE_PUBLISHABLE_KEY"];

    if (!supabaseUrl || !supabasePublishableKey) {
      const missing = [
        ...(!supabaseUrl ? ["SUPABASE_URL"] : []),
        ...(!supabasePublishableKey ? ["SUPABASE_PUBLISHABLE_KEY"] : []),
      ];
      throw new Error(
        `Missing Supabase environment variable(s): ${missing.join(", ")}.`,
      );
    }

    const request = getRequest();
    const authHeader = request?.headers.get("authorization");
    if (!authHeader?.startsWith("Bearer ")) {
      throw new Error("Unauthorized: A Supabase bearer token is required.");
    }

    const token = authHeader.slice("Bearer ".length).trim();
    if (!token || token.split(".").length !== 3) {
      throw new Error("Unauthorized: Invalid token.");
    }

    const authenticatedSupabase = createClient<Database>(
      supabaseUrl,
      supabasePublishableKey,
      {
        global: {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        },
        auth: {
          storage: undefined,
          persistSession: false,
          autoRefreshToken: false,
        },
      },
    );

    const { data, error } = await authenticatedSupabase.auth.getClaims(token);
    if (error || !data?.claims?.sub) {
      throw new Error("Unauthorized: Invalid Supabase session.");
    }

    return next({
      context: {
        supabase: authenticatedSupabase,
        userId: data.claims.sub,
        claims: data.claims,
      },
    });
  });
