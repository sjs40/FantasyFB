import { describe, expect, it } from "vitest";
import { computeReplacementRanks, computeVorp } from "./replacementLevel";
import type { MergedPlayer, RosterSlotCounts } from "@/types/player";

const ROSTER_SLOTS: RosterSlotCounts = {
  QB: 1,
  RB: 2,
  WR: 2,
  TE: 1,
  FLEX: 1,
  DST: 1,
  K: 1,
  BENCH: 7,
};

function player(overrides: Partial<MergedPlayer>): MergedPlayer {
  return {
    espnId: 0,
    fullName: "",
    position: "RB",
    proTeam: "FA",
    espnRankPPR: 1,
    espnAdp: null,
    projectedPoints: 0,
    injuryStatus: null,
    consensusRank: null,
    edge: null,
    tier: 1,
    byeWeek: null,
    ...overrides,
    vorp: overrides.vorp ?? 0,
    seasonOutlook: overrides.seasonOutlook ?? null,
  };
}

describe("computeReplacementRanks", () => {
  it("adds a proportional flex share to RB/WR/TE only", () => {
    const ranks = computeReplacementRanks(12, ROSTER_SLOTS);
    expect(ranks.QB).toBe(12);
    expect(ranks.RB).toBe(30);
    expect(ranks.WR).toBe(29);
    expect(ranks.TE).toBe(13);
    expect(ranks.DST).toBe(12);
    expect(ranks.K).toBe(12);
  });
});

describe("computeVorp", () => {
  it("scores a player above replacement level positively", () => {
    const players = [
      player({ espnId: 1, position: "RB", projectedPoints: 300 }),
      player({ espnId: 2, position: "RB", projectedPoints: 100 }),
    ];
    const vorp = computeVorp(players, 1, { ...ROSTER_SLOTS, RB: 1, FLEX: 0 });
    expect(vorp.get(1)).toBe(200);
    expect(vorp.get(2)).toBe(0);
  });
});
