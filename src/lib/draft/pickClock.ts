import type { DraftPick } from "@/lib/espn/draft";
import { getSnakePickNumbers } from "@/lib/draftSlots/snakeOrder";

export interface PickClock {
  /** 1-based number of the pick currently on the clock. */
  currentOverallPick: number;
  currentRound: number;
  /** 1-based draft slot, or null when the user's team is unknown. */
  mySlot: number | null;
  myPickNumbers: number[];
  nextPickNumber: number | null;
  followingPickNumber: number | null;
  picksUntilNextTurn: number | null;
  isMyPick: boolean;
}

export function getPickClock({
  livePicks,
  pickOrder,
  myTeamId,
  teamCount,
  rounds,
}: {
  livePicks: DraftPick[];
  pickOrder: number[];
  myTeamId: number;
  teamCount: number;
  rounds: number;
}): PickClock {
  const madePicks = livePicks.filter((pick) => pick.playerId !== null).length;
  const currentOverallPick = madePicks + 1;
  const safeTeamCount = teamCount > 0 ? teamCount : 1;
  const currentRound = Math.floor(madePicks / safeTeamCount) + 1;

  const slotIndex = pickOrder.indexOf(myTeamId);
  const mySlot = myTeamId > 0 && slotIndex >= 0 ? slotIndex + 1 : null;

  if (mySlot === null) {
    return {
      currentOverallPick,
      currentRound,
      mySlot: null,
      myPickNumbers: [],
      nextPickNumber: null,
      followingPickNumber: null,
      picksUntilNextTurn: null,
      isMyPick: false,
    };
  }

  const myPickNumbers = getSnakePickNumbers(mySlot, safeTeamCount, rounds);
  const upcoming = myPickNumbers.filter((pick) => pick >= currentOverallPick);
  const nextPickNumber = upcoming[0] ?? null;
  const followingPickNumber = upcoming[1] ?? null;

  return {
    currentOverallPick,
    currentRound,
    mySlot,
    myPickNumbers,
    nextPickNumber,
    followingPickNumber,
    picksUntilNextTurn:
      nextPickNumber === null ? null : nextPickNumber - currentOverallPick,
    isMyPick: nextPickNumber === currentOverallPick,
  };
}
