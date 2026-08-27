import type { Position } from "@/types/player";
import type { SimPlayer } from "./types";

export type StrategyId =
  | "best-available"
  | "anchor-rb"
  | "hero-rb"
  | "wr-heavy"
  | "zero-rb";

export interface Strategy {
  id: StrategyId;
  label: string;
  description: string;
  /**
   * Positions to prefer on this pick, best-first. The engine takes the top
   * available player at the first position that still has one; an empty list
   * means no constraint (pure best available).
   */
  preferences: (round: number, roster: SimPlayer[]) => Position[];
}

function countOf(roster: SimPlayer[], position: Position): number {
  return roster.reduce(
    (total, player) => total + (player.position === position ? 1 : 0),
    0,
  );
}

export type PositionLimits = Partial<Record<Position, number>>;

/**
 * How many of each position anyone sensibly rosters, given how many rounds are
 * being drafted.
 *
 * You start one quarterback and one tight end, so over a short horizon a
 * second is a wasted pick — and letting the engine spend picks that way makes
 * every strategy look worse in the same unrealistic direction. Backups only
 * become reasonable once there are enough rounds to afford them. Defenses and
 * kickers go at the very end of a real draft, so inside a short horizon they
 * are simply off the table.
 */
export function positionLimits(rounds: number): PositionLimits {
  const deep = rounds > 12;
  return {
    QB: deep ? 2 : 1,
    TE: deep ? 2 : 1,
    DST: rounds > 14 ? 1 : 0,
    K: rounds > 15 ? 1 : 0,
  };
}

export function isPositionAllowed(
  roster: SimPlayer[],
  position: Position,
  limits: PositionLimits,
): boolean {
  const max = limits[position];
  return max === undefined || countOf(roster, position) < max;
}

export const STRATEGIES: Strategy[] = [
  {
    id: "best-available",
    label: "Best available",
    description:
      "No positional rules — always take the highest-value player left. The control every other strategy is measured against.",
    preferences: () => [],
  },
  {
    id: "anchor-rb",
    label: "Anchor RB",
    description:
      "Running backs with the first two picks, then best available. Buys a stable weekly floor at the position that runs out fastest.",
    preferences: (round) => (round <= 2 ? ["RB"] : []),
  },
  {
    id: "hero-rb",
    label: "Hero RB",
    description:
      "One elite running back in round 1, then receivers in rounds 2 and 3 before opening up.",
    preferences: (round) => {
      if (round === 1) return ["RB"];
      if (round <= 3) return ["WR"];
      return [];
    },
  },
  {
    id: "wr-heavy",
    label: "WR-heavy",
    description:
      "Receivers with the first three picks, leaning on their scoring stability in PPR before addressing back.",
    preferences: (round) => (round <= 3 ? ["WR"] : []),
  },
  {
    id: "zero-rb",
    label: "Zero RB",
    description:
      "No running back until round 5. Loads up on receivers and a tight end while others spend early capital on backs.",
    preferences: (round, roster) => {
      if (round >= 5) return [];
      // Prefer WR, but allow an elite TE to break the tie early.
      return countOf(roster, "TE") === 0 && round >= 3 ? ["WR", "TE"] : ["WR"];
    },
  },
];

export function getStrategy(id: StrategyId): Strategy {
  const strategy = STRATEGIES.find((candidate) => candidate.id === id);
  if (!strategy) throw new Error(`Unknown strategy: ${id}`);
  return strategy;
}
