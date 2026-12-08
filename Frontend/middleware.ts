import { NextResponse, type NextRequest } from "next/server";
import { createServerClient } from "@supabase/ssr";

/**
 * Refreshes the Supabase session on every request and enforces route access.
 *
 * The response is always returned (even when redirecting) so refreshed auth
 * cookies are propagated. `getUser()` is used instead of `getSession()` so the
 * JWT is actually verified against Supabase before we trust it.
 *
 * NOTE: this must live at the project root (`Frontend/middleware.ts`), not in
 * `app/`, otherwise Next.js never runs it.
 */

const PROTECTED_PREFIXES = [
  "/dashboard",
  "/trades",
  "/journal",
  "/analytics",
  "/goals",
  "/settings",
  // Reached from the emailed reset link, which grants the Supabase session
  // used to actually change the password.
  "/reset-password",
];

const AUTH_PREFIXES = ["/sign-in", "/sign-up", "/forgot-password"];

export async function middleware(request: NextRequest) {
  const response = NextResponse.next({ request });

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim();

  const pathname = request.nextUrl.pathname;
  const isProtected = PROTECTED_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`),
  );
  const isAuthPage = AUTH_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`),
  );

  // Without credentials there is no authentication layer. Allow rendering so
  // the app reports its unconfigured state instead of looping redirects.
  if (!url || !anonKey) {
    return response;
  }

  try {
    new URL(url);
  } catch {
    return response;
  }

  const supabase = createServerClient(url, anonKey, {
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

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user && isProtected) {
    const signInUrl = new URL("/sign-in", request.url);
    signInUrl.searchParams.set("redirectTo", pathname);
    const redirect = NextResponse.redirect(signInUrl);
    response.cookies.getAll().forEach((cookie) => redirect.cookies.set(cookie));
    return redirect;
  }

  if (user && isAuthPage) {
    const redirect = NextResponse.redirect(new URL("/dashboard", request.url));
    response.cookies.getAll().forEach((cookie) => redirect.cookies.set(cookie));
    return redirect;
  }

  return response;
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|mp4|mov|webm|pdf|css|js|woff|woff2|ttf)).*)",
  ],
};
