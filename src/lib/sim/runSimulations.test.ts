import { describe, expect, it } from "vitest";
import { runSimulations } from "./runSimulations";
import { scoreRoster } from "./rosterScore";
import type { SimPlayer, StarterSlots } from "./types";
import type { Position } from "@/types/player";

const SLOTS: StarterSlots = { QB: 1, RB: 2, WR: 2, TE: 1, FLEX: 1 };

function pool(): SimPlayer[] {
  const players: SimPlayer[] = [];
  const cycle: Position[] = ["RB", "WR", "WR", "RB", "TE", "QB", "WR", "RB"];
  for (let i = 0; i < 260; i += 1) {
    const position = cycle[i % cycle.length];
    players.push({
      espnId: i + 1,
      fullName: `${position}-${i + 1}`,
      position,
      projectedPoints: 400 - i,
      adp: i + 1,
      tier: Math.floor(i / 12) + 1,
    });
  }
  return players;
}

function run(sims = 40) {
  return runSimulations({
    players: pool(),
    mySlot: 1,
    teamCount: 12,
    rounds: 10,
    starterSlots: SLOTS,
    profileBySlot: Array.from({ length: 12 }, () => null),
    sims,
  });
}

describe("runSimulations", () => {
  it("returns one outcome per strategy", () => {
    expect(run().outcomes).toHaveLength(5);
  });

  it("reports our real pick numbers for the slot", () => {
    expect(run().myPickNumbers).toEqual([1, 24, 25, 48, 49, 72, 73, 96, 97, 120]);
  });

  it("orders outcomes by mean points, best first", () => {
    const { outcomes } = run();
    for (let i = 1; i < outcomes.length; i += 1) {
      expect(outcomes[i - 1].meanPoints).toBeGreaterThanOrEqual(outcomes[i].meanPoints);
    }
  });

  it("keeps percentiles ordered within each strategy", () => {
    for (const outcome of run().outcomes) {
      expect(outcome.p10Points).toBeLessThanOrEqual(outcome.medianPoints);
      expect(outcome.medianPoints).toBeLessThanOrEqual(outcome.p90Points);
    }
  });

  it("reports rates as probabilities", () => {
    for (const outcome of run().outcomes) {
      for (const rate of [
        outcome.eliteQbRate,
        outcome.eliteTeRate,
        outcome.shapes.anchorRb,
        outcome.shapes.heroRb,
        outcome.shapes.wrHeavy,
        outcome.shapes.zeroRb,
      ]) {
        expect(rate).toBeGreaterThanOrEqual(0);
        expect(rate).toBeLessThanOrEqual(1);
      }
    }
  });

  it("classifies anchor RB as anchor RB essentially always", () => {
    const anchor = run().outcomes.find((o) => o.strategyId === "anchor-rb")!;
    expect(anchor.shapes.anchorRb).toBeGreaterThan(0.95);
    expect(anchor.shapes.zeroRb).toBe(0);
  });

  it("classifies zero RB as zero RB and never as anchor RB", () => {
    const zero = run().outcomes.find((o) => o.strategyId === "zero-rb")!;
    expect(zero.shapes.zeroRb).toBeGreaterThan(0.95);
    expect(zero.shapes.anchorRb).toBe(0);
  });

  it("gives zero RB more receivers and fewer backs than anchor RB", () => {
    const { outcomes } = run();
    const zero = outcomes.find((o) => o.strategyId === "zero-rb")!;
    const anchor = outcomes.find((o) => o.strategyId === "anchor-rb")!;
    expect(zero.meanCounts.WR).toBeGreaterThan(anchor.meanCounts.WR);
    expect(zero.meanCounts.RB).toBeLessThan(anchor.meanCounts.RB);
  });

  it("produces a position mix per round that sums to about one", () => {
    for (const outcome of run().outcomes) {
      expect(outcome.positionMixByRound).toHaveLength(10);
      for (const round of outcome.positionMixByRound) {
        const total = Object.values(round).reduce((sum, share) => sum + (share ?? 0), 0);
        expect(total).toBeCloseTo(1, 1);
      }
    }
  });

  it("returns a typical roster of the right size", () => {
    for (const outcome of run().outcomes) {
      expect(outcome.typicalRoster).toHaveLength(10);
    }
  });

  it("shows a representative draft rather than the luckiest one", () => {
    // Scored the same way the percentiles are — best starting lineup, not the
    // whole roster — so the comparison is like for like. A displayed roster at
    // the ceiling would advertise an outcome that almost never happens.
    for (const outcome of run(60).outcomes) {
      const { startingPoints } = scoreRoster(outcome.typicalRoster, SLOTS);
      expect(startingPoints).toBeLessThanOrEqual(outcome.p90Points);
      expect(startingPoints).toBeGreaterThanOrEqual(outcome.p10Points);
    }
  });

  it("is reproducible for a given seed", () => {
    const a = run(20).outcomes.map((o) => [o.strategyId, o.meanPoints]);
    const b = run(20).outcomes.map((o) => [o.strategyId, o.meanPoints]);
    expect(a).toEqual(b);
  });

  it("does not throw with zero simulations", () => {
    const result = runSimulations({
      players: pool(),
      mySlot: 1,
      teamCount: 12,
      rounds: 10,
      starterSlots: SLOTS,
      profileBySlot: Array.from({ length: 12 }, () => null),
      sims: 0,
    });
    expect(result.outcomes).toHaveLength(5);
    expect(Number.isFinite(result.outcomes[0].meanPoints)).toBe(true);
  });
});
