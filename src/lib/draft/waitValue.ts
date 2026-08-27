export type UrgencyLabel = "take-now" | "toss-up" | "safe-to-wait";

export interface WaitCandidate {
  vorp: number;
  survival: number;
}

const TAKE_NOW_SURVIVAL = 0.35;
const SAFE_SURVIVAL = 0.7;
/** Below this many VORP points, waiting costs nothing worth acting on. */
const MEANINGFUL_DROP = 3;

/**
 * Expected VORP of the best player still available at a future pick.
 *
 * Treating each player's survival as independent, you end up with the best
 * survivor: a given candidate is what you get only when every better candidate
 * is already gone.
 */
export function expectedBestVorp(candidates: WaitCandidate[]): number {
  const ordered = [...candidates].sort((a, b) => b.vorp - a.vorp);

  let allBetterGone = 1;
  let expected = 0;
  for (const candidate of ordered) {
    const survival = Math.min(1, Math.max(0, candidate.survival));
    expected += candidate.vorp * survival * allBetterGone;
    allBetterGone *= 1 - survival;
    if (allBetterGone <= 1e-9) break;
  }
  return expected;
}

/**
 * Whether a player has to be taken on this pick.
 *
 * Both halves matter: a player who will certainly be gone is still not urgent
 * if the next-best option is nearly as good, and a genuinely irreplaceable
 * player is not urgent if he is likely to still be there next turn.
 */
export function classifyUrgency({
  survival,
  vorpNow,
  expectedBestNext,
}: {
  survival: number;
  vorpNow: number;
  expectedBestNext: number;
}): UrgencyLabel {
  if (survival >= SAFE_SURVIVAL) return "safe-to-wait";
  if (survival <= TAKE_NOW_SURVIVAL && vorpNow - expectedBestNext > MEANINGFUL_DROP) {
    return "take-now";
  }
  return "toss-up";
}
