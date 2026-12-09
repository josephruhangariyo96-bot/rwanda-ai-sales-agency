import { createClient } from "@supabase/supabase-js";
import { getRequestIP } from "@tanstack/react-start/server";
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
export async function ipHash(): Promise<string> {
  const ip = getRequestIP({ xForwardedFor: true });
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


const WINDOW_MIN = 10;
const MAX_PER_WINDOW = 5;

/**
 * Apply a server-side intake guard before invoking the database RPC.
 * The database RPC remains the authoritative validation and persistence layer.
 * Fail closed if the count cannot be checked.
 */
export async function isRateLimited(
  table: "leads" | "payment_requests",
  hash: string,
): Promise<boolean> {
  const admin = await getAdmin();
  const since = new Date(Date.now() - WINDOW_MIN * 60_000).toISOString();
  const { count, error } = await admin
    .from(table)
    .select("id", { count: "exact", head: true })
    .eq("ip_hash", hash)
    .gte("created_at", since);

  if (error) {
    console.error("rate limit check failed", error.message);
    return true;
  }

  return (count ?? 0) >= MAX_PER_WINDOW;
}
