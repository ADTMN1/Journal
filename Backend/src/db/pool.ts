import { Pool, type PoolClient, type QueryResultRow } from "pg";
import { config } from "../config";
import { HttpError } from "../lib/http";

/**
 * Central PostgreSQL connection pool for the backend.
 *
 * Uses DATABASE_URL (Supabase Session Pooler in production). A single pool is
 * reused for the process lifetime; routes never create their own connections.
 */

let pool: Pool | null = null;

function shouldUseSsl(connectionString: string): boolean {
  try {
    const url = new URL(connectionString);
    const sslmode = (url.searchParams.get("sslmode") || "").toLowerCase();
    if (sslmode === "disable") return false;
    if (sslmode) return true;
  } catch {
    // fall through
  }
  // Supabase-hosted connections require SSL.
  return /supabase\.(co|com)/i.test(connectionString);
}

export function isDatabaseConfigured(): boolean {
  return Boolean(config.databaseUrl);
}

export function getPool(): Pool {
  if (!config.databaseUrl) {
    throw new HttpError(
      503,
      "Database is not configured on the server (DATABASE_URL).",
    );
  }
  if (!pool) {
    pool = new Pool({
      connectionString: config.databaseUrl,
      // Session pooler: keep the app-side pool small.
      max: config.dbPoolMax,
      idleTimeoutMillis: config.dbIdleTimeoutMs,
      connectionTimeoutMillis: config.dbConnectionTimeoutMs,
      ssl: shouldUseSsl(config.databaseUrl) ? { rejectUnauthorized: false } : undefined,
    });

    // Prevent an idle-client error from crashing the process; log for ops.
    pool.on("error", (error) => {
      console.error("[db] idle pool client error:", error.message);
    });
  }
  return pool;
}

export async function query<T extends QueryResultRow = QueryResultRow>(
  text: string,
  values: readonly unknown[] = [],
) {
  return getPool().query<T>(text, values as unknown[]);
}

/** Throws 503 when DB is unconfigured; otherwise returns a query executor. */
export function requireDb(): DbExecutor {
  // Ensure config is present (throws 503) before returning the pool-backed executor.
  getPool();
  return { query };
}

export async function withTransaction<T>(
  fn: (client: PoolClient) => Promise<T>,
): Promise<T> {
  const client = await getPool().connect();
  try {
    await client.query("BEGIN");
    const result = await fn(client);
    await client.query("COMMIT");
    return result;
  } catch (error) {
    try {
      await client.query("ROLLBACK");
    } catch (rollbackError) {
      console.error("[db] rollback failed:", (rollbackError as Error).message);
    }
    throw error;
  } finally {
    client.release();
  }
}

export async function checkDatabase(): Promise<"connected" | "not_configured" | "unreachable"> {
  if (!isDatabaseConfigured()) return "not_configured";
  try {
    await query("select 1 as ok");
    return "connected";
  } catch (error) {
    console.error("[db] readiness check failed:", (error as Error).message);
    return "unreachable";
  }
}

export async function closePool(): Promise<void> {
  const current = pool;
  pool = null;
  if (current) {
    await current.end();
  }
}

/** Test seam: inject/reset the pool. */
export function setPoolForTests(next: Pool | null): void {
  pool = next;
}

export type DbQueryResult<T extends QueryResultRow = QueryResultRow> = {
  rows: T[];
  rowCount: number | null;
};

export type DbExecutor = {
  query<T extends QueryResultRow = QueryResultRow>(
    text: string,
    values?: readonly unknown[],
  ): Promise<DbQueryResult<T>>;
};
