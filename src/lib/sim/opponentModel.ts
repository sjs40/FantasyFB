import type { Position } from "@/types/player";
import type { ManagerProfile } from "@/lib/history/managerProfile";
import { roundBucket } from "@/lib/history/managerProfile";
import { weightedIndex } from "./random";
import { isPositionAllowed, type PositionLimits } from "./strategies";
import type { SimPlayer } from "./types";

/**
 * How far down the board an opponent will realistically look.
 */
const CANDIDATE_WINDOW = 20;

/**
 * Sharpness of the preference for the best player available, in board slots,
 * and how it loosens as the draft goes on.
 *
 * Round one is consensus: the top few names go almost regardless of what any
 * manager "prefers", so the choice is nearly deterministic. By round ten
 * managers are chasing handcuffs and personal favourites and the board barely
 * constrains them.
 *
 * This mirrors the spread measured from this league's own drafts, where the
 * standard deviation of actual pick versus preseason rank grows from ~14 slots
 * in the top 24 to ~31 by rank 156.
 */
const BASE_TEMPERATURE = 0.8;
const TEMPERATURE_PER_ROUND = 0.35;

function boardTemperature(round: number): number {
  return BASE_TEMPERATURE + TEMPERATURE_PER_ROUND * Math.max(0, round - 1);
}

/**
 * How much a manager's own tendency bends the pick away from the board.
 *
 * Profiles rest on at most ~32 observed picks, so tendency modulates the
 * choice rather than driving it — it can make a QB-early manager reach a round
 * sooner, not make them take a kicker in round two.
 */
const TENDENCY_WEIGHT = 0.5;

/** Never let a positional preference fully veto a player. */
const MIN_POSITION_MULTIPLIER = 0.15;

/** Positional shape of the window, i.e. what this stretch of board offers. */
function baselineShares(
  candidates: SimPlayer[],
): Partial<Record<Position, number>> {
  const shares: Partial<Record<Position, number>> = {};
  if (candidates.length === 0) return shares;
  for (const player of candidates) {
    shares[player.position] =
      (shares[player.position] ?? 0) + 1 / candidates.length;
  }
  return shares;
}

export function pickForOpponent({
  available,
  roster,
  round,
  profile,
  limits,
  rng,
}: {
  /** Remaining players, best-first by ADP. */
  available: SimPlayer[];
  roster: SimPlayer[];
  round: number;
  profile: ManagerProfile | null;
  limits: PositionLimits;
  rng: () => number;
}): SimPlayer | null {
  if (available.length === 0) return null;

  const candidates = available
    .filter((player) => isPositionAllowed(roster, player.position, limits))
    .slice(0, CANDIDATE_WINDOW);

  if (candidates.length === 0) return available[0];

  const tendency = profile?.positionShareByBucket[roundBucket(round)] ?? {};
  const baseline = baselineShares(candidates);

  // A reacher effectively looks a little further down the board than consensus;
  // someone who lets value come to them sticks closer to the top.
  const reachShift = profile ? profile.reachIndex / 8 : 0;
  const temperature = boardTemperature(round);

  const weights = candidates.map((player, index) => {
    const effectiveIndex = Math.max(0, index - reachShift);
    const boardWeight = Math.exp(-effectiveIndex / temperature);

    // Preference expressed relative to what this stretch of board offers: a
    // manager who takes quarterbacks twice as often as the board presents them
    // gets a multiplier above 1, not a free pass to ignore value.
    const own = tendency[player.position];
    const base = baseline[player.position] ?? 0;
    const positionMultiplier =
      own !== undefined && base > 0
        ? Math.max(
            MIN_POSITION_MULTIPLIER,
            1 + TENDENCY_WEIGHT * (own / base - 1),
          )
        : 1;

    return boardWeight * positionMultiplier;
  });

  const chosen = weightedIndex(weights, rng);
  return candidates[chosen >= 0 ? chosen : 0];
}
