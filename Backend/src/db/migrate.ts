import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import { Pool } from "pg";
import { config } from "../config";

/**
 * Minimal forward-only migration runner.
 *
 * Applies every `migrations/*.sql` file in filename order, exactly once, and
 * records it in `public.schema_migrations`. Each file runs inside its own
 * transaction so a failure leaves the database untouched.
 *
 * Postgres access is separate from the service-role REST client because DDL
 * (CREATE TABLE / POLICY / TRIGGER) is not exposed through PostgREST.
 */
export interface MigrationResult {
  applied: string[];
  alreadyApplied: string[];
}

const MIGRATIONS_DIR = path.resolve(process.cwd(), "migrations");

export async function runMigrations(): Promise<MigrationResult> {
  if (!config.databaseUrl) {
    throw new Error(
      "DATABASE_URL is required to run migrations (Supabase → Project Settings → Database).",
    );
  }

  const pool = new Pool({ connectionString: config.databaseUrl, max: 1 });
  const applied: string[] = [];

  try {
    await pool.query(
      `create table if not exists public.schema_migrations (
         version text primary key,
         applied_at timestamptz not null default now()
       );`,
    );

    const { rows } = await pool.query<{ version: string }>(
      "select version from public.schema_migrations",
    );
    const done = new Set(rows.map((row) => row.version));

    const files = (await readdir(MIGRATIONS_DIR))
      .filter((file) => file.endsWith(".sql"))
      .sort();

    for (const file of files) {
      if (done.has(file)) continue;

      const sql = await readFile(path.join(MIGRATIONS_DIR, file), "utf8");
      const client = await pool.connect();
      try {
        await client.query("BEGIN");
        await client.query(sql);
        await client.query(
          "insert into public.schema_migrations (version) values ($1)",
          [file],
        );
        await client.query("COMMIT");
        applied.push(file);
      } catch (error) {
        await client.query("ROLLBACK");
        throw new Error(
          `Migration ${file} failed: ${(error as Error).message}`,
        );
      } finally {
        client.release();
      }
    }

    return { applied, alreadyApplied: [...done].sort() };
  } finally {
    await pool.end();
  }
}
