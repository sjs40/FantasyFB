import type { Position } from "@/types/player";

/**
 * The minimum a player needs for simulation. Deliberately narrower than
 * MergedPlayer so the engine stays cheap to copy and trivial to build in tests.
 */
export interface SimPlayer {
  espnId: number;
  fullName: string;
  position: Position;
  projectedPoints: number;
  /** Draft-position centre; falls back to ESPN rank upstream when ADP is null. */
  adp: number;
  tier: number;
}

/** Starting slots that matter over a 10-round horizon — DST and K never do. */
export interface StarterSlots {
  QB: number;
  RB: number;
  WR: number;
  TE: number;
  FLEX: number;
}

export const FLEX_POSITIONS: Position[] = ["RB", "WR", "TE"];
