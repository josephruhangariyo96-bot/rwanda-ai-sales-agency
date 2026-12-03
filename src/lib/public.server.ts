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
        if (key.startsWith("sb_") && h.get("Authorization") === `Bearer ${key}`) h.delete("Authorization");
        h.set("apikey", key);
        return fetch(input, { ...init, headers: h });
      },
    },
  });
}

export async function ipHash(): Promise<string> {
  let ip = "unknown";
  try {
    ip = getRequestIP({ xForwardedFor: true }) ?? "unknown";
  } catch {
    /* no request context */
  }
  const data = new TextEncoder().encode(`raisa:${ip}`);
  const digest = await crypto.subtle.digest("SHA-256", data);
  return Array.from(new Uint8Array(digest)).map((b) => b.toString(16).padStart(2, "0")).join("");
}

export async function getAdmin() {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return supabaseAdmin;
}

const WINDOW_MIN = 10;
const MAX_PER_WINDOW = 5;
export async function isRateLimited(table: "leads" | "payment_requests", hash: string): Promise<boolean> {
  const admin = await getAdmin();
  const since = new Date(Date.now() - WINDOW_MIN * 60_000).toISOString();
  const { count, error } = await admin.from(table).select("id", { count: "exact", head: true }).eq("ip_hash", hash).gte("created_at", since);
  if (error) {
    console.error("rate limit check failed", error.message);
    return false;
  }
  return (count ?? 0) >= MAX_PER_WINDOW;
}