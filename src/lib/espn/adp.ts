/**
 * ESPN does not report a real average draft position for players it considers
 * undrafted. Instead it hands out a synthetic value packed just below a fixed
 * ceiling — in the 2026 pool, 322 of the top 500 players sit inside ADP
 * 165–171, decrementing by hundredths.
 *
 * Left alone that band is poison for anything that treats ADP as a draft
 * position: hundreds of players collapse onto one indistinguishable spot on
 * the board, so a genuinely useful player ESPN simply ranks poorly looks
 * identical to a camp body. Nulling the sentinel lets callers fall back to
 * ESPN's rank, which still separates them.
 */

/** A sentinel band is this wide at most, in ADP units. */
const BAND_WIDTH = 8;

/**
 * Share of the pool that has to sit inside the top band before it is treated
 * as a sentinel rather than a genuine run of similar players.
 */
const SENTINEL_SHARE = 0.15;

/**
 * Below this many observations the share test is meaningless — in a pool of
 * ten, the top band holds 15% by accident. Small pools are left untouched.
 */
const MIN_POOL = 50;

export function findSentinelAdpFloor(adps: number[]): number | null {
  const values = adps.filter((adp) => Number.isFinite(adp) && adp > 0);
  if (values.length < MIN_POOL) return null;

  const max = Math.max(...values);
  const floor = max - BAND_WIDTH;
  const inBand = values.filter((adp) => adp >= floor).length;

  return inBand / values.length >= SENTINEL_SHARE ? floor : null;
}

/**
 * Returns the ADP to trust, or null when it falls in the sentinel band.
 * Callers should fall back to ESPN rank when this is null.
 */
export function cleanAdp(adp: number | null, sentinelFloor: number | null): number | null {
  if (adp === null || !Number.isFinite(adp) || adp <= 0) return null;
  if (sentinelFloor !== null && adp >= sentinelFloor) return null;
  return adp;
}
