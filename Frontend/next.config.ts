import type { NextConfig } from "next";

const isProduction = process.env.NODE_ENV === "production";

/**
 * Content-Security-Policy for production deployments.
 *
 * `'unsafe-inline'` is required by Next's inline bootstrap and the app's
 * inline style props. The policy still blocks third-party script loads, eval,
 * plugins and foreign frames. The browser talks to Supabase Auth directly, so
 * its origin is allow-listed explicitly.
 */
function contentSecurityPolicy(): string {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  let connectOrigin = "https://*.supabase.co";
  if (supabaseUrl) {
    try {
      connectOrigin = new URL(supabaseUrl).origin;
    } catch {
      // Malformed env value; keep the wildcard so auth is not silently blocked.
    }
  }

  return [
    "default-src 'self'",
    "script-src 'self' 'unsafe-inline'",
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob:",
    "font-src 'self' data:",
    `connect-src 'self' ${connectOrigin}`,
    "frame-ancestors 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "object-src 'none'",
    "upgrade-insecure-requests",
  ].join("; ");
}

const nextConfig: NextConfig = {
  poweredByHeader: false,

  async headers() {
    const securityHeaders = [
      { key: "X-Content-Type-Options", value: "nosniff" },
      { key: "X-Frame-Options", value: "DENY" },
      { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
      {
        key: "Permissions-Policy",
        value: "camera=(), microphone=(), geolocation=()",
      },
    ];

    if (isProduction) {
      securityHeaders.push(
        {
          key: "Strict-Transport-Security",
          value: "max-age=31536000; includeSubDomains",
        },
        { key: "Content-Security-Policy", value: contentSecurityPolicy() },
      );
    }

    return [{ source: "/:path*", headers: securityHeaders }];
  },

  async rewrites() {
    const backend = process.env.BACKEND_URL ?? "http://localhost:4000";
    return [
      {
        source: "/api/:path*",
        destination: `${backend}/api/:path*`,
      },
    ];
  },
};

export default nextConfig;