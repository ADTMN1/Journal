import { Router, type Request, type Response } from "express";
import { getAdmin } from "../db/supabase";
import { isSupabaseConfigured } from "../config";
import { asyncHandler, ok } from "../lib/http";

/**
 * Health and readiness probes.
 *
 * `GET /health` (also exported as `/api/health` for the frontend proxy) is a
 * cheap liveness probe and never touches the database. `GET /ready` verifies
 * data-store connectivity and is cached briefly so a polling orchestrator
 * cannot turn health checks into database load.
 */
export const healthRouter = Router();

type SupabaseStatus = "connected" | "not_configured" | "unreachable";

const READINESS_CACHE_MS = 10_000;

let cached: { checkedAt: number; status: SupabaseStatus } | null = null;

async function checkSupabase(): Promise<SupabaseStatus> {
  if (!isSupabaseConfigured()) return "not_configured";

  const now = Date.now();
  if (cached && now - cached.checkedAt < READINESS_CACHE_MS) {
    return cached.status;
  }

  const admin = getAdmin();
  if (!admin) return "not_configured";

  let status: SupabaseStatus = "unreachable";
  try {
    // A head request with a row limit proves URL + service key without
    // transferring data.
    const { error } = await admin
      .from("trades")
      .select("id", { count: "exact", head: true })
      .limit(1);
    status = error ? "unreachable" : "connected";
  } catch {
    status = "unreachable";
  }

  cached = { checkedAt: now, status };
  return status;
}

/** Test seam: clear the readiness cache between cases. */
export function resetHealthCache(): void {
  cached = null;
}

const liveness = asyncHandler(async (_req: Request, res: Response) => {
  ok(res, { status: "ok" });
});

healthRouter.get("/health", liveness);
healthRouter.get("/api/health", liveness);

healthRouter.get(
  "/ready",
  asyncHandler(async (_req: Request, res: Response) => {
    const database = await checkSupabase();
    if (database !== "connected") {
      res.status(503).json({
        ok: false,
        error: "Service is not ready.",
        data: { status: "degraded", database },
      });
      return;
    }
    ok(res, { status: "ready", database });
  }),
);
