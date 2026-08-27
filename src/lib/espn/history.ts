import { ESPN_ROOT, espnFetchOptional } from "./client";

export interface HistoricalPick {
  seasonId: number;
  /** Stable owner GUID — the only identity that survives across seasons. */
  memberId: string;
  teamId: number;
  overallPickNumber: number;
  roundId: number;
  playerId: number;
  autoDrafted: boolean;
  keeper: boolean;
}

export interface HistoricalDraft {
  seasonId: number;
  teamCount: number;
  totalPicks: number;
  rounds: number;
  picks: HistoricalPick[];
  memberNames: Record<string, string>;
  teamIdByMemberId: Record<string, number>;
}

interface RawPick {
  overallPickNumber?: number;
  roundId?: number;
  teamId?: number;
  playerId?: number;
  memberId?: string;
  autoDraftTypeId?: number;
  keeper?: boolean;
}

interface RawLeague {
  seasonId?: number;
  settings?: { size?: number };
  draftDetail?: { picks?: RawPick[] };
  teams?: Array<{ id?: number; primaryOwner?: string }>;
  members?: Array<{
    id?: string;
    firstName?: string;
    lastName?: string;
    displayName?: string;
  }>;
}

function memberDisplayName(member: NonNullable<RawLeague["members"]>[number]): string {
  const realName = `${member.firstName ?? ""} ${member.lastName ?? ""}`.trim();
  return realName || member.displayName || "Unknown manager";
}

/**
 * Normalizes an ESPN `leagueHistory` payload into a draft record.
 *
 * The endpoint returns an array of league objects; a bare object is accepted
 * too so callers do not have to care.
 */
export function parseHistoricalDraft(
  raw: unknown,
  seasonId: number,
): HistoricalDraft | null {
  const league = (Array.isArray(raw) ? raw[0] : raw) as RawLeague | undefined;
  if (!league || typeof league !== "object") return null;

  const rawPicks = league.draftDetail?.picks;
  if (!Array.isArray(rawPicks)) return null;

  const resolvedSeason = league.seasonId ?? seasonId;

  const teamIdByMemberId: Record<string, number> = {};
  const memberIdByTeamId = new Map<number, string>();
  for (const team of league.teams ?? []) {
    if (team.primaryOwner && team.id !== undefined) {
      teamIdByMemberId[team.primaryOwner] = team.id;
      memberIdByTeamId.set(team.id, team.primaryOwner);
    }
  }

  const picks: HistoricalPick[] = rawPicks
    .map((pick): HistoricalPick | null => {
      // Team defenses are encoded as negative ids (Eagles D/ST is -16021), so
      // only a literally absent or zero id means "no player".
      const playerId = pick.playerId ?? 0;
      if (playerId === 0) return null;

      // ESPN omits memberId on autodrafted picks; the team still identifies
      // the owner, and we need those picks in order to exclude them.
      const memberId =
        pick.memberId ??
        (pick.teamId !== undefined ? memberIdByTeamId.get(pick.teamId) : undefined);
      if (!memberId) return null;

      return {
        seasonId: resolvedSeason,
        memberId,
        teamId: pick.teamId ?? 0,
        overallPickNumber: pick.overallPickNumber ?? 0,
        roundId: pick.roundId ?? 0,
        playerId,
        // Anything ESPN auto-picked reflects ESPN's algorithm, not the manager.
        autoDrafted: (pick.autoDraftTypeId ?? 0) !== 0,
        keeper: pick.keeper === true,
      };
    })
    .filter((pick): pick is HistoricalPick => pick !== null);

  const memberNames: Record<string, string> = {};
  for (const member of league.members ?? []) {
    if (member.id) memberNames[member.id] = memberDisplayName(member);
  }

  return {
    seasonId: resolvedSeason,
    teamCount: league.settings?.size ?? 0,
    totalPicks: picks.length,
    rounds: picks.reduce((max, pick) => Math.max(max, pick.roundId), 0),
    picks,
    memberNames,
    teamIdByMemberId,
  };
}

export async function getHistoricalDraft(
  leagueId: string,
  seasonId: number,
): Promise<HistoricalDraft | null> {
  const url =
    `${ESPN_ROOT}/leagueHistory/${leagueId}` +
    `?seasonId=${seasonId}&view=mDraftDetail&view=mTeam&view=mSettings`;

  const raw = await espnFetchOptional(url).catch(() => null);
  if (raw === null) return null;
  return parseHistoricalDraft(raw, seasonId);
}

/** Fetches whichever of the requested seasons actually exist. */
export async function getAvailableHistory(
  leagueId: string,
  seasons: number[],
): Promise<HistoricalDraft[]> {
  const drafts = await Promise.all(
    seasons.map((seasonId) => getHistoricalDraft(leagueId, seasonId)),
  );
  return drafts.filter(
    (draft): draft is HistoricalDraft => draft !== null && draft.picks.length > 0,
  );
}
