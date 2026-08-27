import { describe, expect, it } from "vitest";
import { computeRoundTargets } from "./roundTargets";
import type { MergedPlayer } from "@/types/player";

function player(espnId: number, rank: number, projectedPoints: number, tier = 1): MergedPlayer {
  return {
    espnId,
    fullName: `Player ${espnId}`,
    position: "RB",
    proTeam: "FA",
    espnRankPPR: rank,
    espnAdp: null,
    projectedPoints,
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
  it("groups tiers by rank-order point drop-offs and converts rank ranges to rounds", () => {
    const targets = computeRoundTargets(
      [player(2, 13, 200), player(1, 1, 300), player(3, 24, 190)],
      "RB",
      12,
    );
    expect(targets).toEqual([
      expect.objectContaining({ tier: 1, startRank: 1, endRank: 1, startRound: 1, endRound: 1 }),
      expect.objectContaining({ tier: 2, startRank: 13, endRank: 24, startRound: 2, endRound: 2 }),
    ]);
  });

  it("never produces duplicate tier numbers even when the input .tier field disagrees with rank order", () => {
    // .tier here mimics a value assigned elsewhere against a projectedPoints-sorted list,
    // deliberately out of step with rank order (2, 1, 2, 3, 1) — this is what triggered
    // duplicate React keys in RoundTargetOverlay before the fix.
    const targets = computeRoundTargets(
      [
        player(1, 1, 100, 2),
        player(2, 2, 98, 1),
        player(3, 3, 95, 2),
        player(4, 4, 40, 3),
        player(5, 5, 38, 1),
      ],
      "RB",
      12,
    );
    const tierNumbers = targets.map((t) => t.tier);
    expect(new Set(tierNumbers).size).toBe(tierNumbers.length);
  });
});
