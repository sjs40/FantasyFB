import { describe, expect, it } from "vitest";
import { computeTeamGrades } from "./teamGrades";
import type { DraftPick } from "@/lib/espn/draft";
import type { TeamInfo } from "@/lib/espn/league";
import type { MergedPlayer } from "@/types/player";

function player(espnId: number, vorp: number): MergedPlayer {
  return { espnId, fullName: `Player ${espnId}`, position: "RB", proTeam: "FA", espnRankPPR: espnId, espnAdp: null, projectedPoints: 100, injuryStatus: null, consensusRank: null, edge: null, tier: 1, vorp, byeWeek: null, seasonOutlook: null };
}

describe("computeTeamGrades", () => {
  it("ranks teams by total VORP and tracks best and worst picks", () => {
    const picks: DraftPick[] = [
      { overallPickNumber: 1, roundId: 1, teamId: 1, playerId: 1 },
      { overallPickNumber: 2, roundId: 1, teamId: 2, playerId: 2 },
      { overallPickNumber: 3, roundId: 1, teamId: 1, playerId: 3 },
    ];
    const teams: TeamInfo[] = [{ teamId: 1, teamName: "Alpha" }, { teamId: 2, teamName: "Beta" }];
    const grades = computeTeamGrades(picks, [player(1, 10), player(2, 15), player(3, -2)], teams);
    expect(grades[0].teamName).toBe("Beta");
    expect(grades[1].totalVorp).toBe(8);
    expect(grades[1].bestPick?.player.espnId).toBe(1);
    expect(grades[1].worstPick?.player.espnId).toBe(3);
  });
});
