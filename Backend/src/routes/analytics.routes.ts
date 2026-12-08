import { Router, type Response } from "express";
import { requireUserId, type AuthedRequest } from "../middleware/auth";
import { requireDb } from "../db/pool";
import { toTrade, type TradeRow } from "../db/mappers";
import { periodSchema } from "../lib/schemas";
import { asyncHandler, ok } from "../lib/http";
import { dbError } from "../lib/db-error";
import {
  aggregateStats,
  filterByPeriod,
  groupPerformance,
  monthlyPnlSeries,
} from "../domain/trades";

/**
 * Analytics summary — single endpoint that returns everything the dashboard
 * and analytics pages need, computed server-side from the user's closed trades.
 */
export const analyticsRouter = Router();

analyticsRouter.get(
  "/summary",
  asyncHandler(async (req: AuthedRequest, res: Response) => {
    const userId = requireUserId(req);
    const period = periodSchema.parse(req.query.period);

    try {
      const { rows } = await requireDb().query<TradeRow>(
        `select * from public.trades where user_id = $1 order by opened_at asc`,
        [userId],
      );
      const allTrades = rows.map(toTrade);
      const filtered = filterByPeriod(allTrades, period);
      const stats = aggregateStats(filtered);
      const monthly = monthlyPnlSeries(allTrades, 6);

      const bySymbol = groupPerformance(filtered, (t) => t.symbol);
      const bySession = groupPerformance(filtered, (t) => t.session ?? "Unknown");
      const byStrategy = groupPerformance(filtered, (t) => t.strategy ?? "Not tagged");

      const buyPnl = filtered
        .filter((t) => t.side === "Buy")
        .reduce((sum, t) => sum + t.pnl, 0);
      const sellPnl = filtered
        .filter((t) => t.side === "Sell")
        .reduce((sum, t) => sum + t.pnl, 0);

      const recentTrades = [...allTrades]
        .sort((a, b) => b.openedAt.localeCompare(a.openedAt))
        .slice(0, 5);

      ok(res, {
        period,
        stats,
        monthly,
        bySymbol,
        bySession,
        byStrategy,
        buyVsSell: { buy: buyPnl, sell: sellPnl },
        recentTrades,
      });
    } catch (error) {
      throw dbError(error, "analytics");
    }
  }),
);
