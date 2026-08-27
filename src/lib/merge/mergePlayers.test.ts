import type { ConsensusRanking } from "@/lib/consensus/fantasyPros";
import type { EspnPlayer } from "@/lib/espn/players";
import { describe, expect, it } from "vitest";
import { mergePlayers } from "./mergePlayers";

describe("mergePlayers", () => {
  const espnPlayers: EspnPlayer[] = [
    {
      espnId: 1,
      fullName: "Star Runner",
      position: "RB",
      proTeam: "SF",
      espnRankPPR: 5,
      espnAdp: null,
      projectedPoints: 300,
      injuryStatus: null,
      seasonOutlook: null,
    },
    {
      espnId: 2,
      fullName: "Sleeper Guy",
      position: "WR",
      proTeam: "CIN",
      espnRankPPR: 60,
      espnAdp: null,
      projectedPoints: 150,
      injuryStatus: null,
      seasonOutlook: null,
    },
    {
      espnId: 3,
      fullName: "No Consensus Match",
      position: "TE",
      proTeam: "KC",
      espnRankPPR: 20,
      espnAdp: null,
      projectedPoints: 180,
      injuryStatus: null,
      seasonOutlook: null,
    },
  ];

  const consensus: ConsensusRanking[] = [
    { key: "star runner|rb", consensusRank: 4 },
    { key: "sleeper guy|wr", consensusRank: 25 },
  ];

  it("attaches consensus rank and edge by normalized name match", () => {
    const merged = mergePlayers(espnPlayers, consensus);

    const star = merged.find((player) => player.espnId === 1)!;
    expect(star.consensusRank).toBe(4);
    expect(star.edge).toBe(1);

    const sleeper = merged.find((player) => player.espnId === 2)!;
    expect(sleeper.consensusRank).toBe(25);
    expect(sleeper.edge).toBe(35);
  });

  it("leaves consensus rank and edge null when there is no match", () => {
    const merged = mergePlayers(espnPlayers, consensus);
    const unmatched = merged.find((player) => player.espnId === 3)!;

    expect(unmatched.consensusRank).toBeNull();
    expect(unmatched.edge).toBeNull();
  });

  it("assigns tiers per position based on projected points", () => {
    const merged = mergePlayers(espnPlayers, consensus);

    expect(merged.find((player) => player.espnId === 1)!.tier).toBe(1);
    expect(merged.find((player) => player.espnId === 2)!.tier).toBe(1);
  });
});
