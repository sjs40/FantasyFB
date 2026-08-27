import { NextResponse } from "next/server";
import { getAvailableHistory } from "@/lib/espn/history";
import { getPreseasonRanks } from "@/lib/espn/historicalRanks";
import { getSeasonPlayerIndex } from "@/lib/espn/seasonPlayers";
import { getCurrentMembers } from "@/lib/espn/members";
import { getLeagueSettings } from "@/lib/espn/league";
import { buildManagerProfiles } from "@/lib/history/managerProfile";
import type { Position } from "@/types/player";

/** Completed drafts never change, so this is safe to cache for a while. */
export const revalidate = 3600;

/** How far back to look for prior drafts before giving up. */
const LOOKBACK_SEASONS = 4;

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
    const priorSeasons = Array.from(
      { length: LOOKBACK_SEASONS },
      (_, index) => seasonId - (index + 1),
    );

    const [drafts, currentMembers, settings] = await Promise.all([
      getAvailableHistory(leagueId, priorSeasons),
      getCurrentMembers(leagueId, seasonId),
      getLeagueSettings(leagueId, seasonId),
    ]);

    // Resolve every drafted player id to a position, and every season to its
    // preseason ranks. Both are per-season lookups, so fetch them in parallel.
    const [playerIndexes, rankEntries] = await Promise.all([
      Promise.all(drafts.map((draft) => getSeasonPlayerIndex(draft.seasonId))),
      Promise.all(
        drafts.map(async (draft) => {
          const ranks = await getPreseasonRanks(leagueId, draft.seasonId, 600);
          return [draft.seasonId, ranks] as const;
        }),
      ),
    ]);

    const positionByPlayerId = new Map<number, Position | null>();
    for (const index of playerIndexes) {
      for (const [playerId, info] of index) {
        positionByPlayerId.set(playerId, info.position);
      }
    }

    const profiles = buildManagerProfiles({
      drafts,
      positionByPlayerId,
      ranksBySeason: new Map(rankEntries),
      currentMembers,
    });

    return NextResponse.json({
      profiles,
      seasons: drafts.map((draft) => draft.seasonId),
      draftsAnalyzed: drafts.map((draft) => ({
        seasonId: draft.seasonId,
        teamCount: draft.teamCount,
        totalPicks: draft.totalPicks,
        autoDrafted: draft.picks.filter((pick) => pick.autoDrafted).length,
      })),
      teams: settings.teams,
      pickOrder: settings.pickOrder,
    });
  } catch (error) {
    return NextResponse.json(
      { error: `Could not load league history: ${String(error)}` },
      { status: 500 },
    );
  }
}
