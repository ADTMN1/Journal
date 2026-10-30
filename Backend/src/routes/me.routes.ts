import { Router, type Response } from "express";
import { requireUserId, type AuthedRequest } from "../middleware/auth";
import { asyncHandler, ok } from "../lib/http";

/**
 * Returns the identity encoded in the verified access token. Useful for the
 * frontend to confirm the session is valid against the API. Reads nothing from
 * the database, so it works even before Supabase credentials are configured.
 */
export const meRouter = Router();

meRouter.get(
  "/me",
  asyncHandler(async (req: AuthedRequest, res: Response) => {
    ok(res, {
      id: requireUserId(req),
      email: req.userEmail ?? null,
      name: null,
    });
  }),
);
