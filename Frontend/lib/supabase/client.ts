"use client";

import { createBrowserClient } from "@supabase/ssr";

/**
 * Supabase browser client (App Router "use client" pattern).
 * Returns null until NEXT_PUBLIC_SUPABASE_URL / NEXT_PUBLIC_SUPABASE_ANON_KEY
 * are set in .env.local, so the app runs without credentials during setup.
 */
export function getSupabaseBrowser() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim();
  if (!url || !anonKey) return null;
  try {
    new URL(url);
  } catch {
    return null;
  }
  return createBrowserClient(url, anonKey);
}
