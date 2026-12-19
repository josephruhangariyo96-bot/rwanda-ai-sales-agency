import { describe, expect, it, vi } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import { assertModuleAccess } from "@/lib/module-access";

function mockClient({
  userId = "member-1",
  admin = false,
  roleError = null as { message: string } | null,
  moduleAccess = false,
  moduleError = null as { message: string } | null,
  userError = null as { message: string } | null,
} = {}) {
  const rpc = vi.fn(async (name: string) => {
    if (name === "has_role") return { data: admin, error: roleError };
    if (name === "user_has_module_access") return { data: moduleAccess, error: moduleError };
    throw new Error(`Unexpected RPC: ${name}`);
  });
  const client = {
    auth: {
      getUser: vi.fn(async () => ({
        data: { user: userError ? null : { id: userId } },
        error: userError,
      })),
    },
    rpc,
  };
  return { client: client as unknown as SupabaseClient<Database>, rpc };
}

describe("assertModuleAccess", () => {
  it("allows a verified administrator without a member module entitlement", async () => {
    const { client, rpc } = mockClient({ admin: true, moduleAccess: false });
    await expect(assertModuleAccess(client, "crypto_harvest_hub")).resolves.toBeUndefined();
    expect(rpc).toHaveBeenCalledTimes(1);
    expect(rpc).toHaveBeenCalledWith("has_role", {
      _user_id: "member-1",
      _role: "admin",
    });
  });

  it("still requires module entitlement for ordinary members", async () => {
    const { client, rpc } = mockClient({ admin: false, moduleAccess: true });
    await expect(assertModuleAccess(client, "crypto_harvest_hub")).resolves.toBeUndefined();
    expect(rpc).toHaveBeenCalledTimes(2);
    expect(rpc).toHaveBeenLastCalledWith("user_has_module_access", {
      p_module_key: "crypto_harvest_hub",
    });
  });

  it("denies members without entitlement", async () => {
    const { client } = mockClient({ admin: false, moduleAccess: false });
    await expect(assertModuleAccess(client, "crypto_harvest_hub")).rejects.toThrow(
      "You do not have access to this module.",
    );
  });

  it("fails closed if the administrator role lookup fails", async () => {
    const { client, rpc } = mockClient({ roleError: { message: "role lookup failed" } });
    await expect(assertModuleAccess(client, "crypto_harvest_hub")).rejects.toThrow(
      "Administrator status could not be verified.",
    );
    expect(rpc).toHaveBeenCalledTimes(1);
  });

  it("denies requests without a verified signed-in user", async () => {
    const { client, rpc } = mockClient({ userError: { message: "no session" } });
    await expect(assertModuleAccess(client, "crypto_harvest_hub")).rejects.toThrow(
      "Your sign-in could not be verified.",
    );
    expect(rpc).not.toHaveBeenCalled();
  });
});
