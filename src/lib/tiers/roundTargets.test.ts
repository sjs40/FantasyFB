import { describe, expect, it } from "vitest";
import { computeRoundTargets } from "./roundTargets";
import type { MergedPlayer } from "@/types/player";

function player(espnId: number, rank: number, tier: number): MergedPlayer {
  return {
    espnId,
    fullName: `Player ${espnId}`,
    position: "RB",
    proTeam: "FA",
    espnRankPPR: rank,
    espnAdp: null,
    projectedPoints: 100,
    injuryStatus: null,
    consensusRank: null,
    edge: null,
    tier,
    vorp: 0,
    byeWeek: null,
    seasonOutlook: null,
  };
}

describe("computeRoundTargets", () => {
  it("groups tiers and converts rank ranges to rounds", () => {
    const targets = computeRoundTargets([player(2, 13, 2), player(1, 1, 1), player(3, 24, 2)], "RB", 12);
    expect(targets).toEqual([
      expect.objectContaining({ tier: 1, startRank: 1, endRank: 1, startRound: 1, endRound: 1 }),
      expect.objectContaining({ tier: 2, startRank: 13, endRank: 24, startRound: 2, endRound: 2 }),
    ]);
  });
});
