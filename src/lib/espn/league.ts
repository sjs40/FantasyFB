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

export interface LeagueSettings extends DraftSettingsSummary {
  leagueId: string;
  seasonId: number;
  teamCount: number;
  rosterSlots: RosterSlotCounts;
  teams: TeamInfo[];
  scoringSettings: ScoringSettings;
  scoringWarnings: string[];
}

export interface DraftSettingsSummary {
  /** Team ids in draft-slot order — index 0 holds slot 1. */
  pickOrder: number[];
  draftDate: number | null;
  draftType: string | null;
  /** Total rounds, i.e. one pick per roster spot. */
  rounds: number;
}

interface RawDraftSettings {
  type?: string;
  date?: number;
  pickOrder?: number[];
}

export function parseDraftSettings(
  raw: RawDraftSettings | undefined,
  rosterSlots: RosterSlotCounts,
): DraftSettingsSummary {
  const rounds =
    rosterSlots.QB +
    rosterSlots.RB +
    rosterSlots.WR +
    rosterSlots.TE +
    rosterSlots.FLEX +
    rosterSlots.DST +
    rosterSlots.K +
    rosterSlots.BENCH;

  return {
    pickOrder: raw?.pickOrder ?? [],
    draftDate: raw?.date ?? null,
    draftType: raw?.type ?? null,
    rounds,
  };
}

export interface TeamInfo {
  teamId: number;
  teamName: string;
}

export interface ScoringSettings {
  pointsByStatId: Record<number, number>;
}

const STANDARD_PPR_BASELINE: Record<number, { label: string; expected: number }> = {
  53: { label: "Reception", expected: 1 },
  4: { label: "Passing TD", expected: 4 },
  20: { label: "Interception thrown", expected: -2 },
  3: { label: "Passing yards (per yard)", expected: 0.04 },
  24: { label: "Rushing yards (per yard)", expected: 0.1 },
  25: { label: "Rushing TD", expected: 6 },
  42: { label: "Receiving yards (per yard)", expected: 0.1 },
  43: { label: "Receiving TD", expected: 6 },
  72: { label: "Fumble lost", expected: -2 },
};

export function diffFromStandardPPR(scoring: ScoringSettings): string[] {
  const warnings: string[] = [];
  for (const [statId, baseline] of Object.entries(STANDARD_PPR_BASELINE)) {
    const actual = scoring.pointsByStatId[Number(statId)];
    if (actual === undefined) continue;
    if (Math.abs(actual - baseline.expected) > 0.001) {
      warnings.push(
        `${baseline.label}: your league uses ${actual} pts (standard PPR is ${baseline.expected})`,
      );
    }
  }
  return warnings;
}

interface EspnSettingsResponse {
  settings: {
    size: number;
    rosterSettings: {
      lineupSlotCounts: Record<string, number>;
    };
    scoringSettings: {
      scoringItems: Array<{ statId: number; points: number }>;
    };
    draftSettings?: RawDraftSettings;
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

  const scoringSettings: ScoringSettings = {
    pointsByStatId: Object.fromEntries(
      data.settings.scoringSettings.scoringItems.map((item) => [item.statId, item.points]),
    ),
  };
  const scoringWarnings = diffFromStandardPPR(scoringSettings);

  return {
    leagueId,
    seasonId,
    teamCount: data.settings.size,
    rosterSlots,
    teams,
    scoringSettings,
    scoringWarnings,
    ...parseDraftSettings(data.settings.draftSettings, rosterSlots),
  };
}
