import { describe, expect, it, vi } from "vitest";
import settingsFixture from "../../../tests/fixtures/espn/settings.json";

vi.mock("./client", () => ({
  espnFetch: vi.fn().mockResolvedValue(settingsFixture),
}));

import { diffFromStandardPPR, getLeagueSettings } from "./league";

describe("getLeagueSettings", () => {
  it("parses team count and roster slots from the ESPN settings response", async () => {
    const result = await getLeagueSettings("1234567", 2026);

    expect(result.leagueId).toBe("1234567");
    expect(result.seasonId).toBe(2026);
    expect(result.teamCount).toBe(12);
    expect(result.rosterSlots.QB).toBeGreaterThanOrEqual(1);
    expect(result.rosterSlots.BENCH).toBeGreaterThanOrEqual(1);
  });

  it("includes team id/name list for the opponent tracker", async () => {
    const result = await getLeagueSettings("1234567", 2026);
    expect(Array.isArray(result.teams)).toBe(true);
    if (result.teams.length > 0) {
      expect(result.teams[0]).toHaveProperty("teamId");
      expect(result.teams[0]).toHaveProperty("teamName");
    }
  });

  it("parses standard PPR scoring and reports no warnings", async () => {
    const result = await getLeagueSettings("1234567", 2026);
    expect(result.scoringSettings.pointsByStatId[53]).toBe(1);
    expect(result.scoringWarnings).toEqual([]);
  });

  it("identifies scoring deviations from the standard PPR baseline", () => {
    expect(
      diffFromStandardPPR({ pointsByStatId: { 53: 1.5, 4: 6 } }),
    ).toEqual([
      "Passing TD: your league uses 6 pts (standard PPR is 4)",
      "Reception: your league uses 1.5 pts (standard PPR is 1)",
    ]);
  });
});
