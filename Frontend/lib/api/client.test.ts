import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

/**
 * Regression tests for H-01: a failed request must never surface a payload
 * value. `data` is `null` whenever `ok` is false, so consumers cannot crash on
 * a response that only *looks* like `T`.
 */

const mocks = vi.hoisted(() => ({ getSession: vi.fn() }));

vi.mock("@/lib/supabase/client", () => ({
  getSupabaseBrowser: () => ({ auth: { getSession: mocks.getSession } }),
}));

import { onUnauthorized } from "@/lib/auth-events";
import { apiGet, apiSend } from "./client";

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

describe("api client result contract", () => {
  beforeEach(() => {
    mocks.getSession.mockResolvedValue({
      data: { session: { access_token: "test-token" } },
    });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.clearAllMocks();
  });

  it("returns null data (never a fake payload) when the network fails", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockRejectedValue(new Error("ECONNREFUSED")),
    );

    const result = await apiGet<string[]>("/trades");

    expect(result.ok).toBe(false);
    expect(result.data).toBeNull();
    expect(result.configured).toBe(false);
    expect(result.error).toMatch(/unreachable/i);
  });

  it("returns null data when the API responds with an error envelope", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        jsonResponse({ ok: false, error: "Invalid or expired token." }, 401),
      ),
    );

    const result = await apiGet<string[]>("/trades");

    expect(result).toEqual({
      ok: false,
      data: null,
      configured: true,
      error: "Invalid or expired token.",
    });
  });

  it("returns the payload on success", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        jsonResponse({ ok: true, data: [{ id: "trade-1" }] }),
      ),
    );

    const result = await apiGet<{ id: string }[]>("/trades");

    expect(result.ok).toBe(true);
    expect(result.data).toEqual([{ id: "trade-1" }]);
    expect(result.error).toBeNull();
  });

  it("emits one unauthorized event on 401 and none for other failures", async () => {
    const listener = vi.fn();
    const unsubscribe = onUnauthorized(listener);

    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        jsonResponse({ ok: false, error: "Invalid or expired token." }, 401),
      ),
    );
    await apiGet("/trades");
    expect(listener).toHaveBeenCalledTimes(1);

    unsubscribe();
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        jsonResponse({ ok: false, error: "Internal server error." }, 500),
      ),
    );
    await apiGet("/trades");
    expect(listener).toHaveBeenCalledTimes(1);
  });

  it("sends mutating requests with the bearer token and JSON body", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      jsonResponse({ ok: true, data: { id: "goal-1" } }),
    );
    vi.stubGlobal("fetch", fetchMock);

    const result = await apiSend<{ id: string }>("/goals", "POST", {
      text: "Journal every day",
    });

    expect(result.ok).toBe(true);
    expect(fetchMock).toHaveBeenCalledWith(
      "/api/goals",
      expect.objectContaining({
        method: "POST",
        body: JSON.stringify({ text: "Journal every day" }),
        headers: expect.objectContaining({
          Authorization: "Bearer test-token",
        }),
      }),
    );
  });
});
