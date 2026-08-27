import type { Position } from "@/types/player";
import type { SleeperPlayer } from "@/lib/sleeper/client";
import { normalizePlayerKey } from "@/lib/matching/normalizeName";

export const OFFENSE_POSITIONS: Position[] = ["QB", "RB", "WR", "TE"];

/**
 * Newness relative to last season.
 *
 * "unknown" is deliberate: a non-rookie with no record last season (practice
 * squad, out of the league, undrafted) is genuinely new to this depth chart,
 * but calling that a trade would be wrong. It is labelled honestly instead.
 */
export type Newness = "rookie" | "new-to-team" | "returning" | "unknown";

export interface DepthPlayer {
  sleeperId: string;
  espnId: number | null;
  fullName: string;
  position: Position;
  team: string;
  /** LWR / RWR / SWR / QB / RB / TE — finer than `position`. */
  depthSlot: string;
  depthOrder: number;
  yearsExp: number | null;
  injuryStatus: string | null;
  newness: Newness;
  previousTeam: string | null;
  /** True when this player is in the ESPN draft pool you are drafting from. */
  onBoard: boolean;
  espnRank: number | null;
  projectedPoints: number | null;
}

export interface TeamDepthChart {
  team: string;
  positions: Array<{ position: Position; players: DepthPlayer[] }>;
  rookies: number;
  newcomers: number;
}

export interface BoardPlayer {
  espnId: number;
  fullName: string;
  position: Position;
  espnRankPPR: number;
  projectedPoints: number;
}

/** Wide receiver alignments, ordered so the three starters sort together. */
const SLOT_PRECEDENCE: Record<string, number> = {
  LWR: 0,
  RWR: 1,
  SWR: 2,
};

function slotRank(slot: string): number {
  return SLOT_PRECEDENCE[slot] ?? 0;
}

function isOffensePosition(position: string): position is Position {
  return (OFFENSE_POSITIONS as string[]).includes(position);
}

function classifyNewness(
  yearsExp: number | null,
  previousTeam: string | null,
  team: string,
): Newness {
  if (yearsExp === 0) return "rookie";
  if (previousTeam === null) return "unknown";
  return previousTeam === team ? "returning" : "new-to-team";
}

/**
 * Builds per-team offensive depth charts from Sleeper's depth data, annotated
 * with whether each player is new to the team and whether they are on the ESPN
 * board you are drafting from.
 */
export function buildDepthCharts({
  sleeperPlayers,
  boardPlayers,
  previousTeamByKey,
}: {
  sleeperPlayers: SleeperPlayer[];
  boardPlayers: BoardPlayer[];
  /** Normalised name|position -> that player's team last season. */
  previousTeamByKey: Map<string, string>;
}): TeamDepthChart[] {
  const boardByKey = new Map<string, BoardPlayer>();
  for (const player of boardPlayers) {
    boardByKey.set(
      normalizePlayerKey(player.fullName, player.position, ""),
      player,
    );
  }

  const byTeam = new Map<string, DepthPlayer[]>();

  for (const player of sleeperPlayers) {
    if (!player.active) continue;
    if (!player.team) continue;
    if (!isOffensePosition(player.position)) continue;
    // Without an order there is no chart position to report.
    if (player.depthChartOrder === null) continue;

    const key = normalizePlayerKey(player.fullName, player.position, "");
    const board = boardByKey.get(key) ?? null;
    const previousTeam = previousTeamByKey.get(key) ?? null;

    const entry: DepthPlayer = {
      sleeperId: player.playerId,
      espnId: board?.espnId ?? player.espnId,
      fullName: player.fullName,
      position: player.position,
      team: player.team,
      depthSlot: player.depthChartPosition ?? player.position,
      depthOrder: player.depthChartOrder,
      yearsExp: player.yearsExp,
      injuryStatus: player.injuryStatus,
      newness: classifyNewness(player.yearsExp, previousTeam, player.team),
      previousTeam,
      onBoard: board !== null,
      espnRank: board?.espnRankPPR ?? null,
      projectedPoints: board?.projectedPoints ?? null,
    };

    const list = byTeam.get(player.team);
    if (list) list.push(entry);
    else byTeam.set(player.team, [entry]);
  }

  const charts: TeamDepthChart[] = [];

  for (const [team, players] of byTeam) {
    const positions = OFFENSE_POSITIONS.map((position) => {
      const atPosition = players
        .filter((player) => player.position === position)
        // Depth order first, then alignment, so a team's three starting
        // receivers (LWR1/RWR1/SWR1) group ahead of the second string.
        .sort(
          (a, b) =>
            a.depthOrder - b.depthOrder ||
            slotRank(a.depthSlot) - slotRank(b.depthSlot) ||
            a.fullName.localeCompare(b.fullName),
        );
      return { position, players: atPosition };
    });

    charts.push({
      team,
      positions,
      rookies: players.filter((player) => player.newness === "rookie").length,
      newcomers: players.filter((player) => player.newness === "new-to-team")
        .length,
    });
  }

  return charts.sort((a, b) => a.team.localeCompare(b.team));
}
