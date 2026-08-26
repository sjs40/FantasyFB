import { espnFetch } from "./client";

export interface DraftPick {
  overallPickNumber: number;
  roundId: number;
  teamId: number;
  playerId: number | null;
}

interface EspnDraftResponse {
  draftDetail: {
    picks: Array<{
      overallPickNumber: number;
      roundId: number;
      teamId: number;
      playerId: number;
    }>;
  };
}

export async function getDraftPicks(
  leagueId: string,
  seasonId: number,
): Promise<DraftPick[]> {
  const data = (await espnFetch(leagueId, seasonId, {
    view: ["mDraftDetail"],
  })) as EspnDraftResponse;

  return data.draftDetail.picks.map((pick) => ({
    overallPickNumber: pick.overallPickNumber,
    roundId: pick.roundId,
    teamId: pick.teamId,
    playerId: pick.playerId > 0 ? pick.playerId : null,
  }));
}
