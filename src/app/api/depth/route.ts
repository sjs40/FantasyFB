import { NextResponse } from "next/server";
import { getPlayerPool } from "@/lib/espn/players";
import { getSleeperPlayers } from "@/lib/sleeper/client";
import { getSeasonPlayerIndex, type SeasonPlayerInfo } from "@/lib/espn/seasonPlayers";
import { normalizePlayerKey } from "@/lib/matching/normalizeName";
import {
  buildDepthCharts,
  OFFENSE_POSITIONS,
  type BoardPlayer,
} from "@/lib/depth/buildDepthCharts";

/** Depth charts move daily at most, and Sleeper asks callers not to poll. */
export const revalidate = 3600;

const BOARD_SIZE = 500;

export async function GET() {
  const leagueId = process.env.ESPN_LEAGUE_ID;
  const seasonId = Number(process.env.ESPN_SEASON_ID);

  if (!leagueId || !Number.isFinite(seasonId)) {
    return NextResponse.json(
      {
        error:
          "Missing ESPN_LEAGUE_ID or ESPN_SEASON_ID. Set them in .env.local — see .env.example.",
      },
      { status: 500 },
    );
  }

  try {
    const [sleeperPlayers, pool, lastSeason] = await Promise.all([
      getSleeperPlayers(),
      getPlayerPool(leagueId, seasonId, BOARD_SIZE),
      // Last season's rosters are what "new to the team" is measured against.
      getSeasonPlayerIndex(seasonId - 1).catch(() => new Map()),
    ]);

    const boardPlayers: BoardPlayer[] = pool
      .filter((player) =>
        (OFFENSE_POSITIONS as string[]).includes(player.position),
      )
      .map((player) => ({
        espnId: player.espnId,
        fullName: player.fullName,
        position: player.position,
        espnRankPPR: player.espnRankPPR,
        projectedPoints: player.projectedPoints,
      }));

    const previousTeamByKey = buildPreviousTeamIndex(lastSeason);

    const charts = buildDepthCharts({
      sleeperPlayers,
      boardPlayers,
      previousTeamByKey,
    });

    return NextResponse.json({
      charts,
      teamCount: charts.length,
      boardSize: boardPlayers.length,
      previousSeason: seasonId - 1,
      previousSeasonKnown: previousTeamByKey.size,
    });
  } catch (error) {
    return NextResponse.json(
      { error: `Could not load depth charts: ${String(error)}` },
      { status: 500 },
    );
  }
}

/**
 * Maps each of last season's players to the team they played for.
 *
 * The season player index is keyed by ESPN id, but Sleeper players are matched
 * by name, so this re-keys on the shared normalised name.
 */
function buildPreviousTeamIndex(
  index: Map<number, SeasonPlayerInfo>,
): Map<string, string> {
  const byKey = new Map<string, string>();
  for (const info of index.values()) {
    if (!info.position || !info.proTeam) continue;
    byKey.set(
      normalizePlayerKey(info.fullName, info.position, ""),
      info.proTeam,
    );
  }
  return byKey;
}
