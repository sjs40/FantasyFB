import { describe, expect, it } from "vitest";
import { findByeCollisions } from "./detectByeCollision";
import type { MergedPlayer } from "@/types/player";

function player(espnId: number, byeWeek: number | null, position: MergedPlayer["position"] = "RB"): MergedPlayer {
  return {
    espnId,
    fullName: `Player ${espnId}`,
    position,
    proTeam: "DET",
    espnRankPPR: espnId,
    espnAdp: null,
    projectedPoints: 100,
    injuryStatus: null,
    consensusRank: null,
    edge: null,
    tier: 1,
    vorp: 0,
    byeWeek,
    seasonOutlook: null,
  };
}

describe("findByeCollisions", () => {
  it("finds same-position roster players with the same bye week", () => {
    const candidate = player(1, 6);
    expect(findByeCollisions(candidate, [player(2, 6), player(3, 7), player(4, 6, "WR")]).map((p) => p.espnId)).toEqual([2]);
  });

  it("returns no collisions when the candidate has no bye week", () => {
    expect(findByeCollisions(player(1, null), [player(2, null)])).toEqual([]);
  });
});
