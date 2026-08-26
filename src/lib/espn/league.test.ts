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
});
