import { describe, expect, it, vi, beforeAll, afterAll, beforeEach } from "vitest";
import request from "supertest";
import type { Server } from "node:http";
import { createServer } from "node:http";
import { generateKeyPairSync } from "node:crypto";
import { setAdmin } from "./db/supabase";
import { resetHealthCache } from "./routes/health.routes";
import { createApp } from "./app.js";

/** Loaded fresh inside beforeAll so it targets the same module instance as the app. */
let setJwksOverride: (url: string | null) => void;

const USER_ID = "11111111-1111-1111-1111-111111111111";
const JWT_SECRET = "test-secret-super-long-for-hs256-1234567890123456";

function signToken(
  sub: string,
  aud = "authenticated",
  overrides: Record<string, unknown> = {},
  signOverrides: Record<string, unknown> = {},
): string {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const jwt = require("jsonwebtoken");
  return jwt.sign(
    { sub, aud, ...overrides },
    JWT_SECRET,
    { algorithm: "HS256", expiresIn: "1h", ...signOverrides },
  );
}

const validToken = signToken(USER_ID);
const invalidToken = signToken("not-a-uuid");
const noAudToken = signToken(USER_ID, "anon");

describe("API server", () => {
  let app: ReturnType<typeof createApp>;

  beforeAll(async () => {
    // Controlled values: the real project must not leak into test expectations.
    process.env.SUPABASE_JWT_SECRET = JWT_SECRET;
    process.env.SUPABASE_URL = "https://test-project.supabase.co";
    process.env.SUPABASE_SERVICE_ROLE_KEY = "";
    // Ensure DATABASE_URL is unset so /ready reports "not_configured" and
    // routes throw 503 instead of attempting a real connection.
    delete process.env.DATABASE_URL;
    vi.resetModules();
    const mod = await import("./app.js");
    const authMod = await import("./middleware/auth.js");
    setJwksOverride = authMod.setJwksOverride;
    app = mod.createApp();
  });

  afterAll(() => {
    delete process.env.SUPABASE_JWT_SECRET;
    vi.resetModules();
  });

  beforeEach(() => {
    setAdmin(null);
    resetHealthCache();
  });

  it("GET /health is a liveness probe that works without auth or a database", async () => {
    const res = await request(app).get("/health");
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ ok: true, data: { status: "ok" } });
  });

  it("GET /api/health is publicly reachable through the proxied API prefix", async () => {
    const res = await request(app).get("/api/health");
    expect(res.status).toBe(200);
    expect(res.body.data.status).toBe("ok");
  });

  it("GET /ready reports 503 until the database is reachable", async () => {
    const res = await request(app).get("/ready");
    expect(res.status).toBe(503);
    expect(res.body.ok).toBe(false);
    expect(res.body.data.database).toBe("not_configured");
  });

  it("sets security headers, rate-limit headers and no framework header", async () => {
    const res = await request(app).get("/health");
    expect(res.headers["x-content-type-options"]).toBe("nosniff");
    expect(res.headers["x-frame-options"]).toBeDefined();
    expect(res.headers["ratelimit"]).toBeDefined();
    expect(res.headers["x-powered-by"]).toBeUndefined();
  });

  it("allows the configured dev origin and omits CORS for unknown origins", async () => {
    const allowed = await request(app)
      .get("/health")
      .set("Origin", "http://localhost:3000");
    expect(allowed.headers["access-control-allow-origin"]).toBe(
      "http://localhost:3000",
    );

    const denied = await request(app)
      .get("/health")
      .set("Origin", "https://attacker.example");
    expect(denied.headers["access-control-allow-origin"]).toBeUndefined();
  });

  it("GET /api/me requires a valid bearer token", async () => {
    // no token
    const res1 = await request(app).get("/api/me");
    expect(res1.status).toBe(401);

    // invalid token (malformed UUID sub)
    const res2 = await request(app).get("/api/me").set("Authorization", `Bearer ${invalidToken}`);
    expect(res2.status).toBe(401);

    // wrong audience
    const res3 = await request(app).get("/api/me").set("Authorization", `Bearer ${noAudToken}`);
    expect(res3.status).toBe(401);

    // valid token -> 200 with user id (no supabase needed for /me)
    const res4 = await request(app).get("/api/me").set("Authorization", `Bearer ${validToken}`);
    expect(res4.status).toBe(200);
    expect(res4.body.ok).toBe(true);
    expect(res4.body.data.id).toBe(USER_ID);
  });

  it("GET /api/trades requires auth and returns 503 when supabase unconfigured", async () => {
    const res = await request(app).get("/api/trades").set("Authorization", `Bearer ${validToken}`);
    expect(res.status).toBe(503);
    expect(res.body.ok).toBe(false);
    expect(res.body.error).toMatch(/not configured/);
  });

  it("POST /api/trades validates body and returns 422 on bad input", async () => {
    const res = await request(app)
      .post("/api/trades")
      .set("Authorization", `Bearer ${validToken}`)
      .send({ symbol: "", side: "Buy", entryPrice: -1, quantity: 0 });
    expect(res.status).toBe(422);
    expect(res.body.ok).toBe(false);
    expect(res.body.error).toBe("Validation failed.");
    expect(res.body.details).toBeDefined();
  });

  it("rejects expired, tampered and issuer-mismatched tokens regardless of payload validity", async () => {
    const expired = signToken(USER_ID, "authenticated", {}, { expiresIn: -60 });
    const resExpired = await request(app)
      .get("/api/me")
      .set("Authorization", `Bearer ${expired}`);
    expect(resExpired.status).toBe(401);
    expect(resExpired.body.error).toMatch(/Invalid or expired/);

    // Flip the last character of the signature → invalid signature.
    const corrupt = validToken.slice(0, -1) + (validToken.endsWith("A") ? "B" : "A");
    const resTampered = await request(app)
      .get("/api/me")
      .set("Authorization", `Bearer ${corrupt}`);
    expect(resTampered.status).toBe(401);

    // A token signed by the same secret but minted for a different issuer.
    const foreignIssuer = signToken(USER_ID, "authenticated", {
      iss: "https://other-project.supabase.co/auth/v1",
    });
    // Only behaves as a real mismatch when the server knows its own project.
    if (process.env.SUPABASE_URL) {
      const resForeign = await request(app)
        .get("/api/me")
        .set("Authorization", `Bearer ${foreignIssuer}`);
      expect(resForeign.status).toBe(401);

      // And an issuer matching the configured project is accepted.
      const ownIssuer = signToken(USER_ID, "authenticated", {
        iss: `${process.env.SUPABASE_URL.replace(/\/+$/, "")}/auth/v1`,
      });
      const resOwn = await request(app)
        .get("/api/me")
        .set("Authorization", `Bearer ${ownIssuer}`);
      expect(resOwn.status).toBe(200);
    }
  });

  it("accepts ES256 tokens signed with keys published in the project JWKS", async () => {
    if (!process.env.SUPABASE_URL) return; // issuer validation needs the URL

    const { privateKey, publicKey } = generateKeyPairSync("ec", {
      namedCurve: "prime256v1",
    });
    const kid = "test-es256-key";
    const jwk = {
      ...(publicKey.export({ format: "jwk" }) as Record<string, string>),
      kid,
      alg: "ES256",
      use: "sig",
    };

    const jwksServer: Server = createServer((_req, res) => {
      res.setHeader("Content-Type", "application/json");
      res.end(JSON.stringify({ keys: [jwk] }));
    });
    await new Promise<void>((resolve) => jwksServer.listen(0, "127.0.0.1", resolve));
    const port = (jwksServer.address() as { port: number }).port;
    setJwksOverride(`http://127.0.0.1:${port}/jwks.json`);

    try {
      const jwt = require("jsonwebtoken");
      const esToken = jwt.sign(
        {
          sub: USER_ID,
          aud: "authenticated",
          iss: `${process.env.SUPABASE_URL.replace(/\/+$/, "")}/auth/v1`,
        },
        privateKey.export({ format: "pem", type: "pkcs8" }) as string,
        { algorithm: "ES256", keyid: kid },
      );

      const res = await request(app)
        .get("/api/me")
        .set("Authorization", `Bearer ${esToken}`);
      expect(res.status).toBe(200);
      expect(res.body.data.id).toBe(USER_ID);

      // A token signed by a key NOT published in the JWKS must not pass.
      const { privateKey: other } = generateKeyPairSync("ec", {
        namedCurve: "prime256v1",
      });
      const stranger = jwt.sign(
        {
          sub: USER_ID,
          aud: "authenticated",
          iss: `${process.env.SUPABASE_URL.replace(/\/+$/, "")}/auth/v1`,
        },
        other.export({ format: "pem", type: "pkcs8" }) as string,
        { algorithm: "ES256", keyid: kid },
      );
      const resStranger = await request(app)
        .get("/api/me")
        .set("Authorization", `Bearer ${stranger}`);
      expect(resStranger.status).toBe(401);
    } finally {
      setJwksOverride(null);
      jwksServer.close();
    }
  });

  it("unknown routes return 404 (outside /api) or 401 (inside /api without token)", async () => {
    // non-api path hits 404 directly
    const res1 = await request(app).get("/does-not-exist");
    expect(res1.status).toBe(404);
    expect(res1.body.ok).toBe(false);
    expect(res1.body.error).toMatch(/Not found/);

    // /api path requires auth first
    const res2 = await request(app).get("/api/does-not-exist");
    expect(res2.status).toBe(401);
  });
});