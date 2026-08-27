import { getConsensusRankings } from "@/lib/consensus/fantasyPros";
import { getPlayerPool } from "@/lib/espn/players";
import { getProTeamByeWeeks } from "@/lib/espn/schedule";
import { getLeagueSettings } from "@/lib/espn/league";
import { mergePlayers } from "@/lib/merge/mergePlayers";
import { computeVorp } from "@/lib/valuation/replacementLevel";
import { NextResponse } from "next/server";

export async function GET() {
  const leagueId = process.env.ESPN_LEAGUE_ID;
  const seasonId = Number(process.env.ESPN_SEASON_ID);

  if (!leagueId || !Number.isFinite(seasonId)) {
    return NextResponse.json(
      { error: "Missing ESPN_LEAGUE_ID or ESPN_SEASON_ID. Set them in .env.local — see .env.example." },
      { status: 500 },
    );
  }

  const [espnPlayers, consensusRankings, byeWeeksByProTeam, leagueSettings] = await Promise.all([
    getPlayerPool(leagueId, seasonId, 500),
    getConsensusRankings().catch(() => []),
    getProTeamByeWeeks(seasonId).catch(() => new Map<string, number>()),
    getLeagueSettings(leagueId, seasonId),
  ]);

  const merged = mergePlayers(espnPlayers, consensusRankings);
  const vorpByEspnId = computeVorp(merged, leagueSettings.teamCount, leagueSettings.rosterSlots);
  return NextResponse.json(
    merged.map((player) => ({
      ...player,
      vorp: vorpByEspnId.get(player.espnId) ?? 0,
      byeWeek: byeWeeksByProTeam.get(player.proTeam) ?? null,
    })),
  );
}
