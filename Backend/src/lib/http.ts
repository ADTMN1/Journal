import type { NextFunction, Request, RequestHandler, Response } from "express";

/**
 * An error with an HTTP status. Thrown inside route handlers and turned into a
 * JSON response by the error middleware.
 */
export class HttpError extends Error {
  constructor(
    public readonly status: number,
    message: string,
    public readonly details?: unknown,
  ) {
    super(message);
    this.name = "HttpError";
  }
}

/** The success envelope shared by every endpoint. */
export function ok<T>(res: Response, data: T, status = 200): void {
  res.status(status).json({ ok: true, data });
}

/** The failure envelope shared by every endpoint. */
export function fail(res: Response, error: string, status = 400): void {
  res.status(status).json({ ok: false, error });
}

/** Wraps an async handler so rejected promises reach the error middleware. */
export function asyncHandler(handler: RequestHandler): RequestHandler {
  return (req: Request, res: Response, next: NextFunction) => {
    Promise.resolve(handler(req, res, next)).catch(next);
  };
}
