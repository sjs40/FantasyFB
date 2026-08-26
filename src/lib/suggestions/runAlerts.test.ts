import { describe, expect, it } from "vitest";
import { detectRunAlerts, detectTierDepletion } from "./runAlerts";

describe("detectRunAlerts", () => {
  it("flags a position run when it crosses the threshold within the window", () => {
    const recentPicks = [
      { position: "RB" },
      { position: "WR" },
      { position: "RB" },
      { position: "RB" },
      { position: "TE" },
      { position: "RB" },
    ];
    const alerts = detectRunAlerts(recentPicks, 8, 4);
    expect(alerts).toContainEqual(
      expect.objectContaining({
        type: "position-run",
        message: expect.stringContaining("RB"),
      }),
    );
  });

  it("does not flag when no position crosses the threshold", () => {
    const recentPicks = [
      { position: "RB" },
      { position: "WR" },
      { position: "TE" },
      { position: "QB" },
    ];
    const alerts = detectRunAlerts(recentPicks, 8, 4);
    expect(alerts).toHaveLength(0);
  });

  it("only considers the most recent windowSize picks", () => {
    const recentPicks = [
      { position: "RB" },
      { position: "RB" },
      { position: "RB" },
      { position: "RB" },
      { position: "WR" },
      { position: "WR" },
    ];
    const alerts = detectRunAlerts(recentPicks, 2, 4);
    expect(alerts).toHaveLength(0);
  });
});

describe("detectTierDepletion", () => {
  it("flags a position whose current tier has few players left", () => {
    const remaining = {
      TE: [{ tier: 2 }, { tier: 2 }, { tier: 3 }],
    };
    const alerts = detectTierDepletion(remaining, 2);
    expect(alerts).toContainEqual(
      expect.objectContaining({
        type: "tier-depleted",
        message: expect.stringContaining("TE"),
      }),
    );
  });

  it("does not flag a position with plenty left in its current tier", () => {
    const remaining = {
      RB: [
        { tier: 1 },
        { tier: 1 },
        { tier: 1 },
        { tier: 1 },
        { tier: 1 },
      ],
    };
    const alerts = detectTierDepletion(remaining, 2);
    expect(alerts).toHaveLength(0);
  });
});
