import { createClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";

export function publicClient() {
  const url = process.env["SUPABASE_URL"]!;
  const key = process.env["SUPABASE_PUBLISHABLE_KEY"]!;
  return createClient<Database>(url, key, {
    auth: { storage: undefined, persistSession: false, autoRefreshToken: false },
    global: {
      fetch: (input, init) => {
        const h = new Headers(init?.headers);
        if (key.startsWith("sb_") && h.get("Authorization") === `Bearer ${key}`) {
          h.delete("Authorization");
        }
        h.set("apikey", key);
        return fetch(input, { ...init, headers: h });
      },
    },
  });
}

/**
 * Derive a server-only HMAC digest from the request IP.
 * The service-role secret is used only as an HMAC key and is never returned.
 * Fail closed if request context, trusted IP, or server secret is unavailable.
 */
export async function ipHash(request?: Request): Promise<string> {
  // The caller must pass the current server request. Avoid importing the
  // request-context server package into route modules that are also analyzed
  // for the browser bundle.
  const forwarded = request?.headers.get("x-forwarded-for");
  const ip = forwarded?.split(",")[0]?.trim() || request?.headers.get("x-real-ip")?.trim();
  const secret = process.env["SUPABASE_SERVICE_ROLE_KEY"] ?? process.env["SUPABASESERVICEROLEKEY"];
  if (!ip || !secret) {
    throw new Error("Cannot derive a trusted rate-limit identity.");
  }

  const encoder = new TextEncoder();
  const key = await crypto.subtle.importKey(
    "raw",
    encoder.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const signature = await crypto.subtle.sign("HMAC", key, encoder.encode(`raisa:ip:${ip}`));
  return Array.from(new Uint8Array(signature))
    .map((byte) => byte.toString(16).padStart(2, "0"))
    .join("");
}

export async function getAdmin() {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return supabaseAdmin;
}
