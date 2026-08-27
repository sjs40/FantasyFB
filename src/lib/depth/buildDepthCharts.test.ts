import { describe, expect, it } from "vitest";
import { buildDepthCharts, type BoardPlayer } from "./buildDepthCharts";
import type { SleeperPlayer } from "@/lib/sleeper/client";

function sleeper(overrides: Partial<SleeperPlayer> = {}): SleeperPlayer {
  return {
    playerId: String(Math.random()),
    fullName: "Test Player",
    position: "WR",
    team: "KC",
    depthChartOrder: 1,
    depthChartPosition: "LWR",
    yearsExp: 3,
    status: "Active",
    injuryStatus: null,
    espnId: null,
    active: true,
    ...overrides,
  };
}

function build(
  sleeperPlayers: SleeperPlayer[],
  boardPlayers: BoardPlayer[] = [],
  previousTeamByKey = new Map<string, string>(),
) {
  return buildDepthCharts({ sleeperPlayers, boardPlayers, previousTeamByKey });
}

describe("buildDepthCharts", () => {
  it("returns nothing for an empty roster", () => {
    expect(build([])).toEqual([]);
  });

  it("groups players by team and sorts teams alphabetically", () => {
    const charts = build([
      sleeper({ team: "SF", fullName: "A" }),
      sleeper({ team: "ARI", fullName: "B" }),
    ]);
    expect(charts.map((chart) => chart.team)).toEqual(["ARI", "SF"]);
  });

  it("orders a position by depth order", () => {
    const charts = build([
      sleeper({ fullName: "Third", position: "RB", depthChartPosition: "RB", depthChartOrder: 3 }),
      sleeper({ fullName: "First", position: "RB", depthChartPosition: "RB", depthChartOrder: 1 }),
      sleeper({ fullName: "Second", position: "RB", depthChartPosition: "RB", depthChartOrder: 2 }),
    ]);
    const rbs = charts[0].positions.find((p) => p.position === "RB")!.players;
    expect(rbs.map((player) => player.fullName)).toEqual(["First", "Second", "Third"]);
  });

  it("groups the three starting receivers ahead of the second string", () => {
    // Every alignment has its own order-1, so ordering must consider both.
    const charts = build([
      sleeper({ fullName: "Slot 1", depthChartPosition: "SWR", depthChartOrder: 1 }),
      sleeper({ fullName: "Left 2", depthChartPosition: "LWR", depthChartOrder: 2 }),
      sleeper({ fullName: "Left 1", depthChartPosition: "LWR", depthChartOrder: 1 }),
      sleeper({ fullName: "Right 1", depthChartPosition: "RWR", depthChartOrder: 1 }),
    ]);
    const wrs = charts[0].positions.find((p) => p.position === "WR")!.players;
    expect(wrs.map((player) => player.fullName)).toEqual([
      "Left 1", "Right 1", "Slot 1", "Left 2",
    ]);
  });

  it("keeps every offensive position present, even when empty", () => {
    const charts = build([sleeper({ position: "QB", depthChartPosition: "QB" })]);
    expect(charts[0].positions.map((p) => p.position)).toEqual([
      "QB", "RB", "WR", "TE",
    ]);
    expect(charts[0].positions.find((p) => p.position === "TE")!.players).toEqual([]);
  });

  it("excludes defensive players", () => {
    const charts = build([
      sleeper({ position: "LB" }),
      sleeper({ position: "QB", depthChartPosition: "QB" }),
    ]);
    const total = charts[0].positions.reduce((n, p) => n + p.players.length, 0);
    expect(total).toBe(1);
  });

  it("excludes inactive players and free agents", () => {
    expect(build([sleeper({ active: false })])).toEqual([]);
    expect(build([sleeper({ team: null })])).toEqual([]);
  });

  it("excludes players Sleeper has no depth order for", () => {
    expect(build([sleeper({ depthChartOrder: null })])).toEqual([]);
  });

  it("flags a rookie", () => {
    const charts = build([sleeper({ fullName: "Rook", yearsExp: 0 })]);
    const player = charts[0].positions.find((p) => p.position === "WR")!.players[0];
    expect(player.newness).toBe("rookie");
    expect(charts[0].rookies).toBe(1);
  });

  it("flags a player who changed teams, and names the old one", () => {
    const previous = new Map([["moved player|wr", "DEN"]]);
    const charts = build([sleeper({ fullName: "Moved Player" })], [], previous);
    const player = charts[0].positions.find((p) => p.position === "WR")!.players[0];
    expect(player.newness).toBe("new-to-team");
    expect(player.previousTeam).toBe("DEN");
    expect(charts[0].newcomers).toBe(1);
  });

  it("flags a player who stayed put as returning", () => {
    const previous = new Map([["stayed player|wr", "KC"]]);
    const charts = build([sleeper({ fullName: "Stayed Player" })], [], previous);
    const player = charts[0].positions.find((p) => p.position === "WR")!.players[0];
    expect(player.newness).toBe("returning");
    expect(charts[0].newcomers).toBe(0);
  });

  it("marks a veteran with no prior record as unknown rather than guessing", () => {
    const charts = build([sleeper({ fullName: "Ghost", yearsExp: 5 })]);
    const player = charts[0].positions.find((p) => p.position === "WR")!.players[0];
    expect(player.newness).toBe("unknown");
  });

  it("treats a rookie as a rookie even with a prior-team record", () => {
    const previous = new Map([["rook|wr", "KC"]]);
    const charts = build([sleeper({ fullName: "Rook", yearsExp: 0 })], [], previous);
    expect(
      charts[0].positions.find((p) => p.position === "WR")!.players[0].newness,
    ).toBe("rookie");
  });

  it("links a player to the ESPN board, ignoring name punctuation and suffixes", () => {
    const board: BoardPlayer[] = [
      {
        espnId: 4242,
        fullName: "Ja'Marr Chase Jr.",
        position: "WR",
        espnRankPPR: 3,
        projectedPoints: 337.5,
      },
    ];
    const charts = build([sleeper({ fullName: "JaMarr Chase" })], board);
    const player = charts[0].positions.find((p) => p.position === "WR")!.players[0];
    expect(player.onBoard).toBe(true);
    expect(player.espnId).toBe(4242);
    expect(player.espnRank).toBe(3);
    expect(player.projectedPoints).toBeCloseTo(337.5, 3);
  });

  it("marks a player absent from the board as off-board", () => {
    const charts = build([sleeper({ fullName: "Nobody" })]);
    const player = charts[0].positions.find((p) => p.position === "WR")!.players[0];
    expect(player.onBoard).toBe(false);
    expect(player.espnRank).toBeNull();
  });

  it("falls back to Sleeper's espn id when the player is not on the board", () => {
    const charts = build([sleeper({ fullName: "Nobody", espnId: 999 })]);
    expect(
      charts[0].positions.find((p) => p.position === "WR")!.players[0].espnId,
    ).toBe(999);
  });

  it("carries injury status through", () => {
    const charts = build([sleeper({ injuryStatus: "Questionable" })]);
    expect(
      charts[0].positions.find((p) => p.position === "WR")!.players[0].injuryStatus,
    ).toBe("Questionable");
  });
});
