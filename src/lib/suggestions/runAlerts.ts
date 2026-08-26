export interface RunAlert {
  type: "position-run" | "tier-depleted";
  message: string;
}

export function detectRunAlerts(
  recentPicks: { position: string }[],
  windowSize = 8,
  runThreshold = 4,
): RunAlert[] {
  const window = recentPicks.slice(-windowSize);
  const counts = new Map<string, number>();

  for (const pick of window) {
    counts.set(pick.position, (counts.get(pick.position) ?? 0) + 1);
  }

  const alerts: RunAlert[] = [];
  for (const [position, count] of counts) {
    if (count >= runThreshold) {
      alerts.push({
        type: "position-run",
        message: `${count} of the last ${window.length} picks were ${position} - positional run in progress`,
      });
    }
  }

  return alerts;
}

export function detectTierDepletion(
  remainingPlayersByPosition: Record<string, { tier: number }[]>,
  lowTierThreshold = 2,
): RunAlert[] {
  const alerts: RunAlert[] = [];

  for (const [position, players] of Object.entries(remainingPlayersByPosition)) {
    if (players.length === 0) continue;

    const activeTier = Math.min(...players.map((player) => player.tier));
    const remainingInTier = players.filter(
      (player) => player.tier === activeTier,
    ).length;

    if (remainingInTier <= lowTierThreshold) {
      alerts.push({
        type: "tier-depleted",
        message: `Only ${remainingInTier} ${position} left in tier ${activeTier} - reach or move on`,
      });
    }
  }

  return alerts;
}
