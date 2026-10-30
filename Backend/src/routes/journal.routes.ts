import { Router, type Response } from "express";
import { requireUserId, type AuthedRequest } from "../middleware/auth";
import { requireAdmin } from "../db/supabase";
import { toJournalEntry, type JournalRow } from "../db/mappers";
import {
  journalCreateSchema,
  journalUpdateSchema,
} from "../lib/schemas";
import { asyncHandler, HttpError, ok } from "../lib/http";
import { dbError } from "../lib/db-error";

/** Journal entries CRUD, scoped to the authenticated user. */
export const journalRouter = Router();

const TABLE = "journal_entries";

/**
 * A journal entry may only link to a trade owned by the caller. The database
 * foreign key alone cannot enforce ownership, so it is checked explicitly
 * before the link is written.
 */
async function assertOwnedTrade(tradeId: string, userId: string): Promise<void> {
  const { data, error } = await requireAdmin()
    .from("trades")
    .select("id")
    .eq("id", tradeId)
    .eq("user_id", userId)
    .maybeSingle();
  if (error) throw dbError(error, "journal.verify_trade_owner");
  if (!data) throw new HttpError(400, "The linked trade was not found.");
}

journalRouter.get(
  "/",
  asyncHandler(async (req: AuthedRequest, res: Response) => {
    const userId = requireUserId(req);
    const { data, error } = await requireAdmin()
      .from(TABLE)
      .select("*")
      .eq("user_id", userId)
      .order("entry_date", { ascending: false });
    if (error) throw dbError(error, "journal");
    ok(res, (data as JournalRow[]).map(toJournalEntry));
  }),
);

journalRouter.post(
  "/",
  asyncHandler(async (req: AuthedRequest, res: Response) => {
    const userId = requireUserId(req);
    const input = journalCreateSchema.parse(req.body);
    if (input.tradeId) await assertOwnedTrade(input.tradeId, userId);
    const { data, error } = await requireAdmin()
      .from(TABLE)
      .insert({
        user_id: userId,
        trade_id: input.tradeId ?? null,
        entry_date: input.date,
        symbol: input.symbol,
        setup: input.setup ?? "",
        market_condition: input.marketCondition ?? "Other",
        mood: input.mood ?? "Calm",
        result: input.result ?? "Breakeven",
        pnl: input.pnl ?? 0,
        lessons: input.lessons ?? "",
      })
      .select("*")
      .single();
    if (error) throw dbError(error, "journal");
    ok(res, toJournalEntry(data as JournalRow), 201);
  }),
);

journalRouter.patch(
  "/:id",
  asyncHandler(async (req: AuthedRequest, res: Response) => {
    const userId = requireUserId(req);
    const patch = journalUpdateSchema.parse(req.body);
    const admin = requireAdmin();

    if (patch.tradeId) await assertOwnedTrade(patch.tradeId, userId);

    const updates: Record<string, unknown> = {};
    if (patch.tradeId !== undefined) updates.trade_id = patch.tradeId;
    if (patch.date !== undefined) updates.entry_date = patch.date;
    if (patch.symbol !== undefined) updates.symbol = patch.symbol;
    if (patch.setup !== undefined) updates.setup = patch.setup;
    if (patch.marketCondition !== undefined)
      updates.market_condition = patch.marketCondition;
    if (patch.mood !== undefined) updates.mood = patch.mood;
    if (patch.result !== undefined) updates.result = patch.result;
    if (patch.pnl !== undefined) updates.pnl = patch.pnl;
    if (patch.lessons !== undefined) updates.lessons = patch.lessons;

    const { data, error } = await admin
      .from(TABLE)
      .update(updates)
      .eq("id", req.params.id)
      .eq("user_id", userId)
      .select("*")
      .maybeSingle();
    if (error) throw dbError(error, "journal");
    if (!data) throw new HttpError(404, "Journal entry not found.");
    ok(res, toJournalEntry(data as JournalRow));
  }),
);

journalRouter.delete(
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
    if (error) throw dbError(error, "journal");
    if (!data) throw new HttpError(404, "Journal entry not found.");
    ok(res, { id: (data as { id: string }).id });
  }),
);
