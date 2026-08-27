import type { Position } from "@/types/player";
import type { ManagerProfile } from "@/lib/history/managerProfile";
import { getSnakePickNumbers } from "@/lib/draftSlots/snakeOrder";
import { pickForOpponent } from "./opponentModel";
import { isPositionAllowed, positionLimits, type PositionLimits, type Strategy } from "./strategies";
import type { SimPlayer } from "./types";

export interface SimulatedPick {
  overallPickNumber: number;
  round: number;
  player: SimPlayer;
}

export interface DraftSimulation {
  myRoster: SimPlayer[];
  myPicks: SimulatedPick[];
}

/**
 * Runs one draft to `rounds`, with our team on `mySlot` following `strategy`
 * and every other seat driven by its manager profile.
 */
export function simulateDraft({
  players,
  mySlot,
  teamCount,
  rounds,
  strategy,
  profileBySlot,
  rng,
}: {
  /** Full pool, best-first by ADP. Not mutated. */
  players: SimPlayer[];
  mySlot: number;
  teamCount: number;
  rounds: number;
  strategy: Strategy;
  /** Manager profile for each 1-based slot; null where unknown. */
  profileBySlot: Array<ManagerProfile | null>;
  rng: () => number;
}): DraftSimulation {
  const limits = positionLimits(rounds);
  const available = [...players];
  const myPickNumbers = new Set(getSnakePickNumbers(mySlot, teamCount, rounds));

  const rosters = new Map<number, SimPlayer[]>();
  for (let slot = 1; slot <= teamCount; slot += 1) rosters.set(slot, []);

  const myRoster: SimPlayer[] = [];
  const myPicks: SimulatedPick[] = [];

  const totalPicks = teamCount * rounds;

  for (let overall = 1; overall <= totalPicks; overall += 1) {
    if (available.length === 0) break;

    const round = Math.ceil(overall / teamCount);
    const positionInRound = ((overall - 1) % teamCount) + 1;
    const slot =
      round % 2 === 1 ? positionInRound : teamCount - positionInRound + 1;

    const isMine = myPickNumbers.has(overall);
    const roster = isMine ? myRoster : (rosters.get(slot) ?? []);

    const chosen = isMine
      ? pickForStrategy({ available, roster, round, strategy, limits })
      : pickForOpponent({
          available,
          roster,
          round,
          profile: profileBySlot[slot - 1] ?? null,
          limits,
          rng,
        });

    if (!chosen) break;

    const index = available.indexOf(chosen);
    if (index >= 0) available.splice(index, 1);
    roster.push(chosen);

    if (isMine) {
      myPicks.push({ overallPickNumber: overall, round, player: chosen });
    }
  }

  return { myRoster, myPicks };
}

/**
 * Our own pick. Strategies are deterministic given the board: the variance we
 * care about comes from what the other eleven seats do, not from us flipping
 * coins about our own plan.
 */
function pickForStrategy({
  available,
  roster,
  round,
  strategy,
  limits,
}: {
  available: SimPlayer[];
  roster: SimPlayer[];
  round: number;
  strategy: Strategy;
  limits: PositionLimits;
}): SimPlayer | null {
  const preferences = strategy.preferences(round, roster);

  for (const position of preferences) {
    if (!isPositionAllowed(roster, position, limits)) continue;
    const best = bestAt(available, roster, position, limits);
    if (best) return best;
  }

  // No preference matched — best allowed player on the board.
  return (
    available.find((player) => isPositionAllowed(roster, player.position, limits)) ??
    null
  );
}

function bestAt(
  available: SimPlayer[],
  roster: SimPlayer[],
  position: Position,
  limits: PositionLimits,
): SimPlayer | null {
  if (!isPositionAllowed(roster, position, limits)) return null;
  let best: SimPlayer | null = null;
  for (const player of available) {
    if (player.position !== position) continue;
    if (!best || player.projectedPoints > best.projectedPoints) best = player;
  }
  return best;
}
