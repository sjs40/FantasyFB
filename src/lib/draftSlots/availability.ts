export type Availability = "likely-available" | "toss-up" | "likely-gone";

export function estimateAvailability(
  playerRank: number,
  overallPickNumber: number,
  buffer = 6,
): Availability {
  const difference = playerRank - overallPickNumber;

  if (difference > buffer) return "likely-available";
  if (difference < -buffer) return "likely-gone";
  return "toss-up";
}
