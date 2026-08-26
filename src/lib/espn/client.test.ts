import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { espnFetch } from "./client";

describe("espnFetch", () => {
  const originalFetch = global.fetch;

  beforeEach(() => {
    process.env.ESPN_SWID = "{TEST-SWID}";
    process.env.ESPN_S2 = "test-s2-value";
  });

  afterEach(() => {
    global.fetch = originalFetch;
    delete process.env.ESPN_SWID;
    delete process.env.ESPN_S2;
  });

  it("throws when credentials are missing", async () => {
    delete process.env.ESPN_SWID;

    await expect(
      espnFetch("123", 2026, { view: ["mSettings"] }),
    ).rejects.toThrow("Missing ESPN_SWID or ESPN_S2");
  });

  it("sends cookie auth header and requested views", async () => {
    const mockFetch = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ ok: true }),
    });
    global.fetch = mockFetch as unknown as typeof fetch;

    const result = await espnFetch("123", 2026, {
      view: ["mSettings", "mTeam"],
    });

    expect(result).toEqual({ ok: true });
    const [url, init] = mockFetch.mock.calls[0];
    expect(url).toContain("/seasons/2026/segments/0/leagues/123");
    expect(url).toContain("view=mSettings");
    expect(url).toContain("view=mTeam");
    expect((init.headers as Record<string, string>).Cookie).toBe(
      "SWID={TEST-SWID}; espn_s2=test-s2-value",
    );
  });

  it("throws with status text on non-ok response", async () => {
    global.fetch = vi.fn().mockResolvedValue({
      ok: false,
      status: 401,
      statusText: "Unauthorized",
    }) as unknown as typeof fetch;

    await expect(
      espnFetch("123", 2026, { view: ["mSettings"] }),
    ).rejects.toThrow("401");
  });
});
