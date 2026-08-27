import { assignTiers } from "@/lib/tiers/clusterTiers";
import type { MergedPlayer, Position } from "@/types/player";

export interface RoundTargetTier {
  tier: number;
  startRank: number;
  endRank: number;
  startRound: number;
  endRound: number;
  topPlayer: string;
  playerCount: number;
}

export function computeRoundTargets(
  players: MergedPlayer[],
  position: Position,
  teamCount: number,
): RoundTargetTier[] {
  if (teamCount <= 0) return [];
  const list = players
    .filter((player) => player.position === position)
    .toSorted((a, b) => a.espnRankPPR - b.espnRankPPR);

  // player.tier is assigned elsewhere against a projectedPoints-sorted order, which can
  // disagree with espnRankPPR order — grouping by that stale value here can make the same
  // tier number reappear in two separate, non-adjacent groups. Re-derive tiers directly
  // against this list's own order so grouping stays monotonic (and keys stay unique).
  const tierByEspnId = assignTiers(
    list.map((player) => ({ key: String(player.espnId), projectedPoints: player.projectedPoints })),
  );

  const tiers: RoundTargetTier[] = [];
  let current: MergedPlayer[] = [];

  function flush() {
    if (current.length === 0) return;
    const startRank = current[0].espnRankPPR;
    const endRank = current[current.length - 1].espnRankPPR;
    tiers.push({
      tier: tierByEspnId.get(String(current[0].espnId)) ?? tiers.length + 1,
      startRank,
      endRank,
      startRound: Math.ceil(startRank / teamCount),
      endRound: Math.ceil(endRank / teamCount),
      topPlayer: current[0].fullName,
      playerCount: current.length,
    });
    current = [];
  }

  for (const player of list) {
    const playerTier = tierByEspnId.get(String(player.espnId));
    const lastTier =
      current.length > 0 ? tierByEspnId.get(String(current[current.length - 1].espnId)) : playerTier;
    if (current.length > 0 && lastTier !== playerTier) flush();
    current.push(player);
  }
  flush();
  return tiers;
}
