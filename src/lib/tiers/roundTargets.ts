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
  const tiers: RoundTargetTier[] = [];
  let current: MergedPlayer[] = [];

  function flush() {
    if (current.length === 0) return;
    const startRank = current[0].espnRankPPR;
    const endRank = current[current.length - 1].espnRankPPR;
    tiers.push({
      tier: current[0].tier,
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
    if (current.length > 0 && current[current.length - 1].tier !== player.tier) flush();
    current.push(player);
  }
  flush();
  return tiers;
}
