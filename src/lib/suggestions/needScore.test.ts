import { describe, expect, it } from "vitest";
import { scoreForNeed } from "./needScore";
import type { RosterSlotCounts } from "@/types/player";

const rosterSlots: RosterSlotCounts = {
  QB: 1,
  RB: 2,
  WR: 2,
  TE: 1,
  FLEX: 1,
  DST: 1,
  K: 1,
  BENCH: 6,
};

describe("scoreForNeed", () => {
  it("boosts score for a position with unfilled starting slots", () => {
    const player = { position: "RB", projectedPoints: 200 };
    const scoreEmpty = scoreForNeed(player, { RB: 0 }, rosterSlots);
    const scoreFull = scoreForNeed(player, { RB: 2 }, rosterSlots);
    expect(scoreEmpty).toBeGreaterThan(scoreFull);
  });

  it("never drops below the raw projected points (still shows good players once a position is full)", () => {
    const player = { position: "RB", projectedPoints: 200 };
    const score = scoreForNeed(player, { RB: 5 }, rosterSlots);
    expect(score).toBeGreaterThanOrEqual(200);
  });

  it("scales with projected points for equal need", () => {
    const better = scoreForNeed(
      { position: "WR", projectedPoints: 250 },
      { WR: 0 },
      rosterSlots,
    );
    const worse = scoreForNeed(
      { position: "WR", projectedPoints: 100 },
      { WR: 0 },
      rosterSlots,
    );
    expect(better).toBeGreaterThan(worse);
  });
});
