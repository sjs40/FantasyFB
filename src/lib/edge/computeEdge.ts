export function computeEdge(
  espnRank: number,
  consensusRank: number | null,
): number | null {
  if (consensusRank === null) return null;

  return espnRank - consensusRank;
}
