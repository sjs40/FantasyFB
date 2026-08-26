import { describe, expect, it, vi } from "vitest";
import settingsFixture from "../../../tests/fixtures/espn/settings.json";

vi.mock("./client", () => ({
  espnFetch: vi.fn().mockResolvedValue(settingsFixture),
}));

import { getLeagueSettings } from "./league";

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
});
