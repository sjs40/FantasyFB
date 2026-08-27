/**
 * Models where a player actually comes off the board as a normal distribution
 * centred on their ADP. The spread widens with ADP: the top of the board is
 * predictable, the middle rounds are not.
 *
 * These constants are fitted offline from this league's own 2024 and 2025
 * drafts by scripts/calibrate-adp-sigma.ts. Calibration deliberately does not
 * run at request time — the draft board must not depend on a network call to
 * historical endpoints during the one hour of the year it matters.
 *
 * Fitted 2026-08-27 over 229 non-autodrafted picks inside the draftable range
 * (rank <= 192), measured against ESPN preseason PPR rank. Observed spread ran
 * from sd 14.1 in the top 24 to sd 30.6 by rank 156 — this league is less
 * predictable than a big-market ADP would suggest, which is exactly why the
 * numbers come from its own drafts rather than a textbook constant.
 *
 * Cross-checked against 2024's uncorrupted ADP (2025's is a flat 170.0 for
 * every player): that independent fit gives intercept 16.24 / slope 0.098 on
 * roughly half the sample. The two agree within ~15%, so the larger rank-based
 * fit is used here.
 */
export const ADP_SIGMA_INTERCEPT = 14.0;
export const ADP_SIGMA_SLOPE = 0.112;

const MIN_SIGMA = 1.5;

export function adpSigma(adp: number): number {
  const safeAdp = Number.isFinite(adp) && adp > 0 ? adp : 1;
  return Math.max(MIN_SIGMA, ADP_SIGMA_INTERCEPT + ADP_SIGMA_SLOPE * safeAdp);
}

/** Abramowitz & Stegun 7.1.26 error-function approximation (|error| < 1.5e-7). */
function erf(x: number): number {
  const sign = x < 0 ? -1 : 1;
  const absX = Math.abs(x);
  const t = 1 / (1 + 0.3275911 * absX);
  const y =
    1 -
    ((((1.061405429 * t - 1.453152027) * t + 1.421413741) * t - 0.284496736) * t +
      0.254829592) *
      t *
      Math.exp(-absX * absX);
  return sign * y;
}

/** P(X >= x) for X ~ Normal(mean, sd). */
export function normalTailAbove(x: number, mean: number, sd: number): number {
  if (sd <= 0) return x > mean ? 0 : 1;
  return 0.5 * (1 - erf((x - mean) / (sd * Math.SQRT2)));
}

/**
 * Probability a player is still on the board at `targetPick`, given they are
 * on the board right now at `currentPick`.
 *
 * The conditioning matters most for fallers — a player whose ADP says they
 * should already be gone. Two things are going on there, and both are handled
 * by re-centring the distribution on the current pick once a player has fallen
 * past their ADP:
 *
 *  1. Evidence. If the room has passed on a player for twenty picks, the ADP
 *     is stale; the market is telling us where they actually belong.
 *  2. Numerics. A normal tail thirty picks past the mean is ~1e-12, so a raw
 *     conditional ratio underflows to zero — which would say a faller is
 *     *certain* to be taken, exactly backwards.
 *
 * Re-centring keeps the denominator at or above 0.5, so the ratio is always
 * well conditioned. For a player who has not yet fallen (the common case) the
 * centre is unchanged and this is a plain conditional probability.
 */
export function survivalProbability({
  adp,
  targetPick,
  currentPick,
}: {
  adp: number;
  targetPick: number;
  currentPick: number;
}): number {
  if (targetPick <= currentPick) return 1;

  const centre = Math.max(adp, currentPick);
  const sigma = adpSigma(centre);
  const tailAtTarget = normalTailAbove(targetPick, centre, sigma);
  const tailAtCurrent = normalTailAbove(currentPick, centre, sigma);

  return Math.min(1, Math.max(0, tailAtTarget / tailAtCurrent));
}
