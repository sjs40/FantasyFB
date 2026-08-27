import type { DraftPick } from "@/lib/espn/draft";
import type { MergedPlayer, Position, RosterSlotCounts } from "@/types/player";

export interface RosterSlotAssignment {
  slot: string;
  position: Position | "FLEX" | "BENCH";
  player: MergedPlayer | null;
}

const FLEX_ELIGIBLE: Position[] = ["RB", "WR", "TE"];
const STARTER_POSITIONS: Position[] = ["QB", "RB", "WR", "TE", "DST", "K"];

export function assignRosterSlots(
  picks: DraftPick[],
  players: MergedPlayer[],
  teamId: number,
  rosterSlots: RosterSlotCounts,
): RosterSlotAssignment[] {
  const remaining = picks
    .filter((pick) => pick.teamId === teamId && pick.playerId !== null)
    .sort((a, b) => a.overallPickNumber - b.overallPickNumber)
    .map((pick) => players.find((player) => player.espnId === pick.playerId))
    .filter((player): player is MergedPlayer => Boolean(player));

  const assignments: RosterSlotAssignment[] = [];

  function takeNext(position: Position): MergedPlayer | null {
    const index = remaining.findIndex((player) => player.position === position);
    if (index === -1) return null;
    return remaining.splice(index, 1)[0] ?? null;
  }

  function takeFlex(): MergedPlayer | null {
    const index = remaining.findIndex((player) => FLEX_ELIGIBLE.includes(player.position));
    if (index === -1) return null;
    return remaining.splice(index, 1)[0] ?? null;
  }

  for (const position of STARTER_POSITIONS) {
    const count = rosterSlots[position];
    for (let index = 0; index < count; index += 1) {
      assignments.push({
        slot: `${position}${count > 1 ? index + 1 : ""}`,
        position,
        player: takeNext(position),
      });
    }
  }

  for (let index = 0; index < rosterSlots.FLEX; index += 1) {
    assignments.push({
      slot: `FLEX${rosterSlots.FLEX > 1 ? index + 1 : ""}`,
      position: "FLEX",
      player: takeFlex(),
    });
  }

  for (let index = 0; index < rosterSlots.BENCH; index += 1) {
    assignments.push({
      slot: `BENCH${index + 1}`,
      position: "BENCH",
      player: remaining.shift() ?? null,
    });
  }

  return assignments;
}
