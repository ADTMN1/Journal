import type { NextFunction, Request, Response } from "express";
import { ZodError } from "zod";
import { HttpError } from "../lib/http";

/** 404 handler for unmatched routes. */
export function notFound(req: Request, res: Response): void {
  res.status(404).json({ ok: false, error: `Not found: ${req.method} ${req.path}` });
}

/**
 * Central error handler. Zod validation errors become 422 with field details;
 * anything else becomes a 500 without leaking internals to the client.
 */
export function errorHandler(
  error: unknown,
  _req: Request,
  res: Response,
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  _next: NextFunction,
): void {
  if (error instanceof ZodError) {
    res.status(422).json({
      ok: false,
      error: "Validation failed.",
      details: error.issues.map((issue) => ({
        path: issue.path.join("."),
        message: issue.message,
      })),
    });
    return;
  }

  if (error instanceof HttpError) {
    res.status(error.status).json({
      ok: false,
      error: error.message,
      ...(error.details ? { details: error.details } : {}),
    });
    return;
  }

  const message = error instanceof Error ? error.message : "Unexpected error.";
  console.error("[api] unhandled error:", message);
  res.status(500).json({ ok: false, error: "Internal server error." });
}
