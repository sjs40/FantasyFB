/**
 * Seeded RNG (mulberry32). Simulations must be reproducible: the same seed has
 * to produce the same draft, or a strategy comparison is not a comparison.
 */
export function makeRng(seed: number): () => number {
  let state = seed >>> 0;
  return function next() {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Picks an index from `weights` proportionally. Returns -1 if all are zero. */
export function weightedIndex(weights: number[], rng: () => number): number {
  const total = weights.reduce((sum, weight) => sum + Math.max(0, weight), 0);
  if (total <= 0) return -1;

  let threshold = rng() * total;
  for (let index = 0; index < weights.length; index += 1) {
    threshold -= Math.max(0, weights[index]);
    if (threshold <= 0) return index;
  }
  return weights.length - 1;
}

/**
 * Index into a best-first list where the top choice usually wins but occasional
 * slips down the board happen. `decay` is the chance of moving one step down.
 */
export function noisyBestIndex(
  length: number,
  rng: () => number,
  decay = 0.45,
): number {
  let index = 0;
  while (index < length - 1 && rng() < decay) index += 1;
  return index;
}
