import { getConsensusRankings } from "@/lib/consensus/fantasyPros";
import { getPlayerPool } from "@/lib/espn/players";
import { getProTeamByeWeeks } from "@/lib/espn/schedule";
import { getLeagueSettings } from "@/lib/espn/league";
import { mergePlayers } from "@/lib/merge/mergePlayers";
import { computeVorp } from "@/lib/valuation/replacementLevel";
import { NextResponse } from "next/server";

const LEAGUE_ID = process.env.ESPN_LEAGUE_ID ?? "1234567";
const SEASON_ID = Number(process.env.ESPN_SEASON_ID ?? "2026");

export async function GET() {
  const [espnPlayers, consensusRankings, byeWeeksByProTeam, leagueSettings] = await Promise.all([
    getPlayerPool(LEAGUE_ID, SEASON_ID, 500),
    getConsensusRankings().catch(() => []),
    getProTeamByeWeeks(SEASON_ID).catch(() => new Map<string, number>()),
    getLeagueSettings(LEAGUE_ID, SEASON_ID),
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
