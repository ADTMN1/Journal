import cors from "cors";
import express from "express";
import helmet from "helmet";
import { rateLimit } from "express-rate-limit";
import { config } from "./config";
import { healthRouter } from "./routes/health.routes";
import { meRouter } from "./routes/me.routes";
import { tradesRouter } from "./routes/trades.routes";
import { journalRouter } from "./routes/journal.routes";
import { goalsRouter } from "./routes/goals.routes";
import { profileRouter } from "./routes/profile.routes";
import { analyticsRouter } from "./routes/analytics.routes";
import { notFound, errorHandler } from "./middleware/errors";
import { authenticate } from "./middleware/auth";

const apiLimiter = rateLimit({
  windowMs: 60_000,
  limit: 300,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  message: {
    ok: false,
    error: "Too many requests. Please wait a moment and try again.",
  },
});

/** Build the Express application. Exported for testing. */
export function createApp(): express.Express {
  const app = express();

  // Trust the first proxy hop (load balancer / PaaS ingress).
  app.set("trust proxy", 1);
  app.disable("x-powered-by");

  // Security response headers (HSTS, nosniff, frame denial, referrer policy…).
  app.use(helmet());

  // Global API rate limit. Authentication itself is handled by Supabase, but
  // this bounds scraping, brute-force attempts and accidental client loops.
  app.use(apiLimiter);

  // CORS — the Next frontend proxies /api server-side, so production normally
  // needs no cross-origin access. `origin:false` omits the CORS headers when
  // CORS_ORIGIN is unset in production; development defaults to :3000.
  app.use(
    cors({
      origin: config.corsOrigin ?? false,
      credentials: false,
      methods: ["GET", "POST", "PATCH", "DELETE", "OPTIONS"],
      allowedHeaders: ["Authorization", "Content-Type"],
      maxAge: 600,
    }),
  );

  // JSON bodies (Express 5 has built-in parsing).
  app.use(express.json({ limit: "256kb" }));

  // --- Public endpoints ----------------------------------------------------

  app.use(healthRouter);

  // --- Authenticated API ---------------------------------------------------

  // All /api/* routes require a valid Supabase access token.
  app.use("/api", authenticate);

  app.use("/api", meRouter);

  app.use("/api/trades", tradesRouter);
  app.use("/api/journal", journalRouter);
  app.use("/api/goals", goalsRouter);
  app.use("/api/profile", profileRouter);
  app.use("/api/analytics", analyticsRouter);

  // --- Fallback / error handling ------------------------------------------

  app.use(notFound);
  app.use(errorHandler);

  return app;
}