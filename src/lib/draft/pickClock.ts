import type { DraftPick } from "@/lib/espn/draft";
import { getSnakePickNumbers } from "@/lib/draftSlots/snakeOrder";

/**
 * Where the draft slot came from.
 *
 * "observed" is ground truth — it is read from round-one picks that have
 * actually happened. "settings" is ESPN's published pickOrder, which for a
 * league with orderType DRAFT_START may still be a placeholder: the real order
 * is not revealed until shortly before the draft. Treat it as provisional.
 */
export type SlotSource = "observed" | "settings" | null;

export interface PickClock {
  /** 1-based number of the pick currently on the clock. */
  currentOverallPick: number;
  currentRound: number;
  /** 1-based draft slot, or null when the user's team is unknown. */
  mySlot: number | null;
  slotSource: SlotSource;
  myPickNumbers: number[];
  nextPickNumber: number | null;
  followingPickNumber: number | null;
  picksUntilNextTurn: number | null;
  isMyPick: boolean;
}

/**
 * Round-one picks are the authoritative draft order. Once our team has picked
 * in round one we know its slot for certain, regardless of what the league
 * settings claimed beforehand.
 */
function observedSlot(
  livePicks: DraftPick[],
  myTeamId: number,
  teamCount: number,
): number | null {
  if (myTeamId <= 0 || teamCount <= 0) return null;
  for (const pick of livePicks) {
    if (
      pick.playerId !== null &&
      pick.teamId === myTeamId &&
      pick.overallPickNumber >= 1 &&
      pick.overallPickNumber <= teamCount
    ) {
      return pick.overallPickNumber;
    }
  }
  return null;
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

  // Prefer what the draft has actually done over what the settings promised.
  const fromPicks = observedSlot(livePicks, myTeamId, safeTeamCount);
  const slotIndex = pickOrder.indexOf(myTeamId);
  const fromSettings = myTeamId > 0 && slotIndex >= 0 ? slotIndex + 1 : null;

  const mySlot = fromPicks ?? fromSettings;
  const slotSource: SlotSource =
    fromPicks !== null ? "observed" : fromSettings !== null ? "settings" : null;

  if (mySlot === null) {
    return {
      currentOverallPick,
      currentRound,
      mySlot: null,
      slotSource: null,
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
    slotSource,
    myPickNumbers,
    nextPickNumber,
    followingPickNumber,
    picksUntilNextTurn:
      nextPickNumber === null ? null : nextPickNumber - currentOverallPick,
    isMyPick: nextPickNumber === currentOverallPick,
  };
}
