import { describe, expect, it, vi } from "vitest";
import settingsFixture from "../../../tests/fixtures/espn/settings.json";

vi.mock("./client", () => ({
  espnFetch: vi.fn().mockResolvedValue(settingsFixture),
}));

import { diffFromStandardPPR, getLeagueSettings, parseDraftSettings } from "./league";

const SLOTS = { QB: 1, RB: 2, WR: 2, TE: 1, FLEX: 1, DST: 1, K: 1, BENCH: 7 };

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

  it("exposes the draft pick order and round count", async () => {
    const result = await getLeagueSettings("1234567", 2026);
    expect(result.pickOrder).toEqual([8, 2, 3, 1, 11, 4, 7, 5, 9, 6, 10, 12]);
    expect(result.rounds).toBe(16);
    expect(result.draftType).toBe("SNAKE");
  });
});

describe("parseDraftSettings", () => {
  it("reads pick order, date, and type", () => {
    const result = parseDraftSettings(
      { type: "SNAKE", date: 1787965200000, pickOrder: [8, 2, 3, 1] },
      SLOTS,
    );
    expect(result.pickOrder).toEqual([8, 2, 3, 1]);
    expect(result.draftDate).toBe(1787965200000);
    expect(result.draftType).toBe("SNAKE");
    expect(result.rounds).toBe(16);
  });

  it("defaults safely when draft settings are absent", () => {
    const result = parseDraftSettings(undefined, SLOTS);
    expect(result.pickOrder).toEqual([]);
    expect(result.draftDate).toBeNull();
    expect(result.draftType).toBeNull();
    expect(result.rounds).toBe(16);
  });
});
