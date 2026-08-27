import { describe, expect, it } from "vitest";
import { buildPlayerLinks } from "./playerLinks";
import type { MergedPlayer } from "@/types/player";

function player(espnId: number, position: MergedPlayer["position"], rank: number): MergedPlayer {
  return {
    espnId,
    fullName: `Player ${espnId}`,
    position,
    proTeam: "DET",
    espnRankPPR: rank,
    espnAdp: null,
    projectedPoints: 100,
    injuryStatus: null,
    consensusRank: null,
    edge: null,
    tier: 1,
    vorp: 0,
    byeWeek: null,
    seasonOutlook: null,
  };
}

describe("buildPlayerLinks", () => {
  it("links RBs to the next-ranked teammate and receivers to the top QB", () => {
    const pool = [player(1, "RB", 10), player(2, "RB", 30), player(3, "QB", 5), player(4, "WR", 12)];
    const links = buildPlayerLinks(pool);
    expect(links.get(1)?.handcuff?.espnId).toBe(2);
    expect(links.get(4)?.stackQb?.espnId).toBe(3);
  });

  it("gives a QB up to two ranked WR/TE stack partners", () => {
    const pool = [player(1, "QB", 1), player(2, "WR", 4), player(3, "TE", 8), player(4, "WR", 12)];
    const links = buildPlayerLinks(pool);
    expect(links.get(1)?.stackPartners.map((partner) => partner.espnId)).toEqual([2, 3]);
  });
});
