import type { MergedPlayer, Position, RosterSlotCounts } from "@/types/player";

export interface FlexShare {
  RB: number;
  WR: number;
  TE: number;
}

export const DEFAULT_FLEX_SHARE: FlexShare = { RB: 0.5, WR: 0.4, TE: 0.1 };

const VORP_POSITIONS: Position[] = ["QB", "RB", "WR", "TE", "DST", "K"];

export function computeReplacementRanks(
  teamCount: number,
  rosterSlots: RosterSlotCounts,
  flexShare: FlexShare = DEFAULT_FLEX_SHARE,
): Record<Position, number> {
  const ranks = {} as Record<Position, number>;
  for (const position of VORP_POSITIONS) {
    const starters = teamCount * (rosterSlots[position] ?? 0);
    const flexBonus =
      position === "RB" || position === "WR" || position === "TE"
        ? Math.round(teamCount * rosterSlots.FLEX * flexShare[position])
        : 0;
    ranks[position] = starters + flexBonus;
  }
  return ranks;
}

export function computeVorp(
  players: MergedPlayer[],
  teamCount: number,
  rosterSlots: RosterSlotCounts,
  flexShare: FlexShare = DEFAULT_FLEX_SHARE,
): Map<number, number> {
  const replacementRanks = computeReplacementRanks(teamCount, rosterSlots, flexShare);
  const byPosition = new Map<Position, MergedPlayer[]>();
  for (const player of players) {
    const list = byPosition.get(player.position) ?? [];
    list.push(player);
    byPosition.set(player.position, list);
  }
  for (const list of byPosition.values()) {
    list.sort((a, b) => b.projectedPoints - a.projectedPoints);
  }

  const replacementPoints = new Map<Position, number>();
  for (const [position, list] of byPosition) {
    const rank = replacementRanks[position] ?? list.length;
    // Replacement level is the first player beyond the projected starter pool.
    const replacementIndex = Math.min(Math.max(rank, 0), list.length - 1);
    replacementPoints.set(position, list[replacementIndex]?.projectedPoints ?? 0);
  }

  const vorpByEspnId = new Map<number, number>();
  for (const player of players) {
    const replacement = replacementPoints.get(player.position) ?? 0;
    vorpByEspnId.set(player.espnId, player.projectedPoints - replacement);
  }
  return vorpByEspnId;
}
