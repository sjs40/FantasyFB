import { describe, expect, it } from "vitest";
import { cleanAdp, findSentinelAdpFloor } from "./adp";

describe("findSentinelAdpFloor", () => {
  it("returns null for an empty pool", () => {
    expect(findSentinelAdpFloor([])).toBeNull();
  });

  it("returns null when draft positions are genuinely spread out", () => {
    const spread = Array.from({ length: 200 }, (_, i) => i + 1);
    expect(findSentinelAdpFloor(spread)).toBeNull();
  });

  it("detects the packed band ESPN uses for undrafted players", () => {
    // 40 real draft positions, then 160 crammed just under 170.
    const real = Array.from({ length: 40 }, (_, i) => i + 1);
    const sentinel = Array.from({ length: 160 }, (_, i) => 170 - i * 0.01);
    const floor = findSentinelAdpFloor([...real, ...sentinel]);
    expect(floor).not.toBeNull();
    expect(floor!).toBeGreaterThan(160);
    expect(floor!).toBeLessThan(170);
  });

  it("ignores zero and negative values", () => {
    expect(findSentinelAdpFloor([0, -1, Number.NaN])).toBeNull();
  });

  it("leaves a small pool alone rather than guessing", () => {
    // In a handful of players the top band clears 15% by chance, so the test
    // is meaningless and must not fire.
    expect(findSentinelAdpFloor([1, 2, 3, 4, 5, 6, 7, 8])).toBeNull();
  });

  it("still detects a sentinel once the pool is large enough", () => {
    const real = Array.from({ length: 60 }, (_, i) => i + 1);
    const sentinel = Array.from({ length: 60 }, (_, i) => 170 - i * 0.01);
    expect(findSentinelAdpFloor([...real, ...sentinel])).not.toBeNull();
  });
});

describe("cleanAdp", () => {
  it("passes a real draft position through", () => {
    expect(cleanAdp(12.5, 162)).toBe(12.5);
  });

  it("rejects a value inside the sentinel band", () => {
    expect(cleanAdp(169.9, 162)).toBeNull();
    expect(cleanAdp(162, 162)).toBeNull();
  });

  it("keeps everything when no sentinel band was found", () => {
    expect(cleanAdp(169.9, null)).toBe(169.9);
  });

  it("rejects missing or nonsensical values", () => {
    expect(cleanAdp(null, null)).toBeNull();
    expect(cleanAdp(0, null)).toBeNull();
    expect(cleanAdp(-5, null)).toBeNull();
    expect(cleanAdp(Number.NaN, null)).toBeNull();
  });
});
