import { Router, type Response } from "express";
import { requireUserId, type AuthedRequest } from "../middleware/auth";
import { requireDb } from "../db/pool";
import { toGoal, type GoalRow } from "../db/mappers";
import { goalCreateSchema, goalUpdateSchema } from "../lib/schemas";
import { asyncHandler, HttpError, ok } from "../lib/http";
import { dbError } from "../lib/db-error";

/** Goals CRUD, scoped to the authenticated user. */
export const goalsRouter = Router();

goalsRouter.get(
  "/",
  asyncHandler(async (req: AuthedRequest, res: Response) => {
    const userId = requireUserId(req);
    try {
      const { rows } = await requireDb().query<GoalRow>(
        `select * from public.goals where user_id = $1 order by created_at asc`,
        [userId],
      );
      ok(res, rows.map(toGoal));
    } catch (error) {
      throw dbError(error, "goals");
    }
  }),
);

goalsRouter.post(
  "/",
  asyncHandler(async (req: AuthedRequest, res: Response) => {
    const userId = requireUserId(req);
    const input = goalCreateSchema.parse(req.body);
    const target = input.target ?? null;
    try {
      const { rows } = await requireDb().query<GoalRow>(
        `insert into public.goals (user_id, text, target, current, status)
         values ($1, $2, $3, $4, 'in-progress')
         returning *`,
        [userId, input.text, target, target === null ? null : 0],
      );
      ok(res, toGoal(rows[0] as GoalRow), 201);
    } catch (error) {
      throw dbError(error, "goals");
    }
  }),
);

goalsRouter.patch(
  "/:id",
  asyncHandler(async (req: AuthedRequest, res: Response) => {
    const userId = requireUserId(req);
    const patch = goalUpdateSchema.parse(req.body);
    const fields: string[] = [];
    const values: unknown[] = [];
    const push = (sql: string, value: unknown) => {
      values.push(value);
      fields.push(`${sql}=$${values.length}`);
    };
    if (patch.text !== undefined) push("text", patch.text);
    if (patch.target !== undefined) push("target", patch.target);
    if (patch.current !== undefined) push("current", patch.current);
    if (patch.status !== undefined) push("status", patch.status);
    fields.push("updated_at=now()");

    try {
      values.push(req.params.id, userId);
      const { rows } = await requireDb().query<GoalRow>(
        `update public.goals set ${fields.join(", ")}
         where id = $${values.length - 1} and user_id = $${values.length}
         returning *`,
        values,
      );
      const row = rows[0];
      if (!row) throw new HttpError(404, "Goal not found.");
      ok(res, toGoal(row));
    } catch (error) {
      if (error instanceof HttpError) throw error;
      throw dbError(error, "goals");
    }
  }),
);

goalsRouter.delete(
  "/:id",
  asyncHandler(async (req: AuthedRequest, res: Response) => {
    const userId = requireUserId(req);
    try {
      const { rows } = await requireDb().query<{ id: string }>(
        `delete from public.goals where id = $1 and user_id = $2 returning id`,
        [req.params.id, userId],
      );
      const row = rows[0];
      if (!row) throw new HttpError(404, "Goal not found.");
      ok(res, { id: row.id });
    } catch (error) {
      if (error instanceof HttpError) throw error;
      throw dbError(error, "goals");
    }
  }),
);
