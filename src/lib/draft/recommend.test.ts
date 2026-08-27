import { describe, expect, it } from "vitest";
import { buildRecommendations } from "./recommend";
import type { PickClock } from "./pickClock";
import type { MergedPlayer, RosterSlotCounts } from "@/types/player";

const SLOTS: RosterSlotCounts = {
  QB: 1, RB: 2, WR: 2, TE: 1, FLEX: 1, DST: 1, K: 1, BENCH: 7,
};

function player(
  espnId: number,
  position: MergedPlayer["position"],
  projectedPoints: number,
  espnAdp: number | null,
  tier = 1,
): MergedPlayer {
  return {
    espnId,
    fullName: `P${espnId}`,
    position,
    proTeam: "SF",
    espnRankPPR: espnId,
    espnAdp,
    projectedPoints,
    injuryStatus: null,
    seasonOutlook: null,
    consensusRank: null,
    edge: null,
    tier,
    vorp: 0,
    byeWeek: null,
  };
}

const CLOCK: PickClock = {
  currentOverallPick: 5,
  currentRound: 1,
  mySlot: 5,
  slotSource: "settings",
  myPickNumbers: [5, 20, 29],
  nextPickNumber: 5,
  followingPickNumber: 20,
  picksUntilNextTurn: 0,
  isMyPick: true,
};

const AVAILABLE = [
  player(1, "RB", 300, 4), player(2, "RB", 280, 6), player(3, "RB", 200, 40),
  player(4, "WR", 290, 5), player(5, "WR", 285, 7), player(6, "WR", 210, 45),
  player(7, "QB", 320, 60), player(8, "TE", 240, 30),
];

function buildSet(
  overrides: Partial<Parameters<typeof buildRecommendations>[0]> = {},
) {
  return buildRecommendations({
    available: AVAILABLE,
    livePicks: [],
    clock: CLOCK,
    rosterSlots: SLOTS,
    teamCount: 12,
    myRosterCounts: {},
    allPlayers: AVAILABLE,
    ...overrides,
  });
}

function build(overrides: Partial<Parameters<typeof buildRecommendations>[0]> = {}) {
  return buildSet(overrides).recommendations;
}

describe("buildRecommendations", () => {
  it("returns one entry per available player, best first", () => {
    const result = build();
    expect(result).toHaveLength(AVAILABLE.length);
    for (let i = 1; i < result.length; i += 1) {
      expect(result[i - 1].pickScore).toBeGreaterThanOrEqual(result[i].pickScore);
    }
  });

  it("computes EV lost by waiting as now minus expected next turn", () => {
    for (const entry of build()) {
      expect(entry.evLostByWaiting).toBeCloseTo(
        entry.liveVorp - entry.expectedBestNextAtPosition,
        6,
      );
    }
  });

  it("marks a player who is the last of their tier at their position", () => {
    const pool = [player(1, "TE", 240, 30, 1), player(2, "TE", 150, 90, 2)];
    const result = build({ available: pool, allPlayers: pool });
    expect(result.find((entry) => entry.player.espnId === 1)!.isLastInTier).toBe(true);
  });

  it("does not mark a tier that still has depth", () => {
    const pool = [
      player(1, "TE", 240, 30, 1),
      player(2, "TE", 235, 32, 1),
      player(3, "TE", 150, 90, 2),
    ];
    const result = build({ available: pool, allPlayers: pool });
    expect(result.find((entry) => entry.player.espnId === 1)!.isLastInTier).toBe(false);
  });

  it("measures survival against my following pick when I am on the clock", () => {
    // Survival to my *current* pick is trivially 1 and tells me nothing; the
    // decision-relevant question is whether the player lasts to pick 20.
    const set = buildSet();
    expect(set.waitPickNumber).toBe(20);
    for (const entry of set.recommendations) {
      expect(entry.survivalToNextTurn).toBeLessThan(1);
    }
  });

  it("measures survival against my next pick when I am not on the clock", () => {
    const set = buildSet({
      clock: { ...CLOCK, currentOverallPick: 1, isMyPick: false, picksUntilNextTurn: 4 },
    });
    expect(set.waitPickNumber).toBe(5);
  });

  it("marks exactly one top player per available position", () => {
    const result = build();
    const tops = result.filter((entry) => entry.isTopAtPosition);
    const positions = new Set(result.map((entry) => entry.player.position));
    expect(tops).toHaveLength(positions.size);
    expect(new Set(tops.map((entry) => entry.player.position)).size).toBe(
      positions.size,
    );
  });

  it("marks the highest-scoring player at a position as its top", () => {
    const result = build();
    for (const top of result.filter((entry) => entry.isTopAtPosition)) {
      const samePosition = result.filter(
        (entry) => entry.player.position === top.player.position,
      );
      for (const other of samePosition) {
        expect(top.pickScore).toBeGreaterThanOrEqual(other.pickScore);
      }
    }
  });

  it("reports a positional wait cost shared by every player at the position", () => {
    const result = build();
    const rbs = result.filter((entry) => entry.player.position === "RB");
    expect(rbs.length).toBeGreaterThan(1);
    for (const rb of rbs) {
      expect(rb.positionWaitCost).toBeCloseTo(rbs[0].positionWaitCost, 6);
    }
  });

  it("never reports a negative positional wait cost for a healthy pool", () => {
    // The best available now cannot be worse than the expected best later.
    for (const entry of build()) {
      expect(entry.positionWaitCost).toBeGreaterThanOrEqual(-1e-6);
    }
  });

  it("falls back to ESPN rank when ADP is missing", () => {
    const pool = [player(1, "RB", 300, null)];
    const result = build({
      available: pool,
      allPlayers: pool,
      clock: { ...CLOCK, nextPickNumber: 20, isMyPick: false, picksUntilNextTurn: 15 },
    });
    expect(Number.isFinite(result[0].survivalToNextTurn)).toBe(true);
    expect(result[0].survivalToNextTurn).toBeLessThan(1);
  });

  it("returns an empty list when my slot is unknown", () => {
    const set = buildSet({
      clock: {
        ...CLOCK, mySlot: null, nextPickNumber: null,
        followingPickNumber: null, picksUntilNextTurn: null, isMyPick: false,
      },
    });
    expect(set.recommendations).toEqual([]);
    expect(set.waitPickNumber).toBeNull();
  });

  it("returns an empty list when the draft is over", () => {
    const result = build({
      clock: { ...CLOCK, nextPickNumber: null, followingPickNumber: null },
    });
    expect(result).toEqual([]);
  });

  it("treats the final pick of the draft as nothing left to wait for", () => {
    // On the clock with no following pick: waiting is not an option, so every
    // player's survival is zero rather than undefined.
    const set = buildSet({ clock: { ...CLOCK, followingPickNumber: null } });
    expect(set.waitPickNumber).toBeNull();
    for (const entry of set.recommendations) {
      expect(entry.survivalToNextTurn).toBe(0);
    }
  });

  it("honours the limit", () => {
    expect(build({ limit: 3 })).toHaveLength(3);
  });

  it("boosts a player at a position the roster still needs", () => {
    const withRbs = build({ myRosterCounts: { RB: 2 } });
    const withoutRbs = build({ myRosterCounts: {} });
    const rbNeeded = withoutRbs.find((e) => e.player.espnId === 1)!;
    const rbFilled = withRbs.find((e) => e.player.espnId === 1)!;
    expect(rbNeeded.needMultiplier).toBeGreaterThan(rbFilled.needMultiplier);
  });

  it("never reports negative urgency", () => {
    for (const entry of build({ clock: { ...CLOCK, isMyPick: false, nextPickNumber: 20 } })) {
      expect(entry.urgency).toBeGreaterThanOrEqual(0);
    }
  });

  it("survives an empty board", () => {
    expect(build({ available: [], allPlayers: [] })).toEqual([]);
  });
});
