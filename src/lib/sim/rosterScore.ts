import type { Position } from "@/types/player";
import { FLEX_POSITIONS, type SimPlayer, type StarterSlots } from "./types";

export interface RosterScore {
  /** Projected points of the optimal starting lineup this roster can field. */
  startingPoints: number;
  /** Starting slots left empty — a 10-round roster will often have some. */
  unfilledSlots: number;
  counts: Record<Position, number>;
}

const ALL_POSITIONS: Position[] = ["QB", "RB", "WR", "TE", "DST", "K"];

/**
 * Scores a roster by the best starting lineup it can field.
 *
 * Only skill starters count. Over a 10-round horizon nobody drafts a defense
 * or kicker, so including those slots would dock every strategy by the same
 * constant and tell us nothing.
 */
export function scoreRoster(
  roster: SimPlayer[],
  slots: StarterSlots,
): RosterScore {
  const counts = Object.fromEntries(
    ALL_POSITIONS.map((position) => [position, 0]),
  ) as Record<Position, number>;
  for (const player of roster) counts[player.position] += 1;

  const byPosition = new Map<Position, SimPlayer[]>();
  for (const player of roster) {
    const list = byPosition.get(player.position) ?? [];
    list.push(player);
    byPosition.set(player.position, list);
  }
  // Copy before sorting — callers keep using their roster array.
  for (const list of byPosition.values()) {
    list.sort((a, b) => b.projectedPoints - a.projectedPoints);
  }

  const used = new Set<number>();
  let startingPoints = 0;
  let unfilledSlots = 0;

  function fill(position: Position, count: number) {
    const list = byPosition.get(position) ?? [];
    let taken = 0;
    for (const player of list) {
      if (taken === count) break;
      if (used.has(player.espnId)) continue;
      used.add(player.espnId);
      startingPoints += player.projectedPoints;
      taken += 1;
    }
    unfilledSlots += count - taken;
  }

  fill("QB", slots.QB);
  fill("RB", slots.RB);
  fill("WR", slots.WR);
  fill("TE", slots.TE);

  // Flex takes the best leftover from the flex-eligible positions only.
  let flexTaken = 0;
  const flexPool = FLEX_POSITIONS.flatMap(
    (position) => byPosition.get(position) ?? [],
  )
    .filter((player) => !used.has(player.espnId))
    .sort((a, b) => b.projectedPoints - a.projectedPoints);

  for (const player of flexPool) {
    if (flexTaken === slots.FLEX) break;
    used.add(player.espnId);
    startingPoints += player.projectedPoints;
    flexTaken += 1;
  }
  unfilledSlots += slots.FLEX - flexTaken;

  return { startingPoints, unfilledSlots, counts };
}
