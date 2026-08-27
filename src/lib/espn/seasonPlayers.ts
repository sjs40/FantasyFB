import type { Position } from "@/types/player";
import { ESPN_ROOT, espnFetchOptional } from "./client";
import { positionFromId } from "./positions";
import { PRO_TEAM_MAP } from "./proTeams";

export interface SeasonPlayerInfo {
  playerId: number;
  fullName: string;
  position: Position | null;
  /** The team they were on that season; null for free agents. */
  proTeam: string | null;
}

interface RawSeasonPlayer {
  id?: number;
  fullName?: string;
  firstName?: string;
  lastName?: string;
  defaultPositionId?: number;
  proTeamId?: number;
}

/**
 * Every player who existed in a given season, keyed by ESPN player id.
 *
 * Historical draft picks carry only a player id, so this is what turns a prior
 * draft into something positional. The league-scoped player endpoint only
 * returns a ranked slice, hence the season-wide endpoint here.
 */
export async function getSeasonPlayerIndex(
  seasonId: number,
): Promise<Map<number, SeasonPlayerInfo>> {
  const url = `${ESPN_ROOT}/seasons/${seasonId}/players?scoringPeriodId=0&view=players_wl`;
  const raw = await espnFetchOptional(url, {
    "x-fantasy-filter": JSON.stringify({ filterActive: { value: true } }),
  }).catch(() => null);

  const index = new Map<number, SeasonPlayerInfo>();
  if (!Array.isArray(raw)) return index;

  for (const player of raw as RawSeasonPlayer[]) {
    if (typeof player.id !== "number") continue;
    const fullName =
      player.fullName ||
      `${player.firstName ?? ""} ${player.lastName ?? ""}`.trim() ||
      `Player ${player.id}`;
    const proTeam = PRO_TEAM_MAP[player.proTeamId ?? -1] ?? null;
    index.set(player.id, {
      playerId: player.id,
      fullName,
      position: positionFromId(player.defaultPositionId ?? -1),
      // "FA" means they were not on a roster, which is not a previous team.
      proTeam: proTeam === "FA" ? null : proTeam,
    });
  }

  return index;
}
