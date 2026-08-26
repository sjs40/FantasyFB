import { normalizePlayerKey } from "@/lib/matching/normalizeName";

const RANKINGS_URL =
  "https://www.fantasypros.com/nfl/rankings/ppr-cheatsheets.php";

export interface ConsensusRanking {
  key: string;
  consensusRank: number;
}

interface FantasyProsPlayer {
  player_name: string;
  player_position_id: string;
  player_team_id: string;
  rank_ecr: number;
}

export async function getConsensusRankings(): Promise<ConsensusRanking[]> {
  const response = await fetch(RANKINGS_URL, { cache: "no-store" });
  if (!response.ok) {
    throw new Error(`FantasyPros rankings request failed: ${response.status}`);
  }

  const html = await response.text();
  const match = html.match(/var\s+ecrData\s*=\s*(\{[\s\S]*?\});/);

  if (!match) {
    throw new Error(
      "Could not find ecrData in FantasyPros page — page markup may have changed, " +
        "inspect https://www.fantasypros.com/nfl/rankings/ppr-cheatsheets.php manually",
    );
  }

  const parsed = JSON.parse(match[1]) as { players: FantasyProsPlayer[] };

  return parsed.players.map((player) => ({
    key: normalizePlayerKey(
      player.player_name,
      player.player_position_id,
      player.player_team_id,
    ),
    consensusRank: player.rank_ecr,
  }));
}
