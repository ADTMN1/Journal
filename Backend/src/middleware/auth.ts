import type { NextFunction, Request, Response } from "express";
import jwt from "jsonwebtoken";
import { createPublicKey } from "node:crypto";
import { config } from "../config";

interface SigningKeyJwk {
  kid?: string;
  kty?: string;
  crv?: string;
  x?: string;
  y?: string;
  [key: string]: unknown;
}

/**
 * Request carrying the verified Supabase user id.
 *
 * The user id comes ONLY from a cryptographically verified JWT — never from
 * a header, query param or body — so a caller can never access another user's
 * data by tampering.
 *
 * Supabase projects sign access tokens either with the legacy shared
 * `SUPABASE_JWT_SECRET` (HS256) or — on projects using the new asymmetric
 * signing keys (sb_publishable_/sb_secret_ API keys) — with ES256 keys
 * published at `${SUPABASE_URL}/auth/v1/.well-known/jwks.json`. Both are
 * supported here; which one applies is decided by the token's own header.
 */
export interface AuthedRequest extends Request {
  userId?: string;
  userEmail?: string | null;
}

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

interface AccessTokenPayload {
  sub?: string;
  aud?: string | string[];
  iss?: string;
  role?: string;
  email?: string;
}

interface DecodedHeader {
  alg?: string;
  kid?: string;
}

function audienceIncludes(
  aud: string | string[] | undefined,
  expected: string,
): boolean {
  if (Array.isArray(aud)) return aud.includes(expected);
  return aud === expected;
}

function expectedIssuer(): string | null {
  if (!config.supabaseUrl) return null;
  return `${config.supabaseUrl.replace(/\/+$/, "")}/auth/v1`;
}

/* ------------------------------------------------------------------ JWKS -- */

let jwksUrlOverride: string | null | undefined;
let jwksCache: { keys: SigningKeyJwk[]; fetchedAt: number } | null = null;
const JWKS_TTL_MS = 10 * 60 * 1000;

/** Test hook: point JWKS resolution at a local server (null disables). */
export function setJwksOverride(url: string | null | undefined): void {
  jwksUrlOverride = url;
  jwksCache = null;
}

function jwksUrl(): string {
  if (jwksUrlOverride !== undefined) return jwksUrlOverride ?? "";
  const issuer = expectedIssuer();
  return issuer ? `${issuer}/.well-known/jwks.json` : "";
}

async function fetchJwks(): Promise<SigningKeyJwk[]> {
  const url = jwksUrl();
  if (!url) throw new Error("no JWKS URL");
  const res = await fetch(url, { signal: AbortSignal.timeout(5000) });
  if (!res.ok) throw new Error(`JWKS fetch failed (${res.status})`);
  const body = (await res.json()) as { keys?: SigningKeyJwk[] };
  if (!Array.isArray(body.keys) || body.keys.length === 0) {
    throw new Error("JWKS response has no keys");
  }
  return body.keys;
}

/** Fetch the signing key for `kid`, bypassing the cache once on a miss. */
async function getSigningKey(kid: string): Promise<SigningKeyJwk> {
  let keys = jwksCache;
  if (!keys || Date.now() - keys.fetchedAt > JWKS_TTL_MS) {
    keys = { keys: await fetchJwks(), fetchedAt: Date.now() };
    jwksCache = keys;
  }

  let match = keys.keys.find((k) => k.kid === kid);
  if (!match) {
    // Signing keys rotate; a kid we have never seen may simply be newer than
    // our cache. Refresh once before giving up.
    keys = { keys: await fetchJwks(), fetchedAt: Date.now() };
    jwksCache = keys;
    match = keys.keys.find((k) => k.kid === kid);
  }

  if (!match) throw new Error("signing key not found in JWKS");
  return match;
}
/* -------------------------------------------------------------- verifier -- */

function respond401(res: Response, message = "Invalid or expired token."): void {
  res.status(401).json({ ok: false, error: message });
}

async function verifyToken(
  token: string,
): Promise<AccessTokenPayload | null> {
  const decoded = jwt.decode(token, { complete: true });
  if (!decoded) return null;

  const header = decoded.header as DecodedHeader;
  const issuer = expectedIssuer();

  try {
    let payload: AccessTokenPayload | null = null;

    if (header.alg === "ES256") {
      if (!header.kid) return null;
      const jwk = await getSigningKey(header.kid);
      payload = jwt.verify(
        token,
        createPublicKey({ key: jwk, format: "jwk" }),
        { algorithms: ["ES256"] },
      ) as AccessTokenPayload;
    } else {
      // HS256 — the legacy shared-secret path. An explicit algorithm check
      // prevents the "none" and algorithm-confusion attacks.
      if (!config.jwtSecret) return null;
      payload = jwt.verify(token, config.jwtSecret, {
        algorithms: ["HS256"],
      }) as AccessTokenPayload;
    }

    if (!payload) return null;

    if (!audienceIncludes(payload.aud, "authenticated")) return null;

    // Issuer validation: a signed token claiming a *different* issuer is
    // rejected even if the signature is otherwise plausible. Legacy tokens
    // without an iss claim are still accepted.
    if (issuer && payload.iss && payload.iss !== issuer) return null;

    return payload;
  } catch {
    return null;
  }
}

/** Verifies the Bearer access token and attaches `userId`. */
export function authenticate(
  req: AuthedRequest,
  res: Response,
  next: NextFunction,
): void {
  const header = req.headers.authorization;
  if (!header || !header.startsWith("Bearer ")) {
    res.status(401).json({ ok: false, error: "Missing bearer token." });
    return;
  }

  const token = header.slice("Bearer ".length).trim();

  void verifyToken(token)
    .then((payload) => {
      if (!payload) {
        respond401(res);
        return;
      }
      if (!payload.sub || !UUID_RE.test(payload.sub)) {
        respond401(res, "Token has no valid subject.");
        return;
      }
      req.userId = payload.sub;
      req.userEmail = typeof payload.email === "string" ? payload.email : null;
      next();
    })
    .catch(() => {
      // Configuration problems (unreachable JWKS, no secret) must not be
      // described to callers.
      console.error("[auth] token verification failed unexpectedly");
      respond401(res);
    });
}

/** Reads the authenticated id, throwing if the middleware was bypassed. */
export function requireUserId(req: AuthedRequest): string {
  if (!req.userId) {
    throw new Error("requireUserId called without authenticate()");
  }
  return req.userId;
}
