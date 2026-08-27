import { describe, expect, it } from "vitest";
import { scoreRoster } from "./rosterScore";
import type { SimPlayer, StarterSlots } from "./types";
import type { Position } from "@/types/player";

const SLOTS: StarterSlots = { QB: 1, RB: 2, WR: 2, TE: 1, FLEX: 1 };

let nextId = 1;
function p(position: Position, projectedPoints: number): SimPlayer {
  const id = nextId++;
  return {
    espnId: id,
    fullName: `${position}${id}`,
    position,
    projectedPoints,
    adp: id,
    tier: 1,
  };
}

describe("scoreRoster", () => {
  it("returns zero for an empty roster", () => {
    const result = scoreRoster([], SLOTS);
    expect(result.startingPoints).toBe(0);
    expect(result.unfilledSlots).toBe(7);
  });

  it("picks the best player for each starting slot", () => {
    const roster = [
      p("QB", 300),
      p("RB", 250), p("RB", 200), p("RB", 100),
      p("WR", 240), p("WR", 210),
      p("TE", 150),
    ];
    const result = scoreRoster(roster, SLOTS);
    // QB 300 + RB 250,200 + WR 240,210 + TE 150 + FLEX (best leftover: RB 100)
    expect(result.startingPoints).toBe(300 + 250 + 200 + 240 + 210 + 150 + 100);
    expect(result.unfilledSlots).toBe(0);
  });

  it("uses the best leftover flex-eligible player in the flex", () => {
    const roster = [
      p("QB", 300),
      p("RB", 250), p("RB", 200),
      p("WR", 240), p("WR", 210), p("WR", 205),
      p("TE", 150),
    ];
    const result = scoreRoster(roster, SLOTS);
    expect(result.startingPoints).toBe(300 + 250 + 200 + 240 + 210 + 150 + 205);
  });

  it("never puts a quarterback in the flex", () => {
    const roster = [p("QB", 300), p("QB", 290)];
    const result = scoreRoster(roster, SLOTS);
    expect(result.startingPoints).toBe(300);
    expect(result.unfilledSlots).toBe(6);
  });

  it("counts unfilled slots when the roster is short", () => {
    const result = scoreRoster([p("RB", 250), p("RB", 200)], SLOTS);
    expect(result.startingPoints).toBe(450);
    // QB, WR, WR, TE, FLEX left open.
    expect(result.unfilledSlots).toBe(5);
  });

  it("does not double-count a player across slots", () => {
    const roster = [p("TE", 300)];
    const result = scoreRoster(roster, SLOTS);
    expect(result.startingPoints).toBe(300);
    expect(result.unfilledSlots).toBe(6);
  });

  it("reports positional counts for the whole roster, not just starters", () => {
    const roster = [p("RB", 250), p("RB", 200), p("RB", 150), p("WR", 240)];
    const result = scoreRoster(roster, SLOTS);
    expect(result.counts.RB).toBe(3);
    expect(result.counts.WR).toBe(1);
    expect(result.counts.QB).toBe(0);
  });

  it("ignores defenses and kickers entirely", () => {
    const roster = [p("QB", 300), p("DST", 120), p("K", 130)];
    const result = scoreRoster(roster, SLOTS);
    expect(result.startingPoints).toBe(300);
  });

  it("does not mutate the roster it is given", () => {
    const roster = [p("RB", 100), p("RB", 300)];
    const before = roster.map((player) => player.espnId);
    scoreRoster(roster, SLOTS);
    expect(roster.map((player) => player.espnId)).toEqual(before);
  });
});
