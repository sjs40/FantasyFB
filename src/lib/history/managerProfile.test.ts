import { describe, expect, it } from "vitest";
import {
  buildManagerProfiles,
  roundBucket,
  shrink,
  SHRINKAGE_K,
  type CurrentMember,
} from "./managerProfile";
import type { HistoricalDraft, HistoricalPick } from "@/lib/espn/history";
import type { Position } from "@/types/player";

describe("roundBucket", () => {
  it("buckets rounds", () => {
    expect(roundBucket(1)).toBe("1-3");
    expect(roundBucket(3)).toBe("1-3");
    expect(roundBucket(4)).toBe("4-6");
    expect(roundBucket(6)).toBe("4-6");
    expect(roundBucket(7)).toBe("7-10");
    expect(roundBucket(10)).toBe("7-10");
    expect(roundBucket(11)).toBe("11+");
    expect(roundBucket(16)).toBe("11+");
  });
});

describe("shrink", () => {
  it("returns the league mean with no observations", () => {
    expect(shrink(1, 0, 0)).toBe(0);
  });

  it("approaches the observed value as n grows", () => {
    expect(shrink(1, 0, 200)).toBeGreaterThan(shrink(1, 0, 4));
    expect(shrink(1, 0, 200)).toBeLessThanOrEqual(1);
  });

  it("weights exactly n/(n+k)", () => {
    expect(shrink(1, 0, SHRINKAGE_K)).toBeCloseTo(0.5, 6);
  });
});

function pick(
  memberId: string,
  overall: number,
  round: number,
  playerId: number,
  autoDrafted = false,
): HistoricalPick {
  return {
    seasonId: 2025,
    memberId,
    teamId: 1,
    overallPickNumber: overall,
    roundId: round,
    playerId,
    autoDrafted,
    keeper: false,
  };
}

function draft(teamCount: number, picks: HistoricalPick[]): HistoricalDraft {
  return {
    seasonId: 2025,
    teamCount,
    totalPicks: picks.length,
    rounds: Math.max(...picks.map((p) => p.roundId), 0),
    picks,
    memberNames: { "{A}": "Ada", "{B}": "Bo" },
    teamIdByMemberId: { "{A}": 1, "{B}": 2 },
  };
}

const POSITIONS = new Map<number, Position | null>([
  [1, "RB"], [2, "RB"], [3, "WR"], [4, "QB"], [5, "TE"], [6, "WR"],
]);

const RANKS = new Map([
  [2025, new Map([[1, 1], [2, 5], [3, 3], [4, 40], [5, 20], [6, 8]])],
]);

const DRAFTS = [
  draft(12, [
    pick("{A}", 1, 1, 1), pick("{A}", 24, 2, 3), pick("{A}", 25, 3, 4),
    pick("{B}", 2, 1, 2), pick("{B}", 23, 2, 5), pick("{B}", 26, 3, 6),
  ]),
];

const CURRENT: CurrentMember[] = [
  { memberId: "{A}", displayName: "Ada", teamId: 1 },
  { memberId: "{B}", displayName: "Bo", teamId: 2 },
  { memberId: "{C}", displayName: "Cy", teamId: 3 },
];

function profiles(overrides: Partial<Parameters<typeof buildManagerProfiles>[0]> = {}) {
  return buildManagerProfiles({
    drafts: DRAFTS,
    positionByPlayerId: POSITIONS,
    ranksBySeason: RANKS,
    currentMembers: CURRENT,
    ...overrides,
  });
}

describe("buildManagerProfiles", () => {
  it("profiles one entry per current member", () => {
    expect(profiles().map((p) => p.memberId).sort()).toEqual(["{A}", "{B}", "{C}"]);
  });

  it("flags a member with no history as using the league prior", () => {
    const cy = profiles().find((p) => p.memberId === "{C}")!;
    expect(cy.usesLeaguePrior).toBe(true);
    expect(cy.sampleSize).toBe(0);
    expect(cy.confidence).toBe("none");
    expect(cy.seasons).toEqual([]);
  });

  it("records the first round each position was taken", () => {
    const ada = profiles().find((p) => p.memberId === "{A}")!;
    expect(ada.firstRoundByPosition.RB).toBe(1);
    expect(ada.firstRoundByPosition.QB).toBe(3);
    expect(ada.firstRoundByPosition.TE).toBeUndefined();
  });

  it("excludes autodrafted picks from the sample", () => {
    const withAuto = [draft(12, [pick("{A}", 1, 1, 1), pick("{A}", 2, 1, 3, true)])];
    expect(
      profiles({ drafts: withAuto }).find((p) => p.memberId === "{A}")!.sampleSize,
    ).toBe(1);
  });

  it("separates a consistent reacher from a manager who lets value come", () => {
    // Ada always takes players ranked well below where she picks (a reach);
    // Bo always takes players ranked above where he picks (value falling).
    const reachPicks: HistoricalPick[] = [];
    const ranks = new Map<number, number>();
    for (let i = 0; i < 12; i += 1) {
      const overall = i * 2 + 1;
      const adaPlayer = 100 + i;
      const boPlayer = 200 + i;
      reachPicks.push(pick("{A}", overall, Math.floor(i / 3) + 1, adaPlayer));
      reachPicks.push(pick("{B}", overall + 1, Math.floor(i / 3) + 1, boPlayer));
      ranks.set(adaPlayer, overall + 20); // ranked 20 worse than the slot taken
      ranks.set(boPlayer, overall - 15 > 0 ? overall - 15 : 1); // fell to him
    }
    const positions = new Map<number, Position | null>(
      [...ranks.keys()].map((id) => [id, "RB" as Position]),
    );

    const result = buildManagerProfiles({
      drafts: [draft(12, reachPicks)],
      positionByPlayerId: positions,
      ranksBySeason: new Map([[2025, ranks]]),
      currentMembers: CURRENT,
    });

    const ada = result.find((p) => p.memberId === "{A}")!;
    const bo = result.find((p) => p.memberId === "{B}")!;
    expect(ada.reachIndex).toBeGreaterThan(0);
    expect(bo.reachIndex).toBeLessThan(0);
    expect(ada.reachIndex).toBeGreaterThan(bo.reachIndex);
  });

  it("pulls a small-sample reach estimate hard toward league average", () => {
    // Ada's three picks average a -2 reach against a league mean of -4, so she
    // reaches slightly more than her leaguemates. With n=3 against k=16 the
    // reported value must sit very close to 0 (= exactly league average).
    const ada = profiles().find((p) => p.memberId === "{A}")!;
    expect(ada.reachIndex).toBeGreaterThan(0);
    expect(ada.reachIndex).toBeLessThan(1);
  });

  it("reports a member with no history as exactly league-average reach", () => {
    expect(profiles().find((p) => p.memberId === "{C}")!.reachIndex).toBe(0);
  });

  it("ignores deep fliers when measuring reach", () => {
    // A rank-400 player taken at pick 150 is not a 250-pick reach; it is the
    // shape of every late round. Only picks inside the draftable range count.
    const deep = [
      draft(12, [pick("{A}", 150, 13, 900), pick("{B}", 151, 13, 901)]),
    ];
    const result = buildManagerProfiles({
      drafts: deep,
      positionByPlayerId: new Map<number, Position | null>([
        [900, "WR"], [901, "WR"],
      ]),
      ranksBySeason: new Map([[2025, new Map([[900, 400], [901, 410]])]]),
      currentMembers: CURRENT,
    });
    for (const profile of result) {
      expect(profile.reachIndex).toBe(0);
    }
  });

  it("keeps position shares within a bucket summing to about 1", () => {
    const shares = profiles().find((p) => p.memberId === "{A}")!
      .positionShareByBucket["1-3"];
    const total = Object.values(shares).reduce((a, b) => a + (b ?? 0), 0);
    expect(total).toBeCloseTo(1, 2);
  });

  it("never claims more than moderate confidence", () => {
    const many = Array.from({ length: 200 }, (_, i) =>
      pick("{A}", i + 1, Math.floor(i / 12) + 1, (i % 6) + 1),
    );
    const profile = profiles({ drafts: [draft(12, many)] }).find(
      (p) => p.memberId === "{A}",
    )!;
    expect(profile.confidence).toBe("moderate");
  });

  it("labels a small sample as low confidence", () => {
    expect(profiles().find((p) => p.memberId === "{A}")!.confidence).toBe("low");
  });

  it("shrinks an extreme observed rate toward the league mean", () => {
    // Ada is 100% RB in her one round 1 pick, but with n=1 the reported share
    // must sit well below 1.
    const share = profiles().find((p) => p.memberId === "{A}")!
      .positionShareByBucket["1-3"].RB!;
    expect(share).toBeLessThan(1);
    expect(share).toBeGreaterThan(0);
  });

  it("ignores picks whose position cannot be resolved", () => {
    const unknown = [draft(12, [pick("{A}", 1, 1, 1), pick("{A}", 2, 1, 999)])];
    expect(
      profiles({ drafts: unknown }).find((p) => p.memberId === "{A}")!.sampleSize,
    ).toBe(1);
  });

  it("does not throw on an empty draft list", () => {
    const result = profiles({ drafts: [], ranksBySeason: new Map() });
    expect(result).toHaveLength(3);
    expect(result.every((p) => p.usesLeaguePrior)).toBe(true);
  });

  it("reports which seasons a manager actually drafted in", () => {
    expect(profiles().find((p) => p.memberId === "{A}")!.seasons).toEqual([2025]);
  });

  it("orders profiles by current team id", () => {
    const result = profiles();
    expect(result.map((p) => p.currentTeamId)).toEqual([1, 2, 3]);
  });
});
