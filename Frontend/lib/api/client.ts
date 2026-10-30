"use client";

import { emitUnauthorized } from "@/lib/auth-events";
import { getSupabaseBrowser } from "@/lib/supabase/client";
import { toErrorMessage } from "@/lib/validation";
import type { DataResult } from "@/lib/data/result";

/** Base path for the proxied API (Next.js rewrites /api/* to the backend). */
const API_BASE = "/api";

interface RawApiResponse<T> {
  ok: boolean;
  data?: T;
  error?: string;
}

/**
 * Internal fetch wrapper that injects the Supabase access token and normalises
 * the backend's {ok, data, error} envelope into our `DataResult` shape.
 */
async function apiRequest<T>(path: string, init?: RequestInit & { json?: unknown }): Promise<{
  ok: boolean;
  data: T | null;
  configured: boolean;
  error: string | null;
}> {
  const supabase = getSupabaseBrowser();
  if (!supabase) {
    return { ok: false, data: null, configured: false, error: "Supabase credentials are not configured." };
  }

  let token: string | null = null;
  try {
    const { data } = await supabase.auth.getSession();
    token = data.session?.access_token ?? null;
  } catch {
    // ignore — token stays null
  }

  if (!token) {
    return { ok: false, data: null, configured: true, error: "You are not signed in." };
  }

  let res: Response;
  try {
    res = await fetch(`${API_BASE}${path}`, {
      method: init?.method ?? "GET",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
        ...init?.headers,
      },
      body: init?.json !== undefined ? JSON.stringify(init.json) : init?.body,
    });
  } catch {
    return { ok: false, data: null, configured: false, error: "Backend is unreachable. Is the journal server running?" };
  }

  let payload: RawApiResponse<T> | null = null;
  try {
    const text = await res.text();
    payload = text ? JSON.parse(text) : null;
  } catch {
    // not JSON
  }

  if (!res.ok) {
    // A 401 means the session expired or was revoked. The app shell listens for
    // this and performs a single redirect to sign-in.
    if (res.status === 401) emitUnauthorized();
    const message = payload?.error ?? `Request failed (${res.status}).`;
    return { ok: false, data: null, configured: true, error: message };
  }

  return { ok: true, data: payload?.data ?? null, configured: true, error: null };
}

export async function apiGet<T>(path: string): Promise<DataResult<T>> {
  return apiRequest<T>(path);
}

export async function apiSend<T>(path: string, method: string, body: unknown): Promise<DataResult<T>> {
  return apiRequest<T>(path, { method, json: body });
}