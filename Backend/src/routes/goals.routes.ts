import { Router, type Response } from "express";
import { requireUserId, type AuthedRequest } from "../middleware/auth";
import { requireAdmin } from "../db/supabase";
import { toGoal, type GoalRow } from "../db/mappers";
import { goalCreateSchema, goalUpdateSchema } from "../lib/schemas";
import { asyncHandler, HttpError, ok } from "../lib/http";
import { dbError } from "../lib/db-error";

/** Goals CRUD, scoped to the authenticated user. */
export const goalsRouter = Router();

const TABLE = "goals";

goalsRouter.get(
  "/",
  asyncHandler(async (req: AuthedRequest, res: Response) => {
    const userId = requireUserId(req);
    const { data, error } = await requireAdmin()
      .from(TABLE)
      .select("*")
      .eq("user_id", userId)
      .order("created_at", { ascending: true });
    if (error) throw dbError(error, "goals");
    ok(res, (data as GoalRow[]).map(toGoal));
  }),
);

goalsRouter.post(
  "/",
  asyncHandler(async (req: AuthedRequest, res: Response) => {
    const userId = requireUserId(req);
    const input = goalCreateSchema.parse(req.body);
    const target = input.target ?? null;
    const { data, error } = await requireAdmin()
      .from(TABLE)
      .insert({
        user_id: userId,
        text: input.text,
        target,
        current: target === null ? null : 0,
        status: "in-progress",
      })
      .select("*")
      .single();
    if (error) throw dbError(error, "goals");
    ok(res, toGoal(data as GoalRow), 201);
  }),
);

goalsRouter.patch(
  "/:id",
  asyncHandler(async (req: AuthedRequest, res: Response) => {
    const userId = requireUserId(req);
    const patch = goalUpdateSchema.parse(req.body);
    const admin = requireAdmin();

    const updates: Record<string, unknown> = {
      updated_at: new Date().toISOString(),
    };
    if (patch.text !== undefined) updates.text = patch.text;
    if (patch.target !== undefined) updates.target = patch.target;
    if (patch.current !== undefined) updates.current = patch.current;
    if (patch.status !== undefined) updates.status = patch.status;

    const { data, error } = await admin
      .from(TABLE)
      .update(updates)
      .eq("id", req.params.id)
      .eq("user_id", userId)
      .select("*")
      .maybeSingle();
    if (error) throw dbError(error, "goals");
    if (!data) throw new HttpError(404, "Goal not found.");
    ok(res, toGoal(data as GoalRow));
  }),
);

goalsRouter.delete(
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
    if (error) throw dbError(error, "goals");
    if (!data) throw new HttpError(404, "Goal not found.");
    ok(res, { id: (data as { id: string }).id });
  }),
);
