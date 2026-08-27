const ESPN_SEASON_BASE = "https://lm-api-reads.fantasy.espn.com/apis/v3/games/ffl/seasons";

interface ProTeamScheduleResponse {
  settings: {
    proTeams: Array<{ abbrev: string; byeWeek: number }>;
  };
}

export async function getProTeamByeWeeks(seasonId: number): Promise<Map<string, number>> {
  const response = await fetch(`${ESPN_SEASON_BASE}/${seasonId}?view=proTeamSchedules`, {
    cache: "no-store",
  });
  if (!response.ok) {
    throw new Error(`ESPN pro team schedule request failed: ${response.status}`);
  }

  const data = (await response.json()) as ProTeamScheduleResponse;
  return new Map(
    data.settings.proTeams
      .filter((team) => team.byeWeek > 0)
      .map((team) => [team.abbrev, team.byeWeek]),
  );
}
