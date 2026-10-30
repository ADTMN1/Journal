import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { config, isSupabaseConfigured } from "../config";
import { HttpError } from "../lib/http";

/**
 * Supabase admin (service-role) client.
 *
 * The service role bypasses Row Level Security, so every query MUST be scoped
 * by the authenticated user id — never trust a client-supplied id. The client
 * is memoized for the process lifetime.
 */
let admin: SupabaseClient | null = null;

export function getAdmin(): SupabaseClient | null {
  if (!isSupabaseConfigured()) return null;
  if (!admin) {
    admin = createClient(config.supabaseUrl, config.serviceRoleKey, {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
        detectSessionInUrl: false,
      },
    });
  }
  return admin;
}

/** Test seam: replace/reset the memoized client. */
export function setAdmin(client: SupabaseClient | null): void {
  admin = client;
}

/** Returns the admin client or throws a 503 when the server is unconfigured. */
export function requireAdmin(): SupabaseClient {
  const client = getAdmin();
  if (!client) {
    throw new HttpError(
      503,
      "Supabase is not configured on the server (SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY).",
    );
  }
  return client;
}
