import { NextResponse } from "next/server";
import { getConsensusRankings } from "@/lib/consensus/fantasyPros";
import { getPlayerPool } from "@/lib/espn/players";
import { getLeagueSettings } from "@/lib/espn/league";
import { getCurrentMembers } from "@/lib/espn/members";
import { getAvailableHistory } from "@/lib/espn/history";
import { getPreseasonRanks } from "@/lib/espn/historicalRanks";
import { getSeasonPlayerIndex } from "@/lib/espn/seasonPlayers";
import { mergePlayers } from "@/lib/merge/mergePlayers";
import { buildManagerProfiles, type ManagerProfile } from "@/lib/history/managerProfile";
import { runSimulations } from "@/lib/sim/runSimulations";
import type { SimPlayer } from "@/lib/sim/types";
import type { Position } from "@/types/player";

export const dynamic = "force-dynamic";
/** Simulating is CPU-bound; give it room beyond the default. */
export const maxDuration = 60;

const DEFAULT_ROUNDS = 10;
const DEFAULT_SIMS = 400;
const MAX_SIMS = 2000;
const POOL_SIZE = 400;

export async function GET(request: Request) {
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

  const params = new URL(request.url).searchParams;
  const rounds = clamp(Number(params.get("rounds")) || DEFAULT_ROUNDS, 1, 16);
  const sims = clamp(Number(params.get("sims")) || DEFAULT_SIMS, 1, MAX_SIMS);
  const requestedSlot = Number(params.get("slot"));

  try {
    const startedAt = Date.now();

    const [espnPlayers, consensus, settings, members] = await Promise.all([
      getPlayerPool(leagueId, seasonId, POOL_SIZE),
      getConsensusRankings().catch(() => []),
      getLeagueSettings(leagueId, seasonId),
      getCurrentMembers(leagueId, seasonId).catch(() => []),
    ]);

    const merged = mergePlayers(espnPlayers, consensus);

    // ADP is the draft-position centre; ESPN rank stands in when it is absent.
    const players: SimPlayer[] = merged
      .map((player) => ({
        espnId: player.espnId,
        fullName: player.fullName,
        position: player.position,
        projectedPoints: player.projectedPoints,
        adp:
          player.espnAdp != null && player.espnAdp > 0
            ? player.espnAdp
            : player.espnRankPPR,
        tier: player.tier,
      }))
      .sort((a, b) => a.adp - b.adp);

    const profiles = await buildProfiles(leagueId, seasonId, members);
    const profileByMemberId = new Map(
      profiles.map((profile) => [profile.memberId, profile]),
    );
    const profileByTeamId = new Map<number, ManagerProfile>();
    for (const profile of profiles) {
      if (profile.currentTeamId !== null) {
        profileByTeamId.set(profile.currentTeamId, profile);
      }
    }

    const teamCount = settings.teamCount || 12;
    const pickOrder = settings.pickOrder;

    // Slot 1 by default — the user's seat under the published order.
    const mySlot = clamp(
      Number.isFinite(requestedSlot) && requestedSlot > 0 ? requestedSlot : 1,
      1,
      teamCount,
    );

    const profileBySlot: Array<ManagerProfile | null> = Array.from(
      { length: teamCount },
      (_, index) => {
        const teamId = pickOrder[index];
        return teamId === undefined
          ? null
          : (profileByTeamId.get(teamId) ?? null);
      },
    );

    const starterSlots = {
      QB: settings.rosterSlots.QB,
      RB: settings.rosterSlots.RB,
      WR: settings.rosterSlots.WR,
      TE: settings.rosterSlots.TE,
      FLEX: settings.rosterSlots.FLEX,
    };

    const result = runSimulations({
      players,
      mySlot,
      teamCount,
      rounds,
      starterSlots,
      profileBySlot,
      sims,
    });

    return NextResponse.json({
      ...result,
      teamCount,
      starterSlots,
      elapsedMs: Date.now() - startedAt,
      opponentsModelled: profileBySlot.filter(Boolean).length,
      profiledManagers: profileByMemberId.size,
      poolSize: players.length,
      myTeamId: pickOrder[mySlot - 1] ?? null,
      teams: settings.teams,
      pickOrder,
    });
  } catch (error) {
    return NextResponse.json(
      { error: `Simulation failed: ${String(error)}` },
      { status: 500 },
    );
  }
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

/**
 * Manager profiles, or an empty list when a league has no usable history —
 * the simulation still runs, with opponents driven purely by the board.
 */
async function buildProfiles(
  leagueId: string,
  seasonId: number,
  members: Awaited<ReturnType<typeof getCurrentMembers>>,
): Promise<ManagerProfile[]> {
  if (members.length === 0) return [];

  try {
    const drafts = await getAvailableHistory(leagueId, [
      seasonId - 1,
      seasonId - 2,
      seasonId - 3,
    ]);
    if (drafts.length === 0) return [];

    const [indexes, rankEntries] = await Promise.all([
      Promise.all(drafts.map((draft) => getSeasonPlayerIndex(draft.seasonId))),
      Promise.all(
        drafts.map(async (draft) => {
          const ranks = await getPreseasonRanks(leagueId, draft.seasonId, 600);
          return [draft.seasonId, ranks] as const;
        }),
      ),
    ]);

    const positionByPlayerId = new Map<number, Position | null>();
    for (const index of indexes) {
      for (const [playerId, info] of index) {
        positionByPlayerId.set(playerId, info.position);
      }
    }

    return buildManagerProfiles({
      drafts,
      positionByPlayerId,
      ranksBySeason: new Map(rankEntries),
      currentMembers: members,
    });
  } catch {
    return [];
  }
}
