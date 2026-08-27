import type { Position } from "@/types/player";

/** ESPN's `defaultPositionId` values for the positions this app drafts. */
export const POSITION_ID_MAP: Record<number, Position> = {
  1: "QB",
  2: "RB",
  3: "WR",
  4: "TE",
  5: "K",
  16: "DST",
};

export function positionFromId(defaultPositionId: number): Position | null {
  return POSITION_ID_MAP[defaultPositionId] ?? null;
}
