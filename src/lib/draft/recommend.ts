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
  /**
   * Chance the player is still on the board at the turn I would be waiting
   * for — my following pick if I am on the clock now, my next pick otherwise.
   * Measuring against my current pick would trivially be 1 and tell me
   * nothing.
   */
  survivalToNextTurn: number;
  expectedBestNextAtPosition: number;
  /**
   * What passing on this specific player costs: his value now against the
   * expected best at his position next turn. Negative means a better option
   * is already on the board, so passing on him costs nothing.
   */
  evLostByWaiting: number;
  /**
   * Cost of ignoring the whole position for one turn: the best available here
   * now against the expected best here next turn. Same for every player at a
   * position, and the number that actually answers "can I wait on RB?".
   */
  positionWaitCost: number;
  needMultiplier: number;
  urgency: number;
  urgencyLabel: UrgencyLabel;
  isLastInTier: boolean;
  /**
   * Highest-scoring player left at their position — the one you would actually
   * take if you took this position now. Take-now/wait is a decision about a
   * position, so only this player carries the loud label.
   */
  isTopAtPosition: boolean;
  pickScore: number;
}

export interface RecommendationSet {
  /** The pick these survival odds are measured against. */
  waitPickNumber: number | null;
  recommendations: Recommendation[];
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
}): RecommendationSet {
  if (clock.mySlot === null || clock.nextPickNumber === null) {
    return { waitPickNumber: null, recommendations: [] };
  }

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

  const survivalToWait = new Map<number, number>();
  for (const player of available) {
    survivalToWait.set(
      player.espnId,
      waitPick === null
        ? 0
        : survivalProbability({
            adp: draftCentre(player),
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
  const bestNowByPosition = new Map<Position, number>();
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
    bestNowByPosition.set(
      position,
      list.reduce(
        (best, player) => Math.max(best, liveVorpByEspnId.get(player.espnId) ?? 0),
        Number.NEGATIVE_INFINITY,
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
      survivalToNextTurn: waitSurvival,
      expectedBestNextAtPosition,
      evLostByWaiting,
      positionWaitCost:
        (bestNowByPosition.get(player.position) ?? 0) - expectedBestNextAtPosition,
      needMultiplier,
      urgency,
      urgencyLabel: classifyUrgency({
        survival: waitSurvival,
        vorpNow: liveVorp,
        expectedBestNext: expectedBestNextAtPosition,
      }),
      isLastInTier,
      isTopAtPosition: false,
      pickScore:
        liveVorp * needMultiplier + urgency + (isLastInTier ? TIER_CLIFF_BONUS : 0),
    };
  });

  recommendations.sort((a, b) => b.pickScore - a.pickScore);

  // First appearance of each position in score order is the one you would take.
  const seenPositions = new Set<Position>();
  for (const entry of recommendations) {
    if (!seenPositions.has(entry.player.position)) {
      seenPositions.add(entry.player.position);
      entry.isTopAtPosition = true;
    }
  }
  return {
    waitPickNumber: waitPick,
    recommendations:
      limit === undefined ? recommendations : recommendations.slice(0, limit),
  };
}
