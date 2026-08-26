import type { RosterSlotCounts } from "@/types/player";
import { espnFetch } from "./client";

const SLOT_ID_MAP: Record<string, keyof RosterSlotCounts> = {
  "0": "QB",
  "2": "RB",
  "4": "WR",
  "6": "TE",
  "16": "DST",
  "17": "K",
  "20": "BENCH",
  "23": "FLEX",
};

export interface LeagueSettings {
  leagueId: string;
  seasonId: number;
  teamCount: number;
  rosterSlots: RosterSlotCounts;
  teams: TeamInfo[];
}

export interface TeamInfo {
  teamId: number;
  teamName: string;
}

interface EspnSettingsResponse {
  settings: {
    size: number;
    rosterSettings: {
      lineupSlotCounts: Record<string, number>;
    };
  };
  teams?: Array<{
    id: number;
    name?: string;
    location?: string;
    nickname?: string;
  }>;
}

export async function getLeagueSettings(
  leagueId: string,
  seasonId: number,
): Promise<LeagueSettings> {
  const data = (await espnFetch(leagueId, seasonId, {
    view: ["mSettings", "mTeam"],
  })) as EspnSettingsResponse;

  const rosterSlots: RosterSlotCounts = {
    QB: 0,
    RB: 0,
    WR: 0,
    TE: 0,
    FLEX: 0,
    DST: 0,
    K: 0,
    BENCH: 0,
  };

  for (const [slotId, count] of Object.entries(
    data.settings.rosterSettings.lineupSlotCounts,
  )) {
    const slot = SLOT_ID_MAP[slotId];
    if (slot && count > 0) {
      rosterSlots[slot] += count;
    }
  }

  const teams: TeamInfo[] = (data.teams ?? []).map((team) => ({
    teamId: team.id,
    teamName:
      team.name ||
      `${team.location ?? ""} ${team.nickname ?? ""}`.trim() ||
      `Team ${team.id}`,
  }));

  return {
    leagueId,
    seasonId,
    teamCount: data.settings.size,
    rosterSlots,
    teams,
  };
}
