export function getSnakePickNumbers(
  draftSlot: number,
  teamCount: number,
  rounds: number,
): number[] {
  const picks: number[] = [];

  for (let round = 1; round <= rounds; round += 1) {
    const positionInRound =
      round % 2 === 0 ? teamCount - draftSlot + 1 : draftSlot;
    picks.push((round - 1) * teamCount + positionInRound);
  }

  return picks;
}
