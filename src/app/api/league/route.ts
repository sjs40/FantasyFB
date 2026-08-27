import { NextResponse } from "next/server";
import { getLeagueSettings } from "@/lib/espn/league";

export async function GET() {
  const leagueId = process.env.ESPN_LEAGUE_ID;
  const seasonId = Number(process.env.ESPN_SEASON_ID);

  if (!leagueId || !Number.isFinite(seasonId)) {
    return NextResponse.json(
      { error: "Missing ESPN_LEAGUE_ID or ESPN_SEASON_ID. Set them in .env.local — see .env.example." },
      { status: 500 },
    );
  }

  const settings = await getLeagueSettings(leagueId, seasonId);
  return NextResponse.json(settings);
}
