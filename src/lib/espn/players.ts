import type { Position } from "@/types/player";
import { espnFetch } from "./client";

const POSITION_ID_MAP: Record<number, Position> = {
  1: "QB",
  2: "RB",
  3: "WR",
  4: "TE",
  5: "K",
  16: "DST",
};

const PRO_TEAM_MAP: Record<number, string> = {
  0: "FA",
  1: "ATL",
  2: "BUF",
  3: "CHI",
  4: "CIN",
  5: "CLE",
  6: "DAL",
  7: "DEN",
  8: "DET",
  9: "GB",
  10: "TEN",
  11: "IND",
  12: "KC",
  13: "LV",
  14: "LAR",
  15: "MIA",
  16: "MIN",
  17: "NE",
  18: "NO",
  19: "NYG",
  20: "NYJ",
  21: "PHI",
  22: "ARI",
  23: "PIT",
  24: "LAC",
  25: "SF",
  26: "SEA",
  27: "TB",
  28: "WSH",
  29: "CAR",
  30: "JAX",
  33: "BAL",
  34: "HOU",
};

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
        espnAdp: rawAdp && rawAdp > 0 ? rawAdp : null,
        projectedPoints: projected?.appliedTotal ?? 0,
        injuryStatus: player.injuryStatus ?? null,
        seasonOutlook: player.seasonOutlook ?? null,
      };
    })
    .filter((player): player is EspnPlayer => player !== null)
    .sort((a, b) => a.espnRankPPR - b.espnRankPPR);
}
