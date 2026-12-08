"use client";

/**
 * Centralized client-side authentication service.
 *
 * All auth mutations go through the existing Supabase Auth framework — there
 * is no second auth mechanism. Components call these helpers rather than
 * touching the Supabase client directly, so error normalization and the
 * "not configured" state are handled in one place.
 *
 * Session cookies are written by `@supabase/ssr`; requests are same-origin
 * and cookie-based, so no separate CSRF token exchange is required.
 */

import { getSupabaseBrowser } from "@/lib/supabase/client";
import { toErrorMessage } from "@/lib/validation";
import type { AuthenticatedUser } from "@/lib/types";

export interface AuthResult {
  ok: boolean;
  error?: string;
  user?: AuthenticatedUser;
  /** True when sign-up succeeded but the email must be confirmed first. */
  needsEmailConfirmation?: boolean;
}

const NOT_CONFIGURED =
  "Authentication is not configured. Add NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY to the environment.";

function toUser(user: {
  id: string;
  email?: string | null;
  user_metadata?: Record<string, unknown> | null;
}): AuthenticatedUser {
  const name =
    typeof user.user_metadata?.full_name === "string"
      ? (user.user_metadata.full_name as string)
      : null;
  return { id: user.id, email: user.email ?? null, name };
}

export async function signIn(
  email: string,
  password: string,
  redirectTo = "/dashboard",
): Promise<AuthResult> {
  const supabase = getSupabaseBrowser();
  if (!supabase) return { ok: false, error: NOT_CONFIGURED };

  try {
    const { data, error } = await supabase.auth.signInWithPassword({
      email: email.trim(),
      password,
    });
    if (error) return { ok: false, error: error.message };
    return {
      ok: true,
      user: data.user ? toUser(data.user) : undefined,
    };
  } catch (error) {
    return { ok: false, error: toErrorMessage(error) };
  } finally {
    void redirectTo;
  }
}

export async function signUp(input: {
  name: string;
  email: string;
  password: string;
  redirectTo?: string;
}): Promise<AuthResult> {
  const supabase = getSupabaseBrowser();
  if (!supabase) return { ok: false, error: NOT_CONFIGURED };

  try {
    const allowed = ["/dashboard", "/trades", "/journal", "/analytics", "/goals", "/settings"];
    const safeNext =
      input.redirectTo &&
      input.redirectTo.startsWith("/") &&
      !input.redirectTo.startsWith("//") &&
      !input.redirectTo.includes("\\") &&
      allowed.some((p) => input.redirectTo === p || input.redirectTo!.startsWith(`${p}/`))
        ? input.redirectTo
        : "/dashboard";
    const { data, error } = await supabase.auth.signUp({
      email: input.email.trim(),
      password: input.password,
      options: {
        data: { full_name: input.name.trim() },
        emailRedirectTo:
          typeof window !== "undefined"
            ? `${window.location.origin}/auth/callback?next=${encodeURIComponent(safeNext)}`
            : undefined,
      },
    });
    if (error) return { ok: false, error: error.message };

    return {
      ok: true,
      user: data.user ? toUser(data.user) : undefined,
      // When email confirmation is enabled Supabase returns no session.
      needsEmailConfirmation: !data.session,
    };
  } catch (error) {
    return { ok: false, error: toErrorMessage(error) };
  }
}

export async function signOut(): Promise<AuthResult> {
  const supabase = getSupabaseBrowser();
  if (!supabase) return { ok: false, error: NOT_CONFIGURED };

  try {
    const { error } = await supabase.auth.signOut();
    if (error) return { ok: false, error: error.message };
    return { ok: true };
  } catch (error) {
    return { ok: false, error: toErrorMessage(error) };
  }
}

export async function getCurrentUser(): Promise<AuthenticatedUser | null> {
  const supabase = getSupabaseBrowser();
  if (!supabase) return null;
  const { data, error } = await supabase.auth.getUser();
  if (error || !data.user) return null;
  return toUser(data.user);
}

/**
 * Sends the "forgot password" email. The link redirects to /reset-password,
 * where the user sets the new password while Supabase keeps the session.
 *
 * Returns a success message even when the address is unknown, so the form
 * cannot be used to enumerate registered accounts.
 */
export async function requestPasswordReset(email: string): Promise<AuthResult> {
  const supabase = getSupabaseBrowser();
  if (!supabase) return { ok: false, error: NOT_CONFIGURED };

  try {
    const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), {
      redirectTo:
        typeof window !== "undefined"
          ? `${window.location.origin}/auth/callback?next=${encodeURIComponent("/reset-password")}`
          : undefined,
    });
    if (error) return { ok: false, error: error.message };
    return { ok: true };
  } catch (error) {
    return { ok: false, error: toErrorMessage(error) };
  }
}

/**
 * Sets a new password for the session established when the user opens the
 * emailed /reset-password link. There is no session here on page load. We use
 * Supabase Auth's own session kept in cookies by @supabase/ssr.
 */
export async function resetPassword(password: string): Promise<AuthResult> {
  const supabase = getSupabaseBrowser();
  if (!supabase) return { ok: false, error: NOT_CONFIGURED };

  try {
    const { data, error } = await supabase.auth.updateUser({ password });
    if (error) return { ok: false, error: error.message };
    return { ok: true, user: data.user ? toUser(data.user) : undefined };
  } catch (error) {
    return { ok: false, error: toErrorMessage(error) };
  }
}
