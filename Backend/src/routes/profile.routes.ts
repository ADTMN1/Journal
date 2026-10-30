import { Router, type Response } from "express";
import { requireUserId, type AuthedRequest } from "../middleware/auth";
import { requireAdmin } from "../db/supabase";
import { toProfile, type ProfileRow } from "../db/mappers";
import { profileUpdateSchema } from "../lib/schemas";
import { asyncHandler, ok } from "../lib/http";
import { dbError } from "../lib/db-error";

/** Profile (single row per user): read & upsert. */
export const profileRouter = Router();

const TABLE = "profiles";

profileRouter.get(
  "/",
  asyncHandler(async (req: AuthedRequest, res: Response) => {
    const userId = requireUserId(req);
    const { data, error } = await requireAdmin()
      .from(TABLE)
      .select("full_name, currency, timezone")
      .eq("id", userId)
      .maybeSingle();
    if (error) throw dbError(error, "profile");
    ok(res, data ? toProfile(data as ProfileRow) : null);
  }),
);

profileRouter.patch(
  "/",
  asyncHandler(async (req: AuthedRequest, res: Response) => {
    const userId = requireUserId(req);
    const input = profileUpdateSchema.parse(req.body);
    const { data, error } = await requireAdmin()
      .from(TABLE)
      .upsert({
        id: userId,
        full_name: input.fullName ?? null,
        currency: input.currency,
        timezone: input.timezone,
        updated_at: new Date().toISOString(),
      })
      .select("full_name, currency, timezone")
      .single();
    if (error) throw dbError(error, "profile");
    ok(res, toProfile(data as ProfileRow));
  }),
);