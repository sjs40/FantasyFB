import { describe, expect, it, vi } from "vitest";

const fixture = vi.hoisted(() => ({
  draftDetail: {
    picks: [
      { overallPickNumber: 1, roundId: 1, teamId: 3, playerId: 4429795 },
      { overallPickNumber: 2, roundId: 1, teamId: 7, playerId: -1 },
    ],
  },
}));

vi.mock("./client", () => ({
  espnFetch: vi.fn().mockResolvedValue(fixture),
}));

import { getDraftPicks } from "./draft";

describe("getDraftPicks", () => {
  it("maps ESPN draft detail picks, treating -1/0 playerId as not yet picked", async () => {
    const picks = await getDraftPicks("1234567", 2026);

    expect(picks).toHaveLength(2);
    expect(picks[0]).toMatchObject({
      overallPickNumber: 1,
      roundId: 1,
      teamId: 3,
      playerId: 4429795,
    });
    expect(picks[1].playerId).toBeNull();
  });
});
