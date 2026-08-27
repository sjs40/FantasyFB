import { describe, expect, it } from "vitest";
import { computeLiveVorp, computeRemainingStarterDemand } from "./liveReplacement";
import type { MergedPlayer, RosterSlotCounts } from "@/types/player";

const SLOTS: RosterSlotCounts = {
  QB: 1, RB: 2, WR: 2, TE: 1, FLEX: 1, DST: 1, K: 1, BENCH: 7,
};

function player(
  espnId: number,
  position: MergedPlayer["position"],
  projectedPoints: number,
): MergedPlayer {
  return {
    espnId,
    fullName: `P${espnId}`,
    position,
    proTeam: "SF",
    espnRankPPR: espnId,
    espnAdp: espnId,
    projectedPoints,
    injuryStatus: null,
    seasonOutlook: null,
    consensusRank: null,
    edge: null,
    tier: 1,
    vorp: 0,
    byeWeek: null,
  };
}

describe("computeRemainingStarterDemand", () => {
  it("returns full starter demand before any picks", () => {
    const demand = computeRemainingStarterDemand({
      livePicks: [],
      players: [],
      teamCount: 10,
      rosterSlots: SLOTS,
    });
    expect(demand.QB).toBe(10);
    expect(demand.TE).toBeGreaterThanOrEqual(10);
  });

  it("shrinks demand as teams fill starters", () => {
    const players = [player(1, "QB", 300), player(2, "QB", 290)];
    const livePicks = [
      { overallPickNumber: 1, roundId: 1, teamId: 1, playerId: 1 },
      { overallPickNumber: 2, roundId: 1, teamId: 2, playerId: 2 },
    ];
    const demand = computeRemainingStarterDemand({
      livePicks, players, teamCount: 10, rosterSlots: SLOTS,
    });
    expect(demand.QB).toBe(8);
  });

  it("does not go negative when a team rosters more than it starts", () => {
    const players = [player(1, "QB", 300), player(2, "QB", 290), player(3, "QB", 280)];
    const livePicks = [1, 2, 3].map((id) => ({
      overallPickNumber: id, roundId: 1, teamId: 1, playerId: id,
    }));
    const demand = computeRemainingStarterDemand({
      livePicks, players, teamCount: 2, rosterSlots: SLOTS,
    });
    expect(demand.QB).toBe(1);
  });

  it("ignores unresolved picks", () => {
    const demand = computeRemainingStarterDemand({
      livePicks: [{ overallPickNumber: 1, roundId: 1, teamId: 1, playerId: null }],
      players: [],
      teamCount: 10,
      rosterSlots: SLOTS,
    });
    expect(demand.QB).toBe(10);
  });

  it("ignores picks for players missing from the pool", () => {
    const demand = computeRemainingStarterDemand({
      livePicks: [{ overallPickNumber: 1, roundId: 1, teamId: 1, playerId: 999 }],
      players: [player(1, "QB", 300)],
      teamCount: 10,
      rosterSlots: SLOTS,
    });
    expect(demand.QB).toBe(10);
  });

  it("adds flex demand to the flex-eligible positions only", () => {
    const demand = computeRemainingStarterDemand({
      livePicks: [], players: [], teamCount: 12, rosterSlots: SLOTS,
    });
    expect(demand.RB).toBeGreaterThan(12 * SLOTS.RB);
    expect(demand.QB).toBe(12);
    expect(demand.K).toBe(12);
  });
});

describe("computeLiveVorp", () => {
  it("values players against the demand-indexed replacement", () => {
    const available = [
      player(1, "RB", 300), player(2, "RB", 250),
      player(3, "RB", 200), player(4, "RB", 100),
    ];
    const demand = { QB: 0, RB: 2, WR: 0, TE: 0, DST: 0, K: 0 };
    const vorp = computeLiveVorp({ available, demand });
    // Replacement is the player at index 2 (200 points).
    expect(vorp.get(1)).toBe(100);
    expect(vorp.get(2)).toBe(50);
    expect(vorp.get(3)).toBe(0);
    expect(vorp.get(4)).toBe(-100);
  });

  it("rises for a position as more of the league still needs it", () => {
    const available = [200, 180, 160, 140, 120, 100].map((points, index) =>
      player(index + 1, "TE", points),
    );
    const shallow = computeLiveVorp({
      available, demand: { QB: 0, RB: 0, WR: 0, TE: 1, DST: 0, K: 0 },
    });
    const deep = computeLiveVorp({
      available, demand: { QB: 0, RB: 0, WR: 0, TE: 5, DST: 0, K: 0 },
    });
    expect(shallow.get(1)).toBe(20); // replacement is TE2 (180)
    expect(deep.get(1)).toBe(100); // replacement is TE6 (100)
    expect(deep.get(1)!).toBeGreaterThan(shallow.get(1)!);
  });

  it("clamps replacement to the worst available when demand exceeds supply", () => {
    const available = [player(1, "TE", 200), player(2, "TE", 100)];
    const vorp = computeLiveVorp({
      available, demand: { QB: 0, RB: 0, WR: 0, TE: 99, DST: 0, K: 0 },
    });
    expect(vorp.get(1)).toBe(100);
    expect(vorp.get(2)).toBe(0);
  });

  it("returns an empty map for an empty board", () => {
    const vorp = computeLiveVorp({
      available: [],
      demand: { QB: 0, RB: 0, WR: 0, TE: 0, DST: 0, K: 0 },
    });
    expect(vorp.size).toBe(0);
  });

  it("does not mutate the caller's array order", () => {
    const available = [player(1, "RB", 100), player(2, "RB", 300)];
    const snapshot = available.map((p) => p.espnId);
    computeLiveVorp({ available, demand: { QB: 0, RB: 1, WR: 0, TE: 0, DST: 0, K: 0 } });
    expect(available.map((p) => p.espnId)).toEqual(snapshot);
  });
});
