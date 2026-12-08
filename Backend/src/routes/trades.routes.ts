import { Router, type Response } from "express";
import { requireUserId, type AuthedRequest } from "../middleware/auth";
import { requireDb } from "../db/pool";
import { toTrade, type TradeRow } from "../db/mappers";
import {
  tradeCreateSchema,
  tradeUpdateSchema,
  type TradeCreateInput,
  type TradeUpdateInput,
} from "../lib/schemas";
import { asyncHandler, HttpError, ok } from "../lib/http";
import { dbError } from "../lib/db-error";
import { classifyResult, computeTradePnl } from "../domain/trades";
import type { AssetClass, TradeSide } from "../types";

/**
 * Trades CRUD. Every statement is scoped with `user_id = $n` from the
 * verified JWT subject — never from client input. The direct DB connection
 * role may bypass RLS, so this scoping is the authorization boundary.
 * P&L and result are always recomputed server-side.
 */
export const tradesRouter = Router();

function isOpenTrade(exitPrice: number | null, closedAt: string | null): boolean {
  return exitPrice === null || closedAt === null;
}

function insertValues(userId: string, input: TradeCreateInput) {
  const open = isOpenTrade(input.exitPrice, input.closedAt);
  const pnl = open
    ? 0
    : computeTradePnl({
        side: input.side,
        entryPrice: input.entryPrice,
        exitPrice: input.exitPrice as number,
        quantity: input.quantity,
        assetClass: input.assetClass,
        contractSize: input.contractSize ?? undefined,
        fees: input.fees ?? 0,
        closedFraction: input.closedFraction ?? 1,
      });
  const result = classifyResult(pnl, open);

  return [
    userId,
    input.symbol,
    input.side,
    input.assetClass,
    input.entryPrice,
    input.exitPrice,
    input.quantity,
    input.contractSize ?? null,
    input.fees ?? 0,
    input.closedFraction ?? 1,
    input.openedAt,
    input.closedAt,
    pnl,
    result,
    input.setup ?? null,
    input.marketCondition ?? null,
    input.session ?? null,
    input.mood ?? null,
    input.notes ?? null,
    input.strategy ?? null,
  ] as const;
}

/** Merge a partial patch over the stored row and recompute the derived fields. */
function updateValues(current: TradeRow, patch: TradeUpdateInput) {
  const side = (patch.side ?? current.side) as TradeSide;
  const assetClass = (patch.assetClass ?? current.asset_class) as AssetClass;
  const entryPrice = patch.entryPrice ?? Number(current.entry_price);
  const quantity = patch.quantity ?? Number(current.quantity);
  const exitPrice =
    patch.exitPrice !== undefined
      ? patch.exitPrice
      : current.exit_price === null
        ? null
        : Number(current.exit_price);
  const closedAt = patch.closedAt !== undefined ? patch.closedAt : current.closed_at;
  const contractSize =
    patch.contractSize !== undefined
      ? patch.contractSize
      : current.contract_size === null
        ? null
        : Number(current.contract_size);
  const fees = patch.fees ?? (current.fees === null ? 0 : Number(current.fees));
  const closedFraction =
    patch.closedFraction ??
    (current.closed_fraction === null ? 1 : Number(current.closed_fraction));

  const open = isOpenTrade(exitPrice, closedAt);
  const pnl = open
    ? 0
    : computeTradePnl({
        side,
        entryPrice,
        exitPrice: exitPrice as number,
        quantity,
        assetClass,
        contractSize: contractSize ?? undefined,
        fees,
        closedFraction,
      });
  const result = classifyResult(pnl, open);

  return [
    patch.symbol ?? current.symbol,
    side,
    assetClass,
    entryPrice,
    exitPrice,
    quantity,
    contractSize,
    fees,
    closedFraction,
    patch.openedAt ?? current.opened_at,
    closedAt,
    pnl,
    result,
    patch.setup !== undefined ? patch.setup : current.setup,
    patch.marketCondition !== undefined ? patch.marketCondition : current.market_condition,
    patch.session !== undefined ? patch.session : current.session,
    patch.mood !== undefined ? patch.mood : current.mood,
    patch.notes !== undefined ? patch.notes : current.notes,
    patch.strategy !== undefined ? patch.strategy : current.strategy,
  ] as const;
}

tradesRouter.get(
  "/",
  asyncHandler(async (req: AuthedRequest, res: Response) => {
    const userId = requireUserId(req);
    try {
      const { rows } = await requireDb().query<TradeRow>(
        `select * from public.trades where user_id = $1 order by opened_at desc`,
        [userId],
      );
      ok(res, rows.map(toTrade));
    } catch (error) {
      throw dbError(error, "trades");
    }
  }),
);

tradesRouter.post(
  "/",
  asyncHandler(async (req: AuthedRequest, res: Response) => {
    const userId = requireUserId(req);
    const input = tradeCreateSchema.parse(req.body);
    try {
      const { rows } = await requireDb().query<TradeRow>(
        `insert into public.trades (
          user_id, symbol, side, asset_class, entry_price, exit_price, quantity,
          contract_size, fees, closed_fraction, opened_at, closed_at, pnl, result,
          setup, market_condition, session, mood, notes, strategy
        ) values (
          $1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20
        ) returning *`,
        insertValues(userId, input),
      );
      ok(res, toTrade(rows[0] as TradeRow), 201);
    } catch (error) {
      throw dbError(error, "trades");
    }
  }),
);

tradesRouter.get(
  "/:id",
  asyncHandler(async (req: AuthedRequest, res: Response) => {
    const userId = requireUserId(req);
    try {
      const { rows } = await requireDb().query<TradeRow>(
        `select * from public.trades where id = $1 and user_id = $2 limit 1`,
        [req.params.id, userId],
      );
      const row = rows[0];
      if (!row) throw new HttpError(404, "Trade not found.");
      ok(res, toTrade(row));
    } catch (error) {
      if (error instanceof HttpError) throw error;
      throw dbError(error, "trades");
    }
  }),
);

tradesRouter.patch(
  "/:id",
  asyncHandler(async (req: AuthedRequest, res: Response) => {
    const userId = requireUserId(req);
    const patch = tradeUpdateSchema.parse(req.body);
    const db = requireDb();
    try {
      const existingRes = await db.query<TradeRow>(
        `select * from public.trades where id = $1 and user_id = $2 limit 1`,
        [req.params.id, userId],
      );
      const existing = existingRes.rows[0];
      if (!existing) throw new HttpError(404, "Trade not found.");

      const values = updateValues(existing, patch);
      const { rows } = await db.query<TradeRow>(
        `update public.trades set
          symbol=$1, side=$2, asset_class=$3, entry_price=$4, exit_price=$5, quantity=$6,
          contract_size=$7, fees=$8, closed_fraction=$9, opened_at=$10, closed_at=$11,
          pnl=$12, result=$13, setup=$14, market_condition=$15, session=$16, mood=$17,
          notes=$18, strategy=$19
        where id=$20 and user_id=$21
        returning *`,
        [...values, req.params.id, userId],
      );
      const row = rows[0];
      if (!row) throw new HttpError(404, "Trade not found.");
      ok(res, toTrade(row));
    } catch (error) {
      if (error instanceof HttpError) throw error;
      throw dbError(error, "trades");
    }
  }),
);

tradesRouter.delete(
  "/:id",
  asyncHandler(async (req: AuthedRequest, res: Response) => {
    const userId = requireUserId(req);
    try {
      const { rows } = await requireDb().query<{ id: string }>(
        `delete from public.trades where id = $1 and user_id = $2 returning id`,
        [req.params.id, userId],
      );
      const row = rows[0];
      if (!row) throw new HttpError(404, "Trade not found.");
      ok(res, { id: row.id });
    } catch (error) {
      if (error instanceof HttpError) throw error;
      throw dbError(error, "trades");
    }
  }),
);
