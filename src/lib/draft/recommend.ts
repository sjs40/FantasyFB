import type { DraftPick } from "@/lib/espn/draft";
import type { MergedPlayer, Position, RosterSlotCounts } from "@/types/player";
import { scoreForNeed } from "@/lib/suggestions/needScore";
import {
  computeLiveVorp,
  computeRemainingStarterDemand,
} from "@/lib/valuation/liveReplacement";
import type { PickClock } from "./pickClock";
import { survivalProbability } from "./survival";
import { classifyUrgency, expectedBestVorp, type UrgencyLabel } from "./waitValue";

export interface Recommendation {
  player: MergedPlayer;
  liveVorp: number;
  /** Chance the player is still there at my next pick. */
  survivalToNextTurn: number;
  expectedBestNextAtPosition: number;
  evLostByWaiting: number;
  needMultiplier: number;
  urgency: number;
  urgencyLabel: UrgencyLabel;
  isLastInTier: boolean;
  pickScore: number;
}

/** Bonus applied to the last player in a tier — a real cliff, not a gradient. */
const TIER_CLIFF_BONUS = 2;

/** Distribution centre for a player: real ADP when present, ESPN rank otherwise. */
function draftCentre(player: MergedPlayer): number {
  return player.espnAdp != null && player.espnAdp > 0
    ? player.espnAdp
    : player.espnRankPPR;
}

export function buildRecommendations({
  available,
  livePicks,
  clock,
  rosterSlots,
  teamCount,
  myRosterCounts,
  allPlayers,
  limit,
}: {
  available: MergedPlayer[];
  livePicks: DraftPick[];
  clock: PickClock;
  rosterSlots: RosterSlotCounts;
  teamCount: number;
  myRosterCounts: Record<string, number>;
  allPlayers: MergedPlayer[];
  limit?: number;
}): Recommendation[] {
  if (clock.mySlot === null || clock.nextPickNumber === null) return [];

  const demand = computeRemainingStarterDemand({
    livePicks,
    players: allPlayers,
    teamCount,
    rosterSlots,
  });
  const liveVorpByEspnId = computeLiveVorp({ available, demand });

  // The turn we would be waiting for: our following pick if we are on the
  // clock right now, otherwise our next one.
  const waitPick = clock.isMyPick ? clock.followingPickNumber : clock.nextPickNumber;

  const survivalToNext = new Map<number, number>();
  const survivalToWait = new Map<number, number>();
  for (const player of available) {
    const centre = draftCentre(player);
    survivalToNext.set(
      player.espnId,
      survivalProbability({
        adp: centre,
        targetPick: clock.nextPickNumber,
        currentPick: clock.currentOverallPick,
      }),
    );
    survivalToWait.set(
      player.espnId,
      waitPick === null
        ? 0
        : survivalProbability({
            adp: centre,
            targetPick: waitPick,
            currentPick: clock.currentOverallPick,
          }),
    );
  }

  const byPosition = new Map<Position, MergedPlayer[]>();
  for (const player of available) {
    const list = byPosition.get(player.position) ?? [];
    list.push(player);
    byPosition.set(player.position, list);
  }

  const expectedBestByPosition = new Map<Position, number>();
  const lastInTierIds = new Set<number>();
  for (const [position, list] of byPosition) {
    expectedBestByPosition.set(
      position,
      expectedBestVorp(
        list.map((player) => ({
          vorp: liveVorpByEspnId.get(player.espnId) ?? 0,
          survival: survivalToWait.get(player.espnId) ?? 0,
        })),
      ),
    );

    const countByTier = new Map<number, number>();
    for (const player of list) {
      countByTier.set(player.tier, (countByTier.get(player.tier) ?? 0) + 1);
    }
    for (const player of list) {
      if (countByTier.get(player.tier) === 1) lastInTierIds.add(player.espnId);
    }
  }

  const recommendations = available.map((player): Recommendation => {
    const liveVorp = liveVorpByEspnId.get(player.espnId) ?? 0;
    const expectedBestNextAtPosition = expectedBestByPosition.get(player.position) ?? 0;
    const evLostByWaiting = liveVorp - expectedBestNextAtPosition;

    const needAdjusted = scoreForNeed(player, myRosterCounts, rosterSlots);
    const needMultiplier =
      player.projectedPoints > 0 ? needAdjusted / player.projectedPoints : 1;

    const waitSurvival = survivalToWait.get(player.espnId) ?? 0;
    // What you expect to lose by passing: the drop-off, discounted by the
    // chance the player is still there anyway.
    const urgency = (1 - waitSurvival) * Math.max(0, evLostByWaiting);
    const isLastInTier = lastInTierIds.has(player.espnId);

    return {
      player,
      liveVorp,
      survivalToNextTurn: survivalToNext.get(player.espnId) ?? 0,
      expectedBestNextAtPosition,
      evLostByWaiting,
      needMultiplier,
      urgency,
      urgencyLabel: classifyUrgency({
        survival: waitSurvival,
        vorpNow: liveVorp,
        expectedBestNext: expectedBestNextAtPosition,
      }),
      isLastInTier,
      pickScore:
        liveVorp * needMultiplier + urgency + (isLastInTier ? TIER_CLIFF_BONUS : 0),
    };
  });

  recommendations.sort((a, b) => b.pickScore - a.pickScore);
  return limit === undefined ? recommendations : recommendations.slice(0, limit);
}
