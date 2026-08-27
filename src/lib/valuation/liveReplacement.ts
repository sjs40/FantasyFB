import type { DraftPick } from "@/lib/espn/draft";
import type { MergedPlayer, Position, RosterSlotCounts } from "@/types/player";
import { DEFAULT_FLEX_SHARE, type FlexShare } from "./replacementLevel";

export type RemainingDemand = Record<Position, number>;

const POSITIONS: Position[] = ["QB", "RB", "WR", "TE", "DST", "K"];

function isFlexEligible(position: Position): position is keyof FlexShare {
  return position === "RB" || position === "WR" || position === "TE";
}

/**
 * How many more starters the league still needs at each position.
 *
 * This is what makes live VORP "live": static replacement level assumes every
 * team still needs every starter, but ten picks into the draft that is no
 * longer true. When six teams still need a QB and eight startable QBs remain,
 * the replacement level moves — and so does every QB's value.
 */
export function computeRemainingStarterDemand({
  livePicks,
  players,
  teamCount,
  rosterSlots,
  flexShare = DEFAULT_FLEX_SHARE,
}: {
  livePicks: DraftPick[];
  players: MergedPlayer[];
  teamCount: number;
  rosterSlots: RosterSlotCounts;
  flexShare?: FlexShare;
}): RemainingDemand {
  const positionByEspnId = new Map(
    players.map((player) => [player.espnId, player.position]),
  );
  const rosteredByTeam = new Map<number, Partial<Record<Position, number>>>();

  for (const pick of livePicks) {
    if (pick.playerId === null) continue;
    const position = positionByEspnId.get(pick.playerId);
    if (!position) continue;
    const counts = rosteredByTeam.get(pick.teamId) ?? {};
    counts[position] = (counts[position] ?? 0) + 1;
    rosteredByTeam.set(pick.teamId, counts);
  }

  const teamsSeen = rosteredByTeam.size;
  const demand = {} as RemainingDemand;

  for (const position of POSITIONS) {
    const starters = rosterSlots[position] ?? 0;
    let total = 0;

    // Teams that have picked are counted from their real roster.
    for (const counts of rosteredByTeam.values()) {
      total += Math.max(0, starters - (counts[position] ?? 0));
    }
    // Teams yet to pick still owe their full starter allocation.
    total += Math.max(0, teamCount - teamsSeen) * starters;

    if (isFlexEligible(position)) {
      total += Math.round(teamCount * rosterSlots.FLEX * flexShare[position]);
    }

    demand[position] = total;
  }

  return demand;
}

/**
 * Value over replacement computed against the players actually left on the
 * board, with replacement level set by remaining starter demand.
 */
export function computeLiveVorp({
  available,
  demand,
}: {
  available: MergedPlayer[];
  demand: RemainingDemand;
}): Map<number, number> {
  const byPosition = new Map<Position, MergedPlayer[]>();
  for (const player of available) {
    const list = byPosition.get(player.position) ?? [];
    list.push(player);
    byPosition.set(player.position, list);
  }

  const vorp = new Map<number, number>();
  for (const [position, list] of byPosition) {
    list.sort((a, b) => b.projectedPoints - a.projectedPoints);
    // The replacement player is the first one past the remaining starter pool;
    // when demand outruns supply, the worst remaining player sets the floor.
    const index = Math.min(Math.max(demand[position] ?? 0, 0), list.length - 1);
    const replacement = list[index]?.projectedPoints ?? 0;
    for (const player of list) {
      vorp.set(player.espnId, player.projectedPoints - replacement);
    }
  }

  return vorp;
}
