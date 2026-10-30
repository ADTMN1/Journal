import { runMigrations } from "./migrate";

/**
 * CLI entrypoint: `npm run migrate`.
 * Applies pending SQL migrations to the database in DATABASE_URL.
 */
async function main(): Promise<void> {
  const result = await runMigrations();
  if (result.applied.length === 0) {
    console.log("Database is up to date — no migrations to apply.");
  } else {
    for (const file of result.applied) console.log(`Applied ${file}`);
  }
}

main().catch((error: unknown) => {
  console.error((error as Error).message);
  process.exit(1);
});
