import { NextResponse } from "next/server";
import { getLeagueSettings } from "@/lib/espn/league";

const LEAGUE_ID = process.env.ESPN_LEAGUE_ID ?? "1234567";
const SEASON_ID = Number(process.env.ESPN_SEASON_ID ?? "2026");

export async function GET() {
  const settings = await getLeagueSettings(LEAGUE_ID, SEASON_ID);
  return NextResponse.json(settings);
}
