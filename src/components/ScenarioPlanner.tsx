"use client";

import { estimateAvailability } from "@/lib/draftSlots/availability";
import { getSnakePickNumbers } from "@/lib/draftSlots/snakeOrder";
import type { MergedPlayer } from "@/types/player";
import { useMemo } from "react";

const AVAILABILITY_STYLES = {
  "likely-available": "text-emerald-400",
  "toss-up": "text-amber-300",
  "likely-gone": "text-rose-400",
} as const;

function adpValue(player: MergedPlayer): number {
  return player.espnAdp ?? player.espnRankPPR;
}

export function ScenarioPlanner({
  players,
  teamCount,
  draftSlot,
  onDraftSlotChange,
}: {
  players: MergedPlayer[];
  teamCount: number;
  draftSlot: number;
  onDraftSlotChange: (slot: number) => void;
}) {
  const picks = useMemo(
    () => getSnakePickNumbers(draftSlot, teamCount, 3),
    [draftSlot, teamCount],
  );
  const nextPick = picks[0] ?? 1;
  const topAvailable = useMemo(
    () =>
      players
        .filter(
          (player) =>
            estimateAvailability(adpValue(player), nextPick) !== "likely-gone",
        )
        .toSorted((a, b) => adpValue(a) - adpValue(b))
        .slice(0, 15),
    [nextPick, players],
  );

  function updateDraftSlot(value: string) {
    const parsed = Number(value);
    if (!Number.isFinite(parsed)) return;
    onDraftSlotChange(Math.min(teamCount, Math.max(1, Math.trunc(parsed))));
  }

  return (
    <section className="rounded-xl border border-slate-800 bg-slate-900/60 p-5">
      <div className="mb-2 flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="text-lg font-semibold text-white">Draft-slot scenario planner</h2>
        <p className="text-xs text-slate-500">Pre-draft planning — doesn&apos;t track live picks</p>
      </div>
      <p className="mb-4 text-sm text-slate-400">
        Enter which pick you have in the draft order (e.g., 5th overall) to see your next few picks and who&apos;s realistically still around when each one comes up. Once the draft is live, use the &quot;Best available&quot; list on the in-draft page instead — this tool doesn&apos;t know what&apos;s already been picked.
      </p>
      <label className="mb-4 flex items-center gap-3 text-sm text-slate-300">
        Your pick position (1st, 2nd, 3rd… overall)
        <input
          type="number"
          min={1}
          max={teamCount}
          value={draftSlot}
          onChange={(event) => updateDraftSlot(event.target.value)}
          className="w-20 rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-center text-slate-100 outline-none focus:border-cyan-400"
        />
        <span className="text-slate-500">of {teamCount}</span>
      </label>
      <p className="mb-4 text-sm text-slate-400">
        Your first three picks: {picks.join(", ")}
      </p>
      <div className="mb-2 grid grid-cols-[1fr_auto] border-b border-slate-800 pb-2 text-xs font-semibold uppercase tracking-wider text-slate-500">
        <span>Likely targets at pick {nextPick}</span>
        <span>Availability</span>
      </div>
      <ul className="divide-y divide-slate-800">
        {topAvailable.map((player) => {
          const availability = estimateAvailability(adpValue(player), nextPick);
          return (
            <li key={player.espnId} className="grid grid-cols-[1fr_auto] gap-4 py-2 text-sm">
              <span className="text-slate-200">
                {player.fullName} <span className="text-slate-500">({player.position})</span>
              </span>
              <span className={AVAILABILITY_STYLES[availability]}>{availability}</span>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
