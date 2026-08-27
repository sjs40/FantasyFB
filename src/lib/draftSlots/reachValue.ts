export type PickValueLabel = "steal" | "value" | "fair" | "reach";

export function classifyPickValue(
  playerRank: number,
  currentOverallPick: number,
  buffer = 8,
): PickValueLabel {
  const difference = currentOverallPick - playerRank;
  if (difference > buffer * 2) return "steal";
  if (difference > buffer) return "value";
  if (difference < -buffer) return "reach";
  return "fair";
}
