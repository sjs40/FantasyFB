import { describe, expect, it } from "vitest";
import { getPickClock } from "./pickClock";

const ORDER = [8, 2, 3, 1, 11, 4, 7, 5, 9, 6, 10, 12];

function picks(count: number) {
  return Array.from({ length: count }, (_, index) => ({
    overallPickNumber: index + 1,
    roundId: Math.floor(index / 12) + 1,
    teamId: ORDER[index % 12],
    playerId: 1000 + index,
  }));
}

describe("getPickClock", () => {
  it("derives my slot from the league pick order", () => {
    const clock = getPickClock({
      livePicks: [],
      pickOrder: ORDER,
      myTeamId: 11,
      teamCount: 12,
      rounds: 16,
    });
    expect(clock.mySlot).toBe(5);
    expect(clock.currentOverallPick).toBe(1);
    expect(clock.nextPickNumber).toBe(5);
    expect(clock.followingPickNumber).toBe(20);
    expect(clock.picksUntilNextTurn).toBe(4);
    expect(clock.isMyPick).toBe(false);
  });

  it("reports when it is my pick", () => {
    const clock = getPickClock({
      livePicks: picks(4),
      pickOrder: ORDER,
      myTeamId: 11,
      teamCount: 12,
      rounds: 16,
    });
    expect(clock.currentOverallPick).toBe(5);
    expect(clock.isMyPick).toBe(true);
    expect(clock.nextPickNumber).toBe(5);
    expect(clock.followingPickNumber).toBe(20);
    expect(clock.picksUntilNextTurn).toBe(0);
  });

  it("advances to the following pick once mine has passed", () => {
    const clock = getPickClock({
      livePicks: picks(5),
      pickOrder: ORDER,
      myTeamId: 11,
      teamCount: 12,
      rounds: 16,
    });
    expect(clock.nextPickNumber).toBe(20);
    expect(clock.followingPickNumber).toBe(29);
  });

  it("ignores unresolved picks when counting the clock", () => {
    const withEmpty = [
      ...picks(3),
      { overallPickNumber: 4, roundId: 1, teamId: 1, playerId: null },
    ];
    expect(
      getPickClock({
        livePicks: withEmpty,
        pickOrder: ORDER,
        myTeamId: 11,
        teamCount: 12,
        rounds: 16,
      }).currentOverallPick,
    ).toBe(4);
  });

  it("tracks the current round", () => {
    const clock = getPickClock({
      livePicks: picks(12),
      pickOrder: ORDER,
      myTeamId: 11,
      teamCount: 12,
      rounds: 16,
    });
    expect(clock.currentRound).toBe(2);
  });

  it("returns nulls when my team is unknown", () => {
    const clock = getPickClock({
      livePicks: [],
      pickOrder: ORDER,
      myTeamId: -1,
      teamCount: 12,
      rounds: 16,
    });
    expect(clock.mySlot).toBeNull();
    expect(clock.nextPickNumber).toBeNull();
    expect(clock.picksUntilNextTurn).toBeNull();
    expect(clock.isMyPick).toBe(false);
  });

  it("handles an empty pick order without throwing", () => {
    const clock = getPickClock({
      livePicks: [],
      pickOrder: [],
      myTeamId: 11,
      teamCount: 12,
      rounds: 16,
    });
    expect(clock.mySlot).toBeNull();
    expect(clock.myPickNumbers).toEqual([]);
  });

  it("returns null next pick after the draft ends", () => {
    const clock = getPickClock({
      livePicks: picks(192),
      pickOrder: ORDER,
      myTeamId: 11,
      teamCount: 12,
      rounds: 16,
    });
    expect(clock.nextPickNumber).toBeNull();
    expect(clock.followingPickNumber).toBeNull();
  });

  it("marks a slot taken from settings as provisional", () => {
    const clock = getPickClock({
      livePicks: [],
      pickOrder: ORDER,
      myTeamId: 11,
      teamCount: 12,
      rounds: 16,
    });
    expect(clock.slotSource).toBe("settings");
  });

  it("prefers the observed round-one order over the published settings", () => {
    // ESPN's pickOrder can be a placeholder until shortly before the draft.
    // Here the real draft puts team 11 at pick 2, not the slot 5 the settings
    // claim — the actual picks must win.
    const realOrder = [3, 11, 8, 2, 1, 4, 7, 5, 9, 6, 10, 12];
    const livePicks = realOrder.slice(0, 4).map((teamId, index) => ({
      overallPickNumber: index + 1,
      roundId: 1,
      teamId,
      playerId: 500 + index,
    }));

    const clock = getPickClock({
      livePicks,
      pickOrder: ORDER,
      myTeamId: 11,
      teamCount: 12,
      rounds: 16,
    });
    expect(clock.mySlot).toBe(2);
    expect(clock.slotSource).toBe("observed");
    expect(clock.nextPickNumber).toBe(23); // round 2 of a 12-team snake
  });

  it("ignores a later-round pick when inferring the slot", () => {
    // Only round one reveals the order; a round-three pick by my team must not
    // be mistaken for my draft slot.
    const livePicks = [
      { overallPickNumber: 30, roundId: 3, teamId: 11, playerId: 900 },
    ];
    const clock = getPickClock({
      livePicks,
      pickOrder: ORDER,
      myTeamId: 11,
      teamCount: 12,
      rounds: 16,
    });
    expect(clock.slotSource).toBe("settings");
    expect(clock.mySlot).toBe(5);
  });

  it("reports no slot source when the team is unknown", () => {
    expect(
      getPickClock({
        livePicks: [],
        pickOrder: ORDER,
        myTeamId: -1,
        teamCount: 12,
        rounds: 16,
      }).slotSource,
    ).toBeNull();
  });

  it("survives a zero team count", () => {
    const clock = getPickClock({
      livePicks: [],
      pickOrder: ORDER,
      myTeamId: 11,
      teamCount: 0,
      rounds: 16,
    });
    expect(Number.isFinite(clock.currentRound)).toBe(true);
  });
});
