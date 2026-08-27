import { describe, expect, it } from "vitest";
import { pickForOpponent } from "./opponentModel";
import { makeRng } from "./random";
import { positionLimits } from "./strategies";
import type { SimPlayer } from "./types";
import type { ManagerProfile } from "@/lib/history/managerProfile";
import type { Position } from "@/types/player";

const LIMITS = positionLimits(10);

let nextId = 1;
function p(position: Position, adp: number, points = 300 - adp): SimPlayer {
  const id = nextId++;
  return {
    espnId: id,
    fullName: `${position}${id}`,
    position,
    projectedPoints: points,
    adp,
    tier: 1,
  };
}

function board(): SimPlayer[] {
  const players = [
    p("RB", 1), p("WR", 2), p("RB", 3), p("WR", 4), p("QB", 5),
    p("WR", 6), p("TE", 7), p("RB", 8), p("WR", 9), p("QB", 10),
    p("TE", 11), p("RB", 12), p("K", 13), p("DST", 14),
  ];
  return players.sort((a, b) => a.adp - b.adp);
}

function profile(overrides: Partial<ManagerProfile> = {}): ManagerProfile {
  return {
    memberId: "{X}",
    displayName: "Test",
    currentTeamId: 1,
    sampleSize: 32,
    seasons: [2024, 2025],
    confidence: "moderate",
    positionShareByBucket: { "1-3": {}, "4-6": {}, "7-10": {}, "11+": {} },
    firstRoundByPosition: {},
    rbShareThroughRound6: 0.5,
    reachIndex: 0,
    usesLeaguePrior: false,
    ...overrides,
  };
}

describe("pickForOpponent", () => {
  it("returns null on an empty board", () => {
    expect(
      pickForOpponent({
        available: [], roster: [], round: 1, profile: null, limits: LIMITS, rng: makeRng(1),
      }),
    ).toBeNull();
  });

  it("never returns a player already off the board", () => {
    const available = board();
    const picked = pickForOpponent({
      available, roster: [], round: 1, profile: null, limits: LIMITS, rng: makeRng(7),
    });
    expect(available).toContain(picked);
  });

  it("never drafts a kicker or defense inside the ten-round horizon", () => {
    for (let seed = 0; seed < 200; seed += 1) {
      const picked = pickForOpponent({
        available: board(), roster: [], round: 9, profile: null, limits: LIMITS, rng: makeRng(seed),
      });
      expect(picked!.position).not.toBe("K");
      expect(picked!.position).not.toBe("DST");
    }
  });

  it("respects the quarterback cap", () => {
    const roster = [p("QB", 5), p("QB", 10)];
    for (let seed = 0; seed < 100; seed += 1) {
      const picked = pickForOpponent({
        available: board(), roster, round: 6, profile: null, limits: LIMITS, rng: makeRng(seed),
      });
      expect(picked!.position).not.toBe("QB");
    }
  });

  it("leans toward a manager's stated tendency", () => {
    const qbHeavy = profile({
      positionShareByBucket: {
        "1-3": { QB: 0.9, RB: 0.1 }, "4-6": {}, "7-10": {}, "11+": {},
      },
    });

    let qbCount = 0;
    let baseQbCount = 0;
    for (let seed = 0; seed < 300; seed += 1) {
      const withTendency = pickForOpponent({
        available: board(), roster: [], round: 2, profile: qbHeavy, limits: LIMITS, rng: makeRng(seed),
      });
      const withoutTendency = pickForOpponent({
        available: board(), roster: [], round: 2, profile: null, limits: LIMITS, rng: makeRng(seed),
      });
      if (withTendency!.position === "QB") qbCount += 1;
      if (withoutTendency!.position === "QB") baseQbCount += 1;
    }
    expect(qbCount).toBeGreaterThan(baseQbCount);
  });

  it("still respects the board when a tendency points at an empty position", () => {
    // Claims to love tight ends, but there are none left.
    const teLover = profile({
      positionShareByBucket: {
        "1-3": { TE: 1 }, "4-6": {}, "7-10": {}, "11+": {},
      },
    });
    const noTes = board().filter((player) => player.position !== "TE");
    for (let seed = 0; seed < 50; seed += 1) {
      const picked = pickForOpponent({
        available: noTes, roster: [], round: 1, profile: teLover, limits: LIMITS, rng: makeRng(seed),
      });
      expect(picked!.position).not.toBe("TE");
    }
  });

  it("is reproducible for a given seed", () => {
    const shared = board();
    const first = pickForOpponent({
      available: shared, roster: [], round: 3, profile: null, limits: LIMITS, rng: makeRng(42),
    });
    const second = pickForOpponent({
      available: shared, roster: [], round: 3, profile: null, limits: LIMITS, rng: makeRng(42),
    });
    expect(first!.espnId).toBe(second!.espnId);
  });

  it("makes a reacher pick further down the board than a value-waiter", () => {
    const reacher = profile({ reachIndex: 12 });
    const waiter = profile({ reachIndex: -12 });

    let reacherAdp = 0;
    let waiterAdp = 0;
    for (let seed = 0; seed < 200; seed += 1) {
      reacherAdp += pickForOpponent({
        available: board(), roster: [], round: 2, profile: reacher, limits: LIMITS, rng: makeRng(seed),
      })!.adp;
      waiterAdp += pickForOpponent({
        available: board(), roster: [], round: 2, profile: waiter, limits: LIMITS, rng: makeRng(seed),
      })!.adp;
    }
    expect(reacherAdp).toBeGreaterThan(waiterAdp);
  });
});
