import type { Express } from "express";
import jwt from "jsonwebtoken";
import request from "supertest";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

/**
 * Server-side authorization tests.
 *
 * These run the real Express stack (auth middleware, routes, validation,
 * error mapping) against an in-memory fake of the pg query executor. The fake
 * records the parameterized SQL and values the routes apply, so these tests
 * fail if a query ever stops scoping by the verified JWT subject.
 */

type DbRow = Record<string, unknown>;

const JWT_SECRET = "authorization-test-secret-1234567890123456789012";
const USER_A = "11111111-1111-1111-1111-111111111111";
const USER_B = "22222222-2222-2222-2222-222222222222";

function bearer(userId: string): string {
  const token = jwt.sign({ sub: userId, aud: "authenticated" }, JWT_SECRET, {
    algorithm: "HS256",
    expiresIn: "1h",
  });
  return `Bearer ${token}`;
}

function tradeRow(id: string, userId: string, notes: string | null = null): DbRow {
  return {
    id,
    user_id: userId,
    symbol: "EURUSD",
    side: "Buy",
    asset_class: "forex",
    entry_price: "1.1000",
    exit_price: "1.1010",
    quantity: "1",
    contract_size: null,
    fees: "0",
    closed_fraction: "1",
    opened_at: "2026-10-01T00:00:00Z",
    closed_at: "2026-10-01T12:00:00Z",
    pnl: "100",
    result: "Win",
    setup: null,
    market_condition: null,
    session: null,
    mood: null,
    notes,
    strategy: null,
    created_at: "2026-10-01T00:00:00Z",
  };
}

/** Minimal in-memory pg-style query fake. Supports the SELECT/INSERT/UPDATE/
 *  DELETE patterns used by the routes, with WHERE filtering on user_id. */
class FakeDbExecutor {
  tables: Record<string, DbRow[]> = {
    trades: [],
    journal_entries: [],
    goals: [],
    profiles: [],
  };
  private sequence = 0;
  /** Records every (sql, values) pair for assertions. */
  calls: { sql: string; values: unknown[] }[] = [];

  nextId(): string {
    this.sequence += 1;
    return `generated-${this.sequence}`;
  }

  async query(
    text: string,
    values: unknown[] = [],
  ): Promise<{ rows: DbRow[]; rowCount: number }> {
    this.calls.push({ sql: text, values });
    const lower = text.trim().toLowerCase();

    const tableMatch = lower.match(/(?:from|into|update|delete from)\s+public\.(\w+)/);
    if (!tableMatch) return { rows: [], rowCount: 0 };
    const table = tableMatch[1];
    const rows = this.tables[table] ?? [];

    if (lower.startsWith("select")) {
      let filtered = [...rows];
      const whereMatch = lower.match(/where\s+(.+?)(?:order|limit|returning|$)/);
      if (whereMatch) {
        const conditions = whereMatch[1].split(" and ");
        for (const cond of conditions) {
          const eqMatch = cond.trim().match(/(\w+)\s*=\s*\$(\d+)/);
          if (eqMatch) {
            const column = eqMatch[1];
            const paramIndex = Number(eqMatch[2]) - 1;
            const paramValue = values[paramIndex];
            filtered = filtered.filter((row) => row[column] === paramValue);
          }
        }
      }
      const limitMatch = lower.match(/limit\s+(\d+)/);
      if (limitMatch) {
        filtered = filtered.slice(0, Number(limitMatch[1]));
      }
      return { rows: filtered, rowCount: filtered.length };
    }

    if (lower.startsWith("insert")) {
      const row: DbRow = {
        id: this.nextId(),
        created_at: new Date().toISOString(),
      };
      const colMatch = lower.match(/insert into public\.\w+\s*\(([^)]+)\)/);
      if (colMatch) {
        const columns = colMatch[1].split(",").map((c) => c.trim());
        for (let i = 0; i < columns.length; i++) {
          row[columns[i]] = values[i] ?? null;
        }
      }
      rows.push(row);
      return { rows: [row], rowCount: 1 };
    }

    if (lower.startsWith("update")) {
      const whereMatch = lower.match(/where\s+(.+?)(?:returning|$)/);
      let target: DbRow | undefined;
      if (whereMatch) {
        const conditions = whereMatch[1].split(" and ");
        target = rows.find((row) =>
          conditions.every((cond) => {
            const eqMatch = cond.trim().match(/(\w+)\s*=\s*\$(\d+)/);
            if (!eqMatch) return true;
            const column = eqMatch[1];
            const paramIndex = Number(eqMatch[2]) - 1;
            return row[column] === values[paramIndex];
          }),
        );
      }
      if (!target) return { rows: [], rowCount: 0 };
      return { rows: [target], rowCount: 1 };
    }

    if (lower.startsWith("delete")) {
      const whereMatch = lower.match(/where\s+(.+?)(?:returning|$)/);
      let index = -1;
      if (whereMatch) {
        const conditions = whereMatch[1].split(" and ");
        index = rows.findIndex((row) =>
          conditions.every((cond) => {
            const eqMatch = cond.trim().match(/(\w+)\s*=\s*\$(\d+)/);
            if (!eqMatch) return true;
            const column = eqMatch[1];
            const paramIndex = Number(eqMatch[2]) - 1;
            return row[column] === values[paramIndex];
          }),
        );
      }
      if (index === -1) return { rows: [], rowCount: 0 };
      const [removed] = rows.splice(index, 1);
      return { rows: [removed], rowCount: 1 };
    }

    return { rows: [], rowCount: 0 };
  }
}

/** Hoisted mocks so vi.mock can reference them at module load time. */
const mockRequireDb = vi.hoisted(() => vi.fn());
const mockQuery = vi.hoisted(() => vi.fn());
const mockCheckDatabase = vi.hoisted(() => vi.fn());
const mockClosePool = vi.hoisted(() => vi.fn());
const mockIsDatabaseConfigured = vi.hoisted(() => vi.fn());

vi.mock("../db/pool", () => ({
  requireDb: mockRequireDb,
  query: mockQuery,
  checkDatabase: mockCheckDatabase,
  closePool: mockClosePool,
  isDatabaseConfigured: mockIsDatabaseConfigured,
  setPoolForTests: vi.fn(),
}));

describe("API authorization and error safety", () => {
  let app!: Express;
  let fakeDb: FakeDbExecutor;

  beforeAll(async () => {
    process.env.SUPABASE_JWT_SECRET = JWT_SECRET;
    process.env.SUPABASE_URL = "https://example.supabase.co";
    process.env.SUPABASE_SERVICE_ROLE_KEY = "test-service-role-key";
    delete process.env.DATABASE_URL;

    vi.resetModules();

    mockRequireDb.mockImplementation(() => fakeDb!);
    mockQuery.mockImplementation((_text: string, _values: unknown[]) => fakeDb!.query(_text, _values));
    mockCheckDatabase.mockResolvedValue("not_configured");

    const appModule = await import("../app.js");
    app = appModule.createApp();
  });

  afterAll(() => {
    delete process.env.SUPABASE_JWT_SECRET;
    delete process.env.SUPABASE_URL;
    delete process.env.SUPABASE_SERVICE_ROLE_KEY;
    vi.resetModules();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  beforeEach(() => {
    fakeDb = new FakeDbExecutor();
    fakeDb.tables.trades = [
      tradeRow("aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa", USER_A),
      tradeRow("bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb", USER_B, "user B private notes"),
    ];
    mockRequireDb.mockReturnValue(fakeDb);
  });

  it("lists only the caller's trades", async () => {
    const res = await request(app)
      .get("/api/trades")
      .set("Authorization", bearer(USER_A));

    expect(res.status).toBe(200);
    expect(res.body.data).toHaveLength(1);
    expect(res.body.data[0].id).toBe("aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa");

    const selectCalls = fakeDb.calls.filter((c) => c.sql.toLowerCase().startsWith("select"));
    expect(selectCalls.length).toBeGreaterThan(0);
    expect(selectCalls[0].values).toContain(USER_A);
  });

  it("cannot read another user's trade", async () => {
    const res = await request(app)
      .get("/api/trades/bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb")
      .set("Authorization", bearer(USER_A));

    expect(res.status).toBe(404);
  });

  it("cannot update another user's trade", async () => {
    const res = await request(app)
      .patch("/api/trades/bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb")
      .set("Authorization", bearer(USER_A))
      .send({ notes: "hijacked" });

    expect(res.status).toBe(404);
    const stored = fakeDb.tables.trades.find((row) => row.id === "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb");
    expect(stored?.notes).toBe("user B private notes");
  });

  it("cannot delete another user's trade", async () => {
    const res = await request(app)
      .delete("/api/trades/bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb")
      .set("Authorization", bearer(USER_A));

    expect(res.status).toBe(404);
    expect(fakeDb.tables.trades.some((row) => row.id === "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb")).toBe(true);
  });

  it("rejects linking a journal entry to another user's trade", async () => {
    const res = await request(app)
      .post("/api/journal")
      .set("Authorization", bearer(USER_A))
      .send({
        tradeId: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb",
        date: "2026-10-02T00:00:00Z",
        symbol: "EURUSD",
      });

    expect(res.status).toBe(400);
    expect(res.body.error).toMatch(/linked trade/i);
    expect(fakeDb.tables.journal_entries).toHaveLength(0);
  });

  it("accepts a journal entry linked to the caller's own trade", async () => {
    const res = await request(app)
      .post("/api/journal")
      .set("Authorization", bearer(USER_A))
      .send({
        tradeId: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
        date: "2026-10-02T00:00:00Z",
        symbol: "EURUSD",
      });

    expect(res.status).toBe(201);
    expect(fakeDb.tables.journal_entries).toHaveLength(1);
  });

  it("returns a safe status and message for database failures", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    const originalQuery = fakeDb.query.bind(fakeDb);
    fakeDb.query = async () => {
      throw { code: "23505", message: 'duplicate key value violates unique constraint "journal_entries_pkey"' };
    };

    const res = await request(app)
      .post("/api/journal")
      .set("Authorization", bearer(USER_A))
      .send({ date: "2026-10-02T00:00:00Z", symbol: "EURUSD" });

    expect(res.status).toBe(409);
    expect(res.body).toEqual({
      ok: false,
      error: "That record already exists.",
    });
    expect(JSON.stringify(res.body)).not.toContain("journal_entries_pkey");
    expect(log).toHaveBeenCalled();

    fakeDb.query = originalQuery;
  });

  it("every insert query scopes by user_id from the JWT", async () => {
    await request(app)
      .post("/api/trades")
      .set("Authorization", bearer(USER_A))
      .send({
        symbol: "GBPUSD",
        side: "Sell",
        assetClass: "forex",
        entryPrice: 1.25,
        exitPrice: 1.24,
        quantity: 1,
        openedAt: "2026-10-02T00:00:00Z",
        closedAt: "2026-10-02T12:00:00Z",
      });

    const insertCalls = fakeDb.calls.filter((c) => c.sql.toLowerCase().startsWith("insert"));
    expect(insertCalls.length).toBeGreaterThan(0);
    expect(insertCalls[0].values[0]).toBe(USER_A);
  });
});
