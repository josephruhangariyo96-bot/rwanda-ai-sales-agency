import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";

type Ctx = { supabase: SupabaseClient<Database>; userId: string };
type RpcClient = {
  rpc: (name: string, args: Record<string, unknown>) => Promise<{
    data: unknown;
    error: { message: string } | null;
  }>;
};

export const getFinancialDashboardReport = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({
    from: z.string().datetime(),
    to: z.string().datetime(),
  }).parse(input))
  .handler(async ({ context, data }) => {
    const ctx = context as Ctx;
    const { data: isAdmin, error: roleError } = await ctx.supabase.rpc(
      "has_role",
      { _user_id: ctx.userId, _role: "admin" },
    );
    if (roleError || !isAdmin) throw new Error("Administrator access required.");

    const client = ctx.supabase as unknown as RpcClient;
    const { data: report, error } = await client.rpc(
      "get_crypto_financial_dashboard_report",
      { p_from: data.from, p_to: data.to },
    );
    if (error) {
      if (/get_crypto_financial_dashboard_report|function .* does not exist/i.test(error.message)) {
        throw new Error("Financial reporting is not installed yet. The reviewed database migration must be applied before this dashboard can load.");
      }
      throw new Error(error.message);
    }
    return report;
  });
