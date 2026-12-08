import { Router, type Response } from "express";
import { requireUserId, type AuthedRequest } from "../middleware/auth";
import { requireDb } from "../db/pool";
import { toProfile, type ProfileRow } from "../db/mappers";
import { profileUpdateSchema } from "../lib/schemas";
import { asyncHandler, ok } from "../lib/http";
import { dbError } from "../lib/db-error";

/** Profile (single row per user): read & upsert. */
export const profileRouter = Router();

profileRouter.get(
  "/",
  asyncHandler(async (req: AuthedRequest, res: Response) => {
    const userId = requireUserId(req);
    try {
      const { rows } = await requireDb().query<ProfileRow>(
        `select full_name, currency, timezone from public.profiles where id = $1 limit 1`,
        [userId],
      );
      ok(res, rows[0] ? toProfile(rows[0]) : null);
    } catch (error) {
      throw dbError(error, "profile");
    }
  }),
);

profileRouter.patch(
  "/",
  asyncHandler(async (req: AuthedRequest, res: Response) => {
    const userId = requireUserId(req);
    const input = profileUpdateSchema.parse(req.body);
    try {
      const { rows } = await requireDb().query<ProfileRow>(
        `insert into public.profiles (id, full_name, currency, timezone, updated_at)
         values ($1, $2, $3, $4, now())
         on conflict (id) do update set
           full_name = excluded.full_name,
           currency = excluded.currency,
           timezone = excluded.timezone,
           updated_at = now()
         returning full_name, currency, timezone`,
        [userId, input.fullName ?? null, input.currency, input.timezone],
      );
      ok(res, toProfile(rows[0] as ProfileRow));
    } catch (error) {
      throw dbError(error, "profile");
    }
  }),
);
