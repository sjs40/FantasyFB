import type { ConsensusRanking } from "@/lib/consensus/fantasyPros";
import { computeEdge } from "@/lib/edge/computeEdge";
import type { EspnPlayer } from "@/lib/espn/players";
import { normalizePlayerKey } from "@/lib/matching/normalizeName";
import { assignTiers } from "@/lib/tiers/clusterTiers";
import type { MergedPlayer } from "@/types/player";

export function mergePlayers(
  espnPlayers: EspnPlayer[],
  consensusRankings: ConsensusRanking[],
): MergedPlayer[] {
  const consensusByKey = new Map(
    consensusRankings.map((ranking) => [ranking.key, ranking.consensusRank]),
  );
  const playersByPosition = new Map<string, EspnPlayer[]>();

  for (const player of espnPlayers) {
    const players = playersByPosition.get(player.position) ?? [];
    players.push(player);
    playersByPosition.set(player.position, players);
  }

  const tierByEspnId = new Map<number, number>();
  for (const players of playersByPosition.values()) {
    const sorted = [...players].sort(
      (a, b) => b.projectedPoints - a.projectedPoints,
    );
    const tiers = assignTiers(
      sorted.map((player) => ({
        key: String(player.espnId),
        projectedPoints: player.projectedPoints,
      })),
    );

    for (const player of sorted) {
      tierByEspnId.set(player.espnId, tiers.get(String(player.espnId)) ?? 1);
    }
  }

  return espnPlayers.map((player) => {
    const key = normalizePlayerKey(
      player.fullName,
      player.position,
      player.proTeam,
    );
    const consensusRank = consensusByKey.get(key) ?? null;

    return {
      ...player,
      consensusRank,
      edge: computeEdge(player.espnRankPPR, consensusRank),
      tier: tierByEspnId.get(player.espnId) ?? 1,
      vorp: 0,
      byeWeek: null,
    };
  });
}
