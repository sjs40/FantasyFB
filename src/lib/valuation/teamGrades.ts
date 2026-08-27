import type { DraftPick } from "@/lib/espn/draft";
import type { TeamInfo } from "@/lib/espn/league";
import type { MergedPlayer } from "@/types/player";

export interface TeamGrade {
  teamId: number;
  teamName: string;
  totalVorp: number;
  pickCount: number;
  bestPick: { player: MergedPlayer; vorp: number } | null;
  worstPick: { player: MergedPlayer; vorp: number } | null;
}

export function computeTeamGrades(picks: DraftPick[], players: MergedPlayer[], teams: TeamInfo[]): TeamGrade[] {
  const grades = teams.map((team): TeamGrade => {
    const teamPicks = picks
      .filter((pick) => pick.teamId === team.teamId && pick.playerId !== null)
      .map((pick) => players.find((player) => player.espnId === pick.playerId))
      .filter((player): player is MergedPlayer => Boolean(player))
      .map((player) => ({ player, vorp: player.vorp }));
    const totalVorp = teamPicks.reduce((sum, entry) => sum + entry.vorp, 0);
    const sorted = [...teamPicks].sort((a, b) => b.vorp - a.vorp);
    return {
      teamId: team.teamId,
      teamName: team.teamName,
      totalVorp,
      pickCount: teamPicks.length,
      bestPick: sorted[0] ?? null,
      worstPick: sorted[sorted.length - 1] ?? null,
    };
  });
  return grades.sort((a, b) => b.totalVorp - a.totalVorp);
}
