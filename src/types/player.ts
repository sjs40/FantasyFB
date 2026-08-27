export type Position = "QB" | "RB" | "WR" | "TE" | "DST" | "K";

export interface RosterSlotCounts {
  QB: number;
  RB: number;
  WR: number;
  TE: number;
  FLEX: number;
  DST: number;
  K: number;
  BENCH: number;
}

import type { EspnPlayer } from "@/lib/espn/players";

export interface MergedPlayer extends EspnPlayer {
  consensusRank: number | null;
  edge: number | null;
  tier: number;
  vorp: number;
  byeWeek: number | null;
}
