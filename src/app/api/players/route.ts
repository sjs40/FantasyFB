import { getConsensusRankings } from "@/lib/consensus/fantasyPros";
import { getPlayerPool } from "@/lib/espn/players";
import { getProTeamByeWeeks } from "@/lib/espn/schedule";
import { mergePlayers } from "@/lib/merge/mergePlayers";
import { NextResponse } from "next/server";

const LEAGUE_ID = process.env.ESPN_LEAGUE_ID ?? "1234567";
const SEASON_ID = Number(process.env.ESPN_SEASON_ID ?? "2026");

export async function GET() {
  const [espnPlayers, consensusRankings, byeWeeksByProTeam] = await Promise.all([
    getPlayerPool(LEAGUE_ID, SEASON_ID, 500),
    getConsensusRankings().catch(() => []),
    getProTeamByeWeeks(SEASON_ID).catch(() => new Map<string, number>()),
  ]);

  const merged = mergePlayers(espnPlayers, consensusRankings);
  return NextResponse.json(
    merged.map((player) => ({
      ...player,
      byeWeek: byeWeeksByProTeam.get(player.proTeam) ?? null,
    })),
  );
}
