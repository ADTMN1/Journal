import type { Express } from "express";
import type { SupabaseClient } from "@supabase/supabase-js";
import jwt from "jsonwebtoken";
import request from "supertest";
import {
  afterAll,
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";

/**
 * Server-side authorization tests.
 *
 * These run the real Express stack (auth middleware, routes, validation,
 * error mapping) against an in-memory fake of the Supabase query builder. The
 * fake records the filters the routes apply, so these tests fail if a query
 * ever stops scoping by the verified JWT subject.
 */

type DbRow = Record<string, unknown>;
type DbFailure = { code?: string; message: string };
type QueryResult = { data: unknown; error: DbFailure | null };

class FakeQuery implements PromiseLike<QueryResult> {
  private filters: { column: string; value: unknown }[] = [];
  private operation: "select" | "insert" | "update" | "delete" = "select";
  private payload: DbRow | null = null;
  private mode: "single" | "maybe" | null = null;

  constructor(
    private readonly db: FakeDb,
    private readonly table: string,
  ) {}

  select(_columns?: string, _options?: unknown): this {
    return this;
  }

  eq(column: string, value: unknown): this {
    this.filters.push({ column, value });
    return this;
  }

  order(_column?: string, _options?: unknown): this {
    return this;
  }

  limit(_count?: number): this {
    return this;
  }

  insert(payload: DbRow): this {
    this.operation = "insert";
    this.payload = payload;
    return this;
  }

  update(payload: DbRow): this {
    this.operation = "update";
    this.payload = payload;
    return this;
  }

  delete(): this {
    this.operation = "delete";
    return this;
  }

  single(): this {
    this.mode = "single";
    return this;
  }

  maybeSingle(): this {
    this.mode = "maybe";
    return this;
  }

  then<TResult1 = QueryResult, TResult2 = never>(
    onfulfilled?: ((value: QueryResult) => TResult1 | PromiseLike<TResult1>) | null,
    onrejected?: ((reason: unknown) => TResult2 | PromiseLike<TResult2>) | null,
  ): Promise<TResult1 | TResult2> {
    return Promise.resolve(this.run()).then(onfulfilled, onrejected);
  }

  private matches(row: DbRow): boolean {
    return this.filters.every((filter) => row[filter.column] === filter.value);
  }

  private run(): QueryResult {
    if (this.db.failure) {
      const error = this.db.failure;
      this.db.failure = null;
      return { data: null, error };
    }

    const rows = this.db.tables[this.table] ?? [];

    if (this.operation === "insert") {
      const row: DbRow = {
        id: this.db.nextId(),
        created_at: new Date().toISOString(),
        ...this.payload,
      };
      rows.push(row);
      return { data: this.mode ? row : [row], error: null };
    }

    if (this.operation === "update") {
      const row = rows.find((candidate) => this.matches(candidate));
      if (!row) return { data: null, error: null };
      Object.assign(row, this.payload);
      return { data: row, error: null };
    }

    if (this.operation === "delete") {
      const index = rows.findIndex((candidate) => this.matches(candidate));
      if (index === -1) return { data: null, error: null };
      const [removed] = rows.splice(index, 1);
      return { data: removed, error: null };
    }

    const found = rows.filter((candidate) => this.matches(candidate));
    return { data: this.mode ? (found[0] ?? null) : found, error: null };
  }
}

class FakeDb {
  tables: Record<string, DbRow[]> = {
    trades: [],
    journal_entries: [],
    goals: [],
    profiles: [],
  };
  failure: DbFailure | null = null;
  private sequence = 0;

  nextId(): string {
    this.sequence += 1;
    return `generated-${this.sequence}`;
  }

  from(table: string): FakeQuery {
    return new FakeQuery(this, table);
  }
}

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
  };
}

describe("API authorization and error safety", () => {
  let app!: Express;
  let setAdmin!: (client: SupabaseClient | null) => void;
  let db: FakeDb;

  beforeAll(async () => {
    process.env.SUPABASE_JWT_SECRET = JWT_SECRET;
    // Dummy values only: the client is replaced by the in-memory fake below.
    process.env.SUPABASE_URL = "https://example.supabase.co";
    process.env.SUPABASE_SERVICE_ROLE_KEY = "test-service-role-key";
    vi.resetModules();
    // Import app and the client seam together so they share one module graph.
    const [appModule, dbModule] = await Promise.all([
      import("../app.js"),
      import("../db/supabase.js"),
    ]);
    app = appModule.createApp();
    setAdmin = dbModule.setAdmin;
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
    db = new FakeDb();
    db.tables.trades = [
      tradeRow("aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa", USER_A),
      tradeRow("bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb", USER_B, "user B private notes"),
    ];
    setAdmin(db as unknown as SupabaseClient);
  });

  it("lists only the caller's trades", async () => {
    const res = await request(app)
      .get("/api/trades")
      .set("Authorization", bearer(USER_A));

    expect(res.status).toBe(200);
    expect(res.body.data).toHaveLength(1);
    expect(res.body.data[0].id).toBe("aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa");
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
    const stored = db.tables.trades.find((row) => row.id === "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb");
    expect(stored?.notes).toBe("user B private notes");
  });

  it("cannot delete another user's trade", async () => {
    const res = await request(app)
      .delete("/api/trades/bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb")
      .set("Authorization", bearer(USER_A));

    expect(res.status).toBe(404);
    expect(db.tables.trades.some((row) => row.id === "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb")).toBe(true);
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
    expect(db.tables.journal_entries).toHaveLength(0);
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
    expect(db.tables.journal_entries).toHaveLength(1);
  });

  it("returns a safe status and message for database failures", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    db.failure = {
      code: "23505",
      message:
        'duplicate key value violates unique constraint "journal_entries_pkey" on table public.journal_entries',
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
  });
});
