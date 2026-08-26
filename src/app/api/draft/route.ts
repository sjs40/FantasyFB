import { NextResponse } from "next/server";
import { getDraftPicks } from "@/lib/espn/draft";

const LEAGUE_ID = process.env.ESPN_LEAGUE_ID ?? "1234567";
const SEASON_ID = Number(process.env.ESPN_SEASON_ID ?? "2026");

export async function GET() {
  const picks = await getDraftPicks(LEAGUE_ID, SEASON_ID);
  return NextResponse.json(picks);
}
