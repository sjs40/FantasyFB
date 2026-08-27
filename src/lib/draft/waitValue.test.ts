import { describe, expect, it } from "vitest";
import { classifyUrgency, expectedBestVorp } from "./waitValue";

describe("expectedBestVorp", () => {
  it("returns 0 for an empty pool", () => {
    expect(expectedBestVorp([])).toBe(0);
  });

  it("returns the player's vorp when survival is certain", () => {
    expect(expectedBestVorp([{ vorp: 40, survival: 1 }])).toBeCloseTo(40, 6);
  });

  it("weights by survival when only one candidate exists", () => {
    expect(expectedBestVorp([{ vorp: 40, survival: 0.5 }])).toBeCloseTo(20, 6);
  });

  it("falls back to the next player when the best is unlikely to last", () => {
    // 0.5*100 + 0.5*(1.0*40) = 70
    expect(
      expectedBestVorp([
        { vorp: 100, survival: 0.5 },
        { vorp: 40, survival: 1 },
      ]),
    ).toBeCloseTo(70, 6);
  });

  it("never exceeds the best available vorp", () => {
    const result = expectedBestVorp([
      { vorp: 90, survival: 0.9 },
      { vorp: 80, survival: 0.9 },
      { vorp: 70, survival: 0.9 },
    ]);
    expect(result).toBeLessThanOrEqual(90);
  });

  it("does not depend on input ordering", () => {
    const ascending = expectedBestVorp([
      { vorp: 40, survival: 1 },
      { vorp: 100, survival: 0.5 },
    ]);
    const descending = expectedBestVorp([
      { vorp: 100, survival: 0.5 },
      { vorp: 40, survival: 1 },
    ]);
    expect(ascending).toBeCloseTo(descending, 6);
  });

  it("clamps out-of-range survival values", () => {
    expect(expectedBestVorp([{ vorp: 50, survival: 5 }])).toBeCloseTo(50, 6);
    expect(expectedBestVorp([{ vorp: 50, survival: -1 }])).toBeCloseTo(0, 6);
  });

  it("rises as survival across the pool improves", () => {
    const grim = expectedBestVorp([
      { vorp: 100, survival: 0.1 },
      { vorp: 90, survival: 0.1 },
    ]);
    const rosy = expectedBestVorp([
      { vorp: 100, survival: 0.9 },
      { vorp: 90, survival: 0.9 },
    ]);
    expect(rosy).toBeGreaterThan(grim);
  });
});

describe("classifyUrgency", () => {
  it("says take now when survival is low and the drop-off is real", () => {
    expect(classifyUrgency({ survival: 0.1, vorpNow: 60, expectedBestNext: 30 })).toBe(
      "take-now",
    );
  });

  it("says safe to wait when survival is high", () => {
    expect(classifyUrgency({ survival: 0.9, vorpNow: 60, expectedBestNext: 30 })).toBe(
      "safe-to-wait",
    );
  });

  it("says toss-up when survival is low but replacement is nearly as good", () => {
    expect(
      classifyUrgency({ survival: 0.1, vorpNow: 60, expectedBestNext: 59.5 }),
    ).toBe("toss-up");
  });

  it("says toss-up in the middle band", () => {
    expect(classifyUrgency({ survival: 0.5, vorpNow: 60, expectedBestNext: 30 })).toBe(
      "toss-up",
    );
  });
});
