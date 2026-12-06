import { createMiddleware } from "@tanstack/react-start";
import { supabase } from "@/integrations/supabase/client";

/**
 * Adds the signed-in Supabase access token to protected server-function calls.
 * The server still verifies the JWT independently in requireSupabaseAuth.
 */
export const cryptoDeviceClientAuth = createMiddleware({ type: "function" }).client(
  async ({ next }) => {
    const { data, error } = await supabase.auth.getSession();
    const accessToken = data.session?.access_token;
    if (error || !accessToken) {
      throw new Error("Please sign in again before managing paired devices.");
    }
    return next({
      headers: { Authorization: `Bearer ${accessToken}` },
    });
  },
);
