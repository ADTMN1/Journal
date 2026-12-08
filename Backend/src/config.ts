import "dotenv/config";

/**
 * Centralized environment configuration for the API server.
 *
 * The backend is the only place that holds the Supabase service-role key and
 * JWT secret; the browser never sees them. Values are read once at startup.
 */
export interface AppConfig {
  port: number;
  /** Supabase project URL (same value as the frontend's NEXT_PUBLIC_SUPABASE_URL). */
  supabaseUrl: string;
  /** Service-role key — kept for legacy/config compatibility; DB uses DATABASE_URL. */
  serviceRoleKey: string;
  /** JWT secret used to verify Supabase access tokens. */
  jwtSecret: string;
  /** Direct Postgres connection string (Supabase Session Pooler in production). */
  databaseUrl: string;
  /** Max connections in the app-side Postgres pool. */
  dbPoolMax: number;
  /** Idle client timeout (ms). */
  dbIdleTimeoutMs: number;
  /** Connection timeout (ms). */
  dbConnectionTimeoutMs: number;
  /**
   * Allowed browser origin(s); `null` disables cross-origin browser access.
   * The Next.js frontend proxies `/api/*` server-side, so production does not
   * need CORS at all unless the API is called directly from another origin.
   */
  corsOrigin: string[] | null;
  /** Runtime environment. */
  nodeEnv: string;
}

function readCorsOrigin(isProduction: boolean): string[] | null {
  const raw = process.env.CORS_ORIGIN?.trim();
  if (!raw) {
    // Fail closed in production; keep the local dev server usable by default.
    return isProduction ? null : ["http://localhost:3000"];
  }

  const origins = raw
    .split(",")
    .map((origin) => origin.trim())
    .filter(Boolean);

  if (origins.length === 0) {
    return isProduction ? null : ["http://localhost:3000"];
  }
  return origins;
}

const nodeEnv = process.env.NODE_ENV ?? "development";
const isProduction = nodeEnv === "production";

function readPositiveInt(name: string, fallback: number): number {
  const raw = process.env[name];
  if (!raw) return fallback;
  const n = Number(raw);
  return Number.isFinite(n) && n > 0 ? Math.floor(n) : fallback;
}

export const config: AppConfig = {
  port: Number(process.env.PORT ?? 4000),
  nodeEnv,
  supabaseUrl: process.env.SUPABASE_URL?.trim() ?? "",
  serviceRoleKey: process.env.SUPABASE_SERVICE_ROLE_KEY?.trim() ?? "",
  jwtSecret: process.env.SUPABASE_JWT_SECRET?.trim() ?? "",
  databaseUrl: process.env.DATABASE_URL?.trim() ?? "",
  dbPoolMax: readPositiveInt("DB_POOL_MAX", 10),
  dbIdleTimeoutMs: readPositiveInt("DB_IDLE_TIMEOUT_MS", 30_000),
  dbConnectionTimeoutMs: readPositiveInt("DB_CONNECTION_TIMEOUT_MS", 10_000),
  corsOrigin: readCorsOrigin(isProduction),
};

/** True when the server can talk to Supabase for data operations. */
export function isSupabaseConfigured(): boolean {
  return Boolean(config.supabaseUrl && config.serviceRoleKey);
}

/** True when direct Postgres (Session Pooler / DATABASE_URL) is configured. */
export function isDatabaseConfigured(): boolean {
  return Boolean(config.databaseUrl);
}
