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
  // Vercel overwrites x-real-ip at its edge; do not trust a client-supplied
  // leftmost x-forwarded-for value for rate-limit identity.
  const ip = request?.headers.get("x-real-ip")?.trim();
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

/**
 * Return a concrete service-role client for trusted server-only jobs.
 * Avoid the generated client.server proxy here: Supabase client methods need
 * their original receiver when called (for example admin.from(...)).
 */
export async function getAdmin() {
  const url = process.env["SUPABASE_URL"];
  const key =
    process.env["SUPABASE_SERVICE_ROLE_KEY"] ?? process.env["SUPABASESERVICEROLEKEY"];
  if (!url || !key) {
    throw new Error("Missing Supabase server credentials for admin operation.");
  }

  return createClient<Database>(url, key, {
    auth: { storage: undefined, persistSession: false, autoRefreshToken: false },
    global: {
      fetch: (input, init) => {
        const headers = new Headers(
          typeof Request !== "undefined" && input instanceof Request ? input.headers : undefined,
        );
        if (init?.headers) {
          new Headers(init.headers).forEach((value, name) => headers.set(name, value));
        }
        if (
          (key.startsWith("sb_publishable_") || key.startsWith("sb_secret_")) &&
          headers.get("Authorization") === `Bearer ${key}`
        ) {
          headers.delete("Authorization");
        }
        headers.set("apikey", key);
        return fetch(input, { ...init, headers });
      },
    },
  });
}
