import type { Position } from "@/types/player";
import { espnFetch } from "./client";
import { POSITION_ID_MAP } from "./positions";
import { PRO_TEAM_MAP } from "./proTeams";
import { cleanAdp, findSentinelAdpFloor } from "./adp";


export interface EspnPlayer {
  espnId: number;
  fullName: string;
  position: Position;
  proTeam: string;
  espnRankPPR: number;
  espnAdp: number | null;
  projectedPoints: number;
  injuryStatus: string | null;
  seasonOutlook: string | null;
}

interface EspnPlayerRecord {
  player: {
    id: number;
    fullName: string;
    defaultPositionId: number;
    proTeamId: number;
    draftRanksByRankType?: { PPR?: { rank: number } };
    stats?: Array<{
      statSourceId: number;
      statSplitTypeId: number;
      seasonId: number;
      appliedTotal?: number;
    }>;
    injuryStatus?: string | null;
    ownership?: { averageDraftPosition?: number };
    seasonOutlook?: string | null;
  };
}

interface EspnPlayersResponse {
  players: EspnPlayerRecord[];
}

export async function getPlayerPool(
  leagueId: string,
  seasonId: number,
  limit = 500,
): Promise<EspnPlayer[]> {
  const data = (await espnFetch(leagueId, seasonId, {
    view: ["kona_player_info"],
    extraHeaders: {
      "x-fantasy-filter": JSON.stringify({
        players: {
          limit,
          sortDraftRanks: {
            sortPriority: 100,
            sortAsc: true,
            value: "PPR",
          },
        },
      }),
    },
  })) as EspnPlayersResponse;

  // ESPN packs every undrafted player into a synthetic ADP band; find it once
  // so those values can be discarded rather than treated as draft positions.
  const sentinelFloor = findSentinelAdpFloor(
    data.players
      .map(({ player }) => player.ownership?.averageDraftPosition)
      .filter((adp): adp is number => typeof adp === "number"),
  );

  return data.players
    .map(({ player }): EspnPlayer | null => {
      const position = POSITION_ID_MAP[player.defaultPositionId];
      if (!position) return null;

      const projected = player.stats?.find(
        (stat) =>
          stat.statSourceId === 1 &&
          stat.statSplitTypeId === 0 &&
          stat.seasonId === seasonId,
      );
      const rawAdp = player.ownership?.averageDraftPosition;

      return {
        espnId: player.id,
        fullName: player.fullName,
        position,
        proTeam: PRO_TEAM_MAP[player.proTeamId] ?? "FA",
        espnRankPPR: player.draftRanksByRankType?.PPR?.rank ?? 9999,
        espnAdp: cleanAdp(rawAdp ?? null, sentinelFloor),
        projectedPoints: projected?.appliedTotal ?? 0,
        injuryStatus: player.injuryStatus ?? null,
        seasonOutlook: player.seasonOutlook ?? null,
      };
    })
    .filter((player): player is EspnPlayer => player !== null)
    .sort((a, b) => a.espnRankPPR - b.espnRankPPR);
}
