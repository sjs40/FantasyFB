import type { RosterSlotCounts } from "@/types/player";

export function scoreForNeed(
  player: { position: string; projectedPoints: number },
  currentRosterCounts: Record<string, number>,
  rosterSlots: RosterSlotCounts,
): number {
  const required =
    (rosterSlots as unknown as Record<string, number>)[player.position] ?? 0;
  const current = currentRosterCounts[player.position] ?? 0;
  const unfilled = Math.max(0, required - current);

  const needMultiplier = 1 + unfilled * 0.15;
  return player.projectedPoints * needMultiplier;
}
