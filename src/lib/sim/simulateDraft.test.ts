import { describe, expect, it } from "vitest";
import { simulateDraft } from "./simulateDraft";
import { getStrategy } from "./strategies";
import { makeRng } from "./random";
import type { SimPlayer } from "./types";
import type { Position } from "@/types/player";

/** A deep, realistic-ish pool: ADP order interleaves positions. */
function pool(): SimPlayer[] {
  const players: SimPlayer[] = [];
  const cycle: Position[] = ["RB", "WR", "WR", "RB", "TE", "QB", "WR", "RB"];
  for (let i = 0; i < 260; i += 1) {
    const position = cycle[i % cycle.length];
    players.push({
      espnId: i + 1,
      fullName: `${position}-${i + 1}`,
      position,
      projectedPoints: 400 - i,
      adp: i + 1,
      tier: Math.floor(i / 12) + 1,
    });
  }
  // Late kickers and defenses, as on a real board.
  for (let i = 0; i < 24; i += 1) {
    const position: Position = i % 2 === 0 ? "K" : "DST";
    players.push({
      espnId: 1000 + i,
      fullName: `${position}-${i}`,
      position,
      projectedPoints: 120 - i,
      adp: 200 + i,
      tier: 9,
    });
  }
  return players.sort((a, b) => a.adp - b.adp);
}

const BASE = {
  players: pool(),
  mySlot: 1,
  teamCount: 12,
  rounds: 10,
  profileBySlot: Array.from({ length: 12 }, () => null),
};

describe("simulateDraft", () => {
  it("gives our team exactly one pick per round", () => {
    const result = simulateDraft({
      ...BASE, strategy: getStrategy("best-available"), rng: makeRng(1),
    });
    expect(result.myPicks).toHaveLength(10);
    expect(result.myRoster).toHaveLength(10);
  });

  it("puts our picks on the right snake numbers for slot 1", () => {
    const result = simulateDraft({
      ...BASE, strategy: getStrategy("best-available"), rng: makeRng(2),
    });
    expect(result.myPicks.map((pick) => pick.overallPickNumber)).toEqual([
      1, 24, 25, 48, 49, 72, 73, 96, 97, 120,
    ]);
  });

  it("puts our picks on the right snake numbers for a middle slot", () => {
    const result = simulateDraft({
      ...BASE, mySlot: 6, strategy: getStrategy("best-available"), rng: makeRng(3),
    });
    expect(result.myPicks.slice(0, 4).map((pick) => pick.overallPickNumber)).toEqual([
      6, 19, 30, 43,
    ]);
  });

  it("never drafts the same player twice", () => {
    const result = simulateDraft({
      ...BASE, strategy: getStrategy("best-available"), rng: makeRng(4),
    });
    const ids = result.myRoster.map((player) => player.espnId);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("does not mutate the pool it is given", () => {
    const players = pool();
    const before = players.length;
    simulateDraft({
      ...BASE, players, strategy: getStrategy("best-available"), rng: makeRng(5),
    });
    expect(players).toHaveLength(before);
  });

  it("honours anchor RB: running backs with the first two picks", () => {
    const result = simulateDraft({
      ...BASE, strategy: getStrategy("anchor-rb"), rng: makeRng(6),
    });
    expect(result.myPicks[0].player.position).toBe("RB");
    expect(result.myPicks[1].player.position).toBe("RB");
  });

  it("honours hero RB: one back, then receivers", () => {
    const result = simulateDraft({
      ...BASE, strategy: getStrategy("hero-rb"), rng: makeRng(7),
    });
    expect(result.myPicks[0].player.position).toBe("RB");
    expect(result.myPicks[1].player.position).toBe("WR");
    expect(result.myPicks[2].player.position).toBe("WR");
  });

  it("honours WR-heavy: receivers with the first three picks", () => {
    const result = simulateDraft({
      ...BASE, strategy: getStrategy("wr-heavy"), rng: makeRng(8),
    });
    for (const pick of result.myPicks.slice(0, 3)) {
      expect(pick.player.position).toBe("WR");
    }
  });

  it("honours zero RB: no running back before round 5", () => {
    const result = simulateDraft({
      ...BASE, strategy: getStrategy("zero-rb"), rng: makeRng(9),
    });
    for (const pick of result.myPicks.filter((entry) => entry.round < 5)) {
      expect(pick.player.position).not.toBe("RB");
    }
  });

  it("never drafts a kicker or defense inside ten rounds", () => {
    for (let seed = 0; seed < 25; seed += 1) {
      const result = simulateDraft({
        ...BASE, strategy: getStrategy("best-available"), rng: makeRng(seed),
      });
      for (const player of result.myRoster) {
        expect(["K", "DST"]).not.toContain(player.position);
      }
    }
  });

  it("respects the quarterback cap across a full draft", () => {
    for (let seed = 0; seed < 15; seed += 1) {
      const result = simulateDraft({
        ...BASE, strategy: getStrategy("best-available"), rng: makeRng(seed),
      });
      const qbs = result.myRoster.filter((p) => p.position === "QB").length;
      expect(qbs).toBeLessThanOrEqual(2);
    }
  });

  it("is reproducible for a given seed", () => {
    const run = (seed: number) =>
      simulateDraft({
        ...BASE, strategy: getStrategy("anchor-rb"), rng: makeRng(seed),
      }).myRoster.map((player) => player.espnId);
    expect(run(99)).toEqual(run(99));
  });

  it("produces different drafts for different seeds", () => {
    const run = (seed: number) =>
      simulateDraft({
        ...BASE, strategy: getStrategy("best-available"), rng: makeRng(seed),
      }).myRoster.map((player) => player.espnId);
    expect(run(1)).not.toEqual(run(2));
  });

  it("handles a pool smaller than the draft without throwing", () => {
    const result = simulateDraft({
      ...BASE,
      players: pool().slice(0, 20),
      strategy: getStrategy("best-available"),
      rng: makeRng(11),
    });
    expect(result.myRoster.length).toBeGreaterThan(0);
    expect(result.myRoster.length).toBeLessThanOrEqual(10);
  });
});
