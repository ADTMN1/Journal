import { NextResponse, type NextRequest } from "next/server";
import { createServerClient } from "@supabase/ssr";

const DEFAULT_NEXT = "/dashboard";
const ALLOWED_PREFIXES = ["/dashboard", "/trades", "/journal", "/analytics", "/goals", "/settings", "/reset-password"];

function safeNext(value: string | null): string {
  if (!value || !value.startsWith("/") || value.startsWith("//")) return DEFAULT_NEXT;
  if (value.includes("\\") || value.includes("//")) return DEFAULT_NEXT;
  return ALLOWED_PREFIXES.some((p) => value === p || value.startsWith(`${p}/`)) ? value : DEFAULT_NEXT;
}

function redirectWithCookies(from: NextResponse, to: NextResponse): NextResponse {
  from.cookies.getAll().forEach((cookie) => to.cookies.set(cookie));
  return to;
}

export async function GET(request: NextRequest) {
  const url = request.nextUrl;
  const code = url.searchParams.get("code");
  const tokenHash = url.searchParams.get("token_hash");
  const type = url.searchParams.get("type");
  const error = url.searchParams.get("error_description") || url.searchParams.get("error");
  const next = safeNext(url.searchParams.get("next"));

  const makeRedirect = (path: string) => NextResponse.redirect(new URL(path, url.origin));

  if (error) {
    return makeRedirect(`/sign-in?error=${encodeURIComponent(error)}`);
  }

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim();
  if (!supabaseUrl || !anonKey) {
    return makeRedirect("/sign-in?error=Authentication%20is%20not%20configured.");
  }
  try {
    new URL(supabaseUrl);
  } catch {
    return makeRedirect("/sign-in?error=Authentication%20is%20not%20configured.");
  }

  const response = NextResponse.next({ request });
  const supabase = createServerClient(supabaseUrl, anonKey, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet) {
        cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
        cookiesToSet.forEach(({ name, value, options }) =>
          response.cookies.set(name, value, options),
        );
      },
    },
  });

  if (code) {
    const { error: exchangeError } = await supabase.auth.exchangeCodeForSession(code);
    if (exchangeError) {
      const message = exchangeError.message || "Invalid or expired authentication link.";
      return redirectWithCookies(response, makeRedirect(`/sign-in?error=${encodeURIComponent(message)}`));
    }
    return redirectWithCookies(response, makeRedirect(next));
  }

  if (tokenHash && type) {
    const otpType =
      type === "recovery" || type === "email" || type === "signup" || type === "invite" || type === "magiclink" || type === "email_change"
        ? type
        : null;
    if (!otpType) {
      return makeRedirect("/sign-in?error=Invalid%20or%20expired%20authentication%20link.");
    }
    const { error: verifyError } = await supabase.auth.verifyOtp({
      type: otpType,
      token_hash: tokenHash,
    });
    if (verifyError) {
      const message = verifyError.message || "Invalid or expired authentication link.";
      return redirectWithCookies(response, makeRedirect(`/sign-in?error=${encodeURIComponent(message)}`));
    }
    return redirectWithCookies(response, makeRedirect(next));
  }

  return makeRedirect("/sign-in?error=Invalid%20or%20expired%20authentication%20link.");
}
