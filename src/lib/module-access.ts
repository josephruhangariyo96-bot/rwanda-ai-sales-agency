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

/**
 * Enforce admin-managed entitlements for members while allowing verified
 * administrators to operate every module without purchasing member access.
 *
 * Admin status is checked server-side through the protected has_role RPC.
 * Any identity or role lookup error fails closed; it never grants access
 * by assumption.
 */
export async function assertModuleAccess(
  client: SupabaseClient<Database>,
  moduleKey: MemberModuleKey,
): Promise<void> {
  const { data: userData, error: userError } = await client.auth.getUser();
  if (userError || !userData.user) {
    throw new Error("Your sign-in could not be verified. Please sign in again.");
  }

  const rpc = (client as unknown as ModuleAccessRpc).rpc;
  const { data: isAdmin, error: adminRoleError } = await rpc.call(client, "has_role", {
    _user_id: userData.user.id,
    _role: "admin",
  });

  if (adminRoleError) {
    throw new Error("Administrator status could not be verified. Please refresh and try again.");
  }
  if (isAdmin === true) return;

  const { data, error } = await rpc.call(client, "user_has_module_access", {
    p_module_key: moduleKey,
  });
  if (error || data !== true) {
    throw new Error("You do not have access to this module. Contact the administrator.");
  }
}
