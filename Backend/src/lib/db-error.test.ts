import { afterEach, describe, expect, it, vi } from "vitest";
import { dbError } from "./db-error";

afterEach(() => {
  vi.restoreAllMocks();
});

describe("dbError", () => {
  it("maps unique violations to 409 without leaking the raw message", () => {
    vi.spyOn(console, "error").mockImplementation(() => {});

    const error = dbError(
      {
        code: "23505",
        message:
          'duplicate key value violates unique constraint "trades_pkey" on table public.trades',
      },
      "trades.insert",
    );

    expect(error.status).toBe(409);
    expect(error.message).toBe("That record already exists.");
    expect(error.message).not.toMatch(/trades_pkey|duplicate key/i);
  });

  it("maps foreign-key and check violations to 4xx", () => {
    vi.spyOn(console, "error").mockImplementation(() => {});

    expect(dbError({ code: "23503", message: "fk" }, "op").status).toBe(400);
    expect(dbError({ code: "23514", message: "check" }, "op").status).toBe(422);
  });

  it("returns a generic 500 for unknown failures and logs the detail", () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});

    const error = dbError(
      { message: 'relation "internal_secret_table" does not exist' },
      "trades.list",
    );

    expect(error.status).toBe(500);
    expect(error.message).toBe(
      "A database operation failed. Please try again.",
    );
    expect(error.message).not.toContain("internal_secret_table");
    expect(log).toHaveBeenCalled();
  });
});
