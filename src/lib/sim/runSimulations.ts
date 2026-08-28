import type { Position } from "@/types/player";
import type { ManagerProfile } from "@/lib/history/managerProfile";
import { getSnakePickNumbers } from "@/lib/draftSlots/snakeOrder";
import { makeRng } from "./random";
import { scoreRoster } from "./rosterScore";
import { simulateDraft } from "./simulateDraft";
import { STRATEGIES, type StrategyId } from "./strategies";
import type { SimPlayer, StarterSlots } from "./types";

/**
 * "Top-tier" is the top N at a position by projection. Stated explicitly
 * rather than leaning on cluster tiers, which are computed pool-wide and do
 * not line up cleanly with what people mean by an elite QB or TE.
 */
export const ELITE_QB_COUNT = 5;
export const ELITE_TE_COUNT = 5;

const SHAPE_WINDOW = 4;

export interface StrategyOutcome {
  strategyId: StrategyId;
  label: string;
  description: string;
  sims: number;
  meanPoints: number;
  medianPoints: number;
  /** 10th and 90th percentile â€” a strategy's floor and ceiling. */
  p10Points: number;
  p90Points: number;
  eliteQbRate: number;
  eliteTeRate: number;
  /** Share of sims landing in each roster shape. These overlap by design. */
  shapes: {
    anchorRb: number;
    heroRb: number;
    wrHeavy: number;
    zeroRb: number;
  };
  /** For each round (index 0 = round 1), share of picks by position. */
  positionMixByRound: Array<Partial<Record<Position, number>>>;
  meanCounts: Record<Position, number>;
  /**
   * A representative draft: the run whose score sits at the median. Showing
   * the best run instead would advertise the luckiest board in hundreds of
   * sims — the one where an elite player implausibly fell to you.
   */
  typicalRoster: SimPlayer[];
}

export interface SimulationResult {
  mySlot: number;
  rounds: number;
  simsPerStrategy: number;
  myPickNumbers: number[];
  outcomes: StrategyOutcome[];
}

function percentile(sorted: number[], fraction: number): number {
  if (sorted.length === 0) return 0;
  const index = Math.min(
    sorted.length - 1,
    Math.max(0, Math.round(fraction * (sorted.length - 1))),
  );
  return sorted[index];
}

function eliteIds(
  players: SimPlayer[],
  position: Position,
  count: number,
): Set<number> {
  return new Set(
    players
      .filter((player) => player.position === position)
      .sort((a, b) => b.projectedPoints - a.projectedPoints)
      .slice(0, count)
      .map((player) => player.espnId),
  );
}

export function runSimulations({
  players,
  mySlot,
  teamCount,
  rounds,
  starterSlots,
  profileBySlot,
  sims,
  seed = 1,
}: {
  players: SimPlayer[];
  mySlot: number;
  teamCount: number;
  rounds: number;
  starterSlots: StarterSlots;
  profileBySlot: Array<ManagerProfile | null>;
  sims: number;
  seed?: number;
}): SimulationResult {
  const eliteQbs = eliteIds(players, "QB", ELITE_QB_COUNT);
  const eliteTes = eliteIds(players, "TE", ELITE_TE_COUNT);

  const outcomes = STRATEGIES.map((strategy): StrategyOutcome => {
    const points: number[] = [];
    let eliteQb = 0;
    let eliteTe = 0;
    const shapes = { anchorRb: 0, heroRb: 0, wrHeavy: 0, zeroRb: 0 };
    const roundMix: Array<Partial<Record<Position, number>>> = Array.from(
      { length: rounds },
      () => ({}),
    );
    const totalCounts: Record<Position, number> = {
      QB: 0, RB: 0, WR: 0, TE: 0, DST: 0, K: 0,
    };

    const runs: Array<{ score: number; roster: SimPlayer[] }> = [];

    for (let sim = 0; sim < sims; sim += 1) {
      // Same seed sequence across strategies, so each faces the same set of
      // opponent behaviours â€” a paired comparison, not two separate lotteries.
      const rng = makeRng(seed + sim * 7919);
      const { myRoster, myPicks } = simulateDraft({
        players, mySlot, teamCount, rounds, strategy, profileBySlot, rng,
      });

      const score = scoreRoster(myRoster, starterSlots);
      points.push(score.startingPoints);
      for (const position of Object.keys(totalCounts) as Position[]) {
        totalCounts[position] += score.counts[position];
      }

      if (myRoster.some((player) => eliteQbs.has(player.espnId))) eliteQb += 1;
      if (myRoster.some((player) => eliteTes.has(player.espnId))) eliteTe += 1;

      for (const pick of myPicks) {
        const bucket = roundMix[pick.round - 1];
        if (bucket) {
          bucket[pick.player.position] =
            (bucket[pick.player.position] ?? 0) + 1 / sims;
        }
      }

      const early = myPicks
        .filter((pick) => pick.round <= SHAPE_WINDOW)
        .map((pick) => pick.player.position);
      const rbRounds = early
        .map((position, index) => (position === "RB" ? index + 1 : 0))
        .filter(Boolean);
      const wrCount = early.filter((position) => position === "WR").length;

      if (rbRounds.includes(1) && rbRounds.includes(2)) shapes.anchorRb += 1;
      if (rbRounds.includes(1) && !rbRounds.includes(2) && !rbRounds.includes(3)) {
        shapes.heroRb += 1;
      }
      if (wrCount >= 3) shapes.wrHeavy += 1;
      if (rbRounds.length === 0) shapes.zeroRb += 1;

      runs.push({ score: score.startingPoints, roster: myRoster });
    }

    const sorted = [...points].sort((a, b) => a - b);
    const mean = points.reduce((sum, value) => sum + value, 0) / (points.length || 1);

    return {
      strategyId: strategy.id,
      label: strategy.label,
      description: strategy.description,
      sims,
      meanPoints: mean,
      medianPoints: percentile(sorted, 0.5),
      p10Points: percentile(sorted, 0.1),
      p90Points: percentile(sorted, 0.9),
      eliteQbRate: eliteQb / sims,
      eliteTeRate: eliteTe / sims,
      shapes: {
        anchorRb: shapes.anchorRb / sims,
        heroRb: shapes.heroRb / sims,
        wrHeavy: shapes.wrHeavy / sims,
        zeroRb: shapes.zeroRb / sims,
      },
      positionMixByRound: roundMix,
      meanCounts: Object.fromEntries(
        Object.entries(totalCounts).map(([position, total]) => [
          position,
          total / sims,
        ]),
      ) as Record<Position, number>,
      typicalRoster:
        runs.length === 0
          ? []
          : [...runs].sort((a, b) => a.score - b.score)[
              Math.floor((runs.length - 1) / 2)
            ].roster,
    };
  });

  outcomes.sort((a, b) => b.meanPoints - a.meanPoints);

  return {
    mySlot,
    rounds,
    simsPerStrategy: sims,
    myPickNumbers: getSnakePickNumbers(mySlot, teamCount, rounds),
    outcomes,
  };
}
