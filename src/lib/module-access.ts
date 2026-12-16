import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";

export type MemberModuleKey =
  | "ai_market"
  | "business_hub"
  | "ai_world_studio"
  | "jobs_careers"
  | "automation_studio"
  | "crypto_harvest_hub"
  | "agency_services"
  | "subscriptions";

type ModuleAccessRpc = {
  rpc: (
    name: string,
    args: Record<string, unknown>,
  ) => Promise<{ data: boolean | null; error: { message: string } | null }>;
};

/** Enforce the admin-managed entitlement at the server-function boundary. */
export async function assertModuleAccess(
  client: SupabaseClient<Database>,
  moduleKey: MemberModuleKey,
): Promise<void> {
  const rpc = (client as unknown as ModuleAccessRpc).rpc;
  const { data, error } = await rpc.call(client, "user_has_module_access", {
    p_module_key: moduleKey,
  });
  if (error || data !== true) {
    throw new Error("You do not have access to this module. Contact the administrator.");
  }
}
