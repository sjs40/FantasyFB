import { describe, expect, it, vi } from "vitest";

const fixture = vi.hoisted(() => ({
  players: [
    {
      player: {
        id: 4429795,
        fullName: "Test Player One",
        defaultPositionId: 2,
        proTeamId: 1,
        draftRanksByRankType: { PPR: { rank: 5 } },
        ownership: { averageDraftPosition: 7.25 },
        seasonOutlook: "A strong all-around projection.",
        stats: [
          { statSourceId: 1, statSplitTypeId: 0, seasonId: 2025, appliedTotal: 190.2 },
          { statSourceId: 1, statSplitTypeId: 0, seasonId: 2026, appliedTotal: 285.4 },
        ],
        injuryStatus: "ACTIVE",
      },
    },
    {
      player: {
        id: 4429796,
        fullName: "Test Player Two",
        defaultPositionId: 4,
        proTeamId: 2,
        draftRanksByRankType: { PPR: { rank: 40 } },
        stats: [],
        injuryStatus: null,
      },
    },
  ],
}));

vi.mock("./client", () => ({
  espnFetch: vi.fn().mockResolvedValue(fixture),
}));

import { getPlayerPool } from "./players";

describe("getPlayerPool", () => {
  it("maps ESPN player records to EspnPlayer", async () => {
    const players = await getPlayerPool("1234567", 2026, 500);

    expect(players).toHaveLength(2);
    expect(players[0]).toMatchObject({
      espnId: 4429795,
      fullName: "Test Player One",
      position: "RB",
      espnRankPPR: 5,
      espnAdp: 7.25,
      projectedPoints: 285.4,
      injuryStatus: "ACTIVE",
      seasonOutlook: "A strong all-around projection.",
    });
    expect(players[1].projectedPoints).toBe(0);
    expect(players[1].position).toBe("TE");
  });
});
