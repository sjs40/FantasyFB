import { ESPN_ROOT, espnFetchOptional } from "./client";

interface RawRankedPlayer {
  player?: {
    id?: number;
    draftRanksByRankType?: { PPR?: { rank?: number } };
  };
}

/**
 * ESPN's preseason PPR rank for each player in a past season.
 *
 * This is the baseline for measuring whether a manager reached. ADP would be
 * the natural choice, but the 2025 season's `averageDraftPosition` is
 * corrupted — every player returns exactly 170.0 — whereas preseason rank is
 * clean in every season checked.
 */
export async function getPreseasonRanks(
  leagueId: string,
  seasonId: number,
  limit = 600,
): Promise<Map<number, number>> {
  const url = `${ESPN_ROOT}/leagueHistory/${leagueId}?seasonId=${seasonId}&view=kona_player_info`;
  const raw = await espnFetchOptional(url, {
    "x-fantasy-filter": JSON.stringify({
      players: {
        limit,
        sortDraftRanks: { sortPriority: 100, sortAsc: true, value: "PPR" },
      },
    }),
  }).catch(() => null);

  const ranks = new Map<number, number>();
  const league = (Array.isArray(raw) ? raw[0] : raw) as
    | { players?: RawRankedPlayer[] }
    | null;
  if (!league?.players) return ranks;

  for (const record of league.players) {
    const id = record.player?.id;
    const rank = record.player?.draftRanksByRankType?.PPR?.rank;
    if (typeof id === "number" && typeof rank === "number" && rank < 9999) {
      ranks.set(id, rank);
    }
  }

  return ranks;
}
