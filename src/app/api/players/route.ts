import { getConsensusRankings } from "@/lib/consensus/fantasyPros";
import { getPlayerPool } from "@/lib/espn/players";
import { mergePlayers } from "@/lib/merge/mergePlayers";
import { NextResponse } from "next/server";

const LEAGUE_ID = process.env.ESPN_LEAGUE_ID ?? "1234567";
const SEASON_ID = Number(process.env.ESPN_SEASON_ID ?? "2026");

export async function GET() {
  const [espnPlayers, consensusRankings] = await Promise.all([
    getPlayerPool(LEAGUE_ID, SEASON_ID, 500),
    getConsensusRankings().catch(() => []),
  ]);

  return NextResponse.json(mergePlayers(espnPlayers, consensusRankings));
}
