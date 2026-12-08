import { HttpError } from "./http";

/**
 * Translates a Postgres error into a safe HTTP error.
 *
 * The raw driver message can contain table names, column names and constraint
 * definitions, so it is logged server-side (for operators) and never sent to
 * the client. Known constraint violations are mapped to the correct 4xx status
 * instead of being reported as a generic 500. HttpError instances (e.g. 503
 * when the database is unconfigured) are passed through unchanged.
 */

interface PostgresLikeError {
  code?: unknown;
  message?: unknown;
  details?: unknown;
  hint?: unknown;
}

const SAFE_ERRORS: Record<string, { status: number; message: string }> = {
  // Postgres integrity / data errors
  "23505": { status: 409, message: "That record already exists." },
  "23503": { status: 400, message: "A referenced record was not found." },
  "23502": { status: 422, message: "A required value is missing." },
  "23514": { status: 422, message: "The submitted values are not allowed." },
  "22003": { status: 422, message: "A numeric value is out of range." },
  "22P02": { status: 400, message: "An identifier is not valid." },
  // PostgREST
  PGRST116: { status: 404, message: "Record not found." },
};

export function dbError(error: unknown, operation: string): HttpError {
  // Pass through HttpErrors unchanged (e.g. 503 when DB is unconfigured).
  if (error instanceof HttpError) return error;

  const err = (error ?? {}) as PostgresLikeError;
  const code = typeof err.code === "string" ? err.code : undefined;
  const rawMessage = typeof err.message === "string" ? err.message : undefined;

  console.error(`[db] ${operation} failed`, { code, message: rawMessage });

  const mapped = code ? SAFE_ERRORS[code] : undefined;
  if (mapped) return new HttpError(mapped.status, mapped.message);

  return new HttpError(500, "A database operation failed. Please try again.");
}
