export function assignTiers(
  playersSortedByRank: { key: string; projectedPoints: number }[],
  gapThreshold = 0.15,
): Map<string, number> {
  const tiers = new Map<string, number>();
  let currentTier = 1;

  playersSortedByRank.forEach((player, index) => {
    if (index > 0) {
      const previous = playersSortedByRank[index - 1];
      const drop = previous.projectedPoints - player.projectedPoints;
      const relativeDrop =
        previous.projectedPoints > 0 ? drop / previous.projectedPoints : 0;

      if (relativeDrop > gapThreshold) {
        currentTier += 1;
      }
    }

    tiers.set(player.key, currentTier);
  });

  return tiers;
}
