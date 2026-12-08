import { Router, type Response } from "express";
import { requireUserId, type AuthedRequest } from "../middleware/auth";
import { requireDb } from "../db/pool";
import { toJournalEntry, type JournalRow } from "../db/mappers";
import { journalCreateSchema, journalUpdateSchema } from "../lib/schemas";
import { asyncHandler, HttpError, ok } from "../lib/http";
import { dbError } from "../lib/db-error";

/** Journal entries CRUD, scoped to the authenticated user. */
export const journalRouter = Router();

/**
 * A journal entry may only link to a trade owned by the caller. The database
 * foreign key alone cannot enforce ownership, so it is checked explicitly
 * before the link is written.
 */
async function assertOwnedTrade(tradeId: string, userId: string): Promise<void> {
  try {
    const { rows } = await requireDb().query<{ id: string }>(
      `select id from public.trades where id = $1 and user_id = $2 limit 1`,
      [tradeId, userId],
    );
    if (!rows[0]) throw new HttpError(400, "The linked trade was not found.");
  } catch (error) {
    if (error instanceof HttpError) throw error;
    throw dbError(error, "journal.verify_trade_owner");
  }
}

journalRouter.get(
  "/",
  asyncHandler(async (req: AuthedRequest, res: Response) => {
    const userId = requireUserId(req);
    try {
      const { rows } = await requireDb().query<JournalRow>(
        `select * from public.journal_entries where user_id = $1 order by entry_date desc`,
        [userId],
      );
      ok(res, rows.map(toJournalEntry));
    } catch (error) {
      throw dbError(error, "journal");
    }
  }),
);

journalRouter.post(
  "/",
  asyncHandler(async (req: AuthedRequest, res: Response) => {
    const userId = requireUserId(req);
    const input = journalCreateSchema.parse(req.body);
    if (input.tradeId) await assertOwnedTrade(input.tradeId, userId);
    try {
      const { rows } = await requireDb().query<JournalRow>(
        `insert into public.journal_entries (
          user_id, trade_id, entry_date, symbol, setup, market_condition, mood, result, pnl, lessons
        ) values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)
        returning *`,
        [
          userId,
          input.tradeId ?? null,
          input.date,
          input.symbol,
          input.setup ?? "",
          input.marketCondition ?? "Other",
          input.mood ?? "Calm",
          input.result ?? "Breakeven",
          input.pnl ?? 0,
          input.lessons ?? "",
        ],
      );
      ok(res, toJournalEntry(rows[0] as JournalRow), 201);
    } catch (error) {
      throw dbError(error, "journal");
    }
  }),
);

journalRouter.patch(
  "/:id",
  asyncHandler(async (req: AuthedRequest, res: Response) => {
    const userId = requireUserId(req);
    const patch = journalUpdateSchema.parse(req.body);
    if (patch.tradeId) await assertOwnedTrade(patch.tradeId, userId);

    const fields: string[] = [];
    const values: unknown[] = [];
    const push = (sql: string, value: unknown) => {
      values.push(value);
      fields.push(`${sql}=$${values.length}`);
    };
    if (patch.tradeId !== undefined) push("trade_id", patch.tradeId);
    if (patch.date !== undefined) push("entry_date", patch.date);
    if (patch.symbol !== undefined) push("symbol", patch.symbol);
    if (patch.setup !== undefined) push("setup", patch.setup);
    if (patch.marketCondition !== undefined) push("market_condition", patch.marketCondition);
    if (patch.mood !== undefined) push("mood", patch.mood);
    if (patch.result !== undefined) push("result", patch.result);
    if (patch.pnl !== undefined) push("pnl", patch.pnl);
    if (patch.lessons !== undefined) push("lessons", patch.lessons);
    if (fields.length === 0) {
      // no-op: return existing
      try {
        const existing = await requireDb().query<JournalRow>(
          `select * from public.journal_entries where id = $1 and user_id = $2 limit 1`,
          [req.params.id, userId],
        );
        const row = existing.rows[0];
        if (!row) throw new HttpError(404, "Journal entry not found.");
        ok(res, toJournalEntry(row));
        return;
      } catch (error) {
        if (error instanceof HttpError) throw error;
        throw dbError(error, "journal");
      }
    }

    try {
      values.push(req.params.id, userId);
      const { rows } = await requireDb().query<JournalRow>(
        `update public.journal_entries set ${fields.join(", ")}
         where id = $${values.length - 1} and user_id = $${values.length}
         returning *`,
        values,
      );
      const row = rows[0];
      if (!row) throw new HttpError(404, "Journal entry not found.");
      ok(res, toJournalEntry(row));
    } catch (error) {
      if (error instanceof HttpError) throw error;
      throw dbError(error, "journal");
    }
  }),
);

journalRouter.delete(
  "/:id",
  asyncHandler(async (req: AuthedRequest, res: Response) => {
    const userId = requireUserId(req);
    try {
      const { rows } = await requireDb().query<{ id: string }>(
        `delete from public.journal_entries where id = $1 and user_id = $2 returning id`,
        [req.params.id, userId],
      );
      const row = rows[0];
      if (!row) throw new HttpError(404, "Journal entry not found.");
      ok(res, { id: row.id });
    } catch (error) {
      if (error instanceof HttpError) throw error;
      throw dbError(error, "journal");
    }
  }),
);
