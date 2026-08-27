import type { Position } from "@/types/player";
import type { ManagerProfile } from "@/lib/history/managerProfile";
import { roundBucket } from "@/lib/history/managerProfile";
import { noisyBestIndex, weightedIndex } from "./random";
import { isPositionAllowed, type PositionLimits } from "./strategies";
import type { SimPlayer } from "./types";

/**
 * How much an opponent's own tendency counts against what the board offers.
 *
 * Profiles rest on at most ~32 observed picks, so letting tendency drive alone
 * would manufacture drafters who take a kicker in round 2. Half weight keeps
 * the simulation recognisably "this league" without inventing behaviour the
 * data cannot support.
 */
const TENDENCY_WEIGHT = 0.5;

/** How deep into the board to look when asking "what does this draft offer?". */
const BASELINE_WINDOW = 12;

const POSITIONS: Position[] = ["QB", "RB", "WR", "TE", "DST", "K"];

/**
 * Positional shape of the top of the remaining board. This is what stops an
 * opponent from chasing a tendency into a position that has nothing left.
 */
function baselineShares(available: SimPlayer[]): Partial<Record<Position, number>> {
  const window = available.slice(0, BASELINE_WINDOW);
  const shares: Partial<Record<Position, number>> = {};
  if (window.length === 0) return shares;
  for (const player of window) {
    shares[player.position] = (shares[player.position] ?? 0) + 1 / window.length;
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

  const baseline = baselineShares(available);
  const tendency = profile?.positionShareByBucket[roundBucket(round)] ?? {};

  const byPosition = new Map<Position, SimPlayer[]>();
  for (const player of available) {
    const list = byPosition.get(player.position);
    if (list) list.push(player);
    else byPosition.set(player.position, [player]);
  }

  const candidates = POSITIONS.filter(
    (position) =>
      (byPosition.get(position)?.length ?? 0) > 0 &&
      isPositionAllowed(roster, position, limits),
  );
  if (candidates.length === 0) return available[0];

  const weights = candidates.map((position) => {
    const base = baseline[position] ?? 0;
    const own = tendency[position] ?? 0;
    // No profile, or a position the board is not offering, falls back to base.
    const blended = profile
      ? TENDENCY_WEIGHT * own + (1 - TENDENCY_WEIGHT) * base
      : base;
    return blended;
  });

  const chosenIndex = weightedIndex(weights, rng);
  const position = chosenIndex >= 0 ? candidates[chosenIndex] : null;
  const pool = position ? (byPosition.get(position) ?? []) : [];

  if (pool.length === 0) {
    // Nothing matched — take the best allowed player on the board.
    return (
      available.find((player) => isPositionAllowed(roster, player.position, limits)) ??
      available[0]
    );
  }

  // A reacher slides up the list; someone who lets value come slides down.
  const reachShift = profile ? Math.round(profile.reachIndex / 4) : 0;
  const index = Math.min(
    pool.length - 1,
    Math.max(0, noisyBestIndex(pool.length, rng) + reachShift),
  );
  return pool[index];
}
