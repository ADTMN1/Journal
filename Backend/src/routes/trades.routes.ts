import { Router, type Response } from "express";
import { requireUserId, type AuthedRequest } from "../middleware/auth";
import { requireAdmin } from "../db/supabase";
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
 * Trades CRUD. Every statement is scoped with `user_id = <verified token sub>`;
 * the service-role client bypasses RLS, so this scoping is what keeps users
 * isolated. P&L and result are always recomputed server-side — client values
 * for `pnl`/`result` are ignored (they are not part of the input schema).
 */
export const tradesRouter = Router();

const TABLE = "trades";

function isOpenTrade(exitPrice: number | null, closedAt: string | null): boolean {
  return exitPrice === null || closedAt === null;
}

function insertPayload(userId: string, input: TradeCreateInput) {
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

  return {
    user_id: userId,
    symbol: input.symbol,
    side: input.side,
    asset_class: input.assetClass,
    entry_price: input.entryPrice,
    exit_price: input.exitPrice,
    quantity: input.quantity,
    contract_size: input.contractSize ?? null,
    fees: input.fees ?? 0,
    closed_fraction: input.closedFraction ?? 1,
    opened_at: input.openedAt,
    closed_at: input.closedAt,
    pnl,
    result,
    setup: input.setup,
    market_condition: input.marketCondition,
    session: input.session,
    mood: input.mood,
    notes: input.notes,
    strategy: input.strategy,
  };
}

/** Merge a partial patch over the stored row and recompute the derived fields. */
function updatePayload(current: TradeRow, patch: TradeUpdateInput) {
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
  const closedAt =
    patch.closedAt !== undefined ? patch.closedAt : current.closed_at;
  const contractSize =
    patch.contractSize !== undefined
      ? patch.contractSize
      : current.contract_size === null
        ? null
        : Number(current.contract_size);
  const fees =
    patch.fees ?? (current.fees === null ? 0 : Number(current.fees));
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

  return {
    symbol: patch.symbol ?? current.symbol,
    side,
    asset_class: assetClass,
    entry_price: entryPrice,
    exit_price: exitPrice,
    quantity,
    contract_size: contractSize,
    fees,
    closed_fraction: closedFraction,
    opened_at: patch.openedAt ?? current.opened_at,
    closed_at: closedAt,
    pnl,
    result,
    setup: patch.setup !== undefined ? patch.setup : current.setup,
    market_condition:
      patch.marketCondition !== undefined
        ? patch.marketCondition
        : current.market_condition,
    session: patch.session !== undefined ? patch.session : current.session,
    mood: patch.mood !== undefined ? patch.mood : current.mood,
    notes: patch.notes !== undefined ? patch.notes : current.notes,
    strategy: patch.strategy !== undefined ? patch.strategy : current.strategy,
  };
}

tradesRouter.get(
  "/",
  asyncHandler(async (req: AuthedRequest, res: Response) => {
    const userId = requireUserId(req);
    const { data, error } = await requireAdmin()
      .from(TABLE)
      .select("*")
      .eq("user_id", userId)
      .order("opened_at", { ascending: false });
    if (error) throw dbError(error, "trades");
    ok(res, (data as TradeRow[]).map(toTrade));
  }),
);

tradesRouter.post(
  "/",
  asyncHandler(async (req: AuthedRequest, res: Response) => {
    const userId = requireUserId(req);
    const input = tradeCreateSchema.parse(req.body);
    const { data, error } = await requireAdmin()
      .from(TABLE)
      .insert(insertPayload(userId, input))
      .select("*")
      .single();
    if (error) throw dbError(error, "trades");
    ok(res, toTrade(data as TradeRow), 201);
  }),
);

tradesRouter.get(
  "/:id",
  asyncHandler(async (req: AuthedRequest, res: Response) => {
    const userId = requireUserId(req);
    const { data, error } = await requireAdmin()
      .from(TABLE)
      .select("*")
      .eq("id", req.params.id)
      .eq("user_id", userId)
      .maybeSingle();
    if (error) throw dbError(error, "trades");
    if (!data) throw new HttpError(404, "Trade not found.");
    ok(res, toTrade(data as TradeRow));
  }),
);

tradesRouter.patch(
  "/:id",
  asyncHandler(async (req: AuthedRequest, res: Response) => {
    const userId = requireUserId(req);
    const patch = tradeUpdateSchema.parse(req.body);
    const admin = requireAdmin();

    const { data: existing, error: fetchError } = await admin
      .from(TABLE)
      .select("*")
      .eq("id", req.params.id)
      .eq("user_id", userId)
      .maybeSingle();
    if (fetchError) throw dbError(fetchError, "trades.fetch_for_update");
    if (!existing) throw new HttpError(404, "Trade not found.");

    const { data, error } = await admin
      .from(TABLE)
      .update(updatePayload(existing as TradeRow, patch))
      .eq("id", req.params.id)
      .eq("user_id", userId)
      .select("*")
      .single();
    if (error) throw dbError(error, "trades");
    ok(res, toTrade(data as TradeRow));
  }),
);

tradesRouter.delete(
  "/:id",
  asyncHandler(async (req: AuthedRequest, res: Response) => {
    const userId = requireUserId(req);
    const { data, error } = await requireAdmin()
      .from(TABLE)
      .delete()
      .eq("id", req.params.id)
      .eq("user_id", userId)
      .select("id")
      .maybeSingle();
    if (error) throw dbError(error, "trades");
    if (!data) throw new HttpError(404, "Trade not found.");
    ok(res, { id: (data as { id: string }).id });
  }),
);
