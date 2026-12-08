import { config } from "./config";
import { createApp } from "./app";
import { closePool } from "./db/pool";

/**
 * Server bootstrap. `npm run dev` uses tsx watch; `npm run build` + `npm start`
 * runs the compiled output in dist/.
 */
function main(): void {
  const app = createApp();
  const server = app.listen(config.port, () => {
    console.log(`[backend] listening on http://localhost:${config.port}`);
    if (!config.supabaseUrl || !config.serviceRoleKey) {
      console.warn(
        "[backend] SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY not set — /api routes will return 503.",
      );
    }
    if (!config.jwtSecret) {
      console.warn(
        "[backend] SUPABASE_JWT_SECRET not set — token verification will fail.",
      );
    }
  });

  // Bound slow/malicious connections instead of relying on Node defaults.
  server.headersTimeout = 20_000;
  server.requestTimeout = 30_000;

  server.on("error", (error) => {
    console.error("[backend] server error:", error.message);
    process.exit(1);
  });

  // Graceful shutdown: stop accepting connections, then exit. A watchdog
  // guarantees the process cannot hang indefinitely during a deploy.
  let shuttingDown = false;
  const shutdown = (signal: NodeJS.Signals): void => {
    if (shuttingDown) return;
    shuttingDown = true;
    console.log(`[backend] ${signal} received — shutting down`);

    const watchdog = setTimeout(() => {
      console.error("[backend] shutdown timed out; forcing exit");
      process.exit(1);
    }, 10_000);
    watchdog.unref();

    server.close(async (error) => {
      if (error) {
        console.error("[backend] shutdown failed:", error.message);
        process.exit(1);
      }
      try {
        await closePool();
      } catch (closeError) {
        console.error("[backend] pool close failed:", (closeError as Error).message);
      }
      process.exit(0);
    });
  };

  process.on("SIGTERM", shutdown);
  process.on("SIGINT", shutdown);
}

main();