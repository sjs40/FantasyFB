"use client";

import { computeRoundTargets } from "@/lib/tiers/roundTargets";
import { getSnakePickNumbers } from "@/lib/draftSlots/snakeOrder";
import type { MergedPlayer, Position } from "@/types/player";
import { useState } from "react";

const POSITIONS: Position[] = ["QB", "RB", "WR", "TE", "DST", "K"];

export function RoundTargetOverlay({
  players,
  teamCount,
  draftSlot = null,
}: {
  players: MergedPlayer[];
  teamCount: number;
  /** Null when the slot is not known yet — better than silently assuming 1. */
  draftSlot?: number | null;
}) {
  const [position, setPosition] = useState<Position>("RB");
  const tiers = computeRoundTargets(players, position, teamCount);
  const maxRound = Math.max(1, ...tiers.map((tier) => tier.endRound));
  const myPicks =
    draftSlot === null ? [] : getSnakePickNumbers(draftSlot, teamCount, maxRound);

  return (
    <section className="rounded-xl border border-slate-800 bg-slate-900/60 p-5">
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-lg font-semibold text-white">Round-target overlay</h2>
        <div className="flex flex-wrap gap-2">
          {POSITIONS.map((pos) => (
            <button key={pos} type="button" onClick={() => setPosition(pos)} className={pos === position ? "rounded bg-cyan-400 px-3 py-1 text-xs font-bold text-slate-950" : "rounded border border-slate-700 px-3 py-1 text-xs text-slate-300"}>
              {pos}
            </button>
          ))}
        </div>
      </div>
      <p className="mb-4 text-sm text-slate-400">
        Players at this position are grouped into value tiers based on projected-point drop-offs and mapped to the rounds where each tier typically runs out. Use this to decide when you can wait versus when a tier is about to disappear, cross-referenced against your own picks below.
      </p>
      <ul className="space-y-2">
        {tiers.map((tier) => (
          <li key={tier.tier} className="rounded-lg border border-slate-800 bg-slate-950/60 p-3 text-sm">
            <div className="flex items-center justify-between">
              <span className="text-slate-200">Tier {tier.tier} <span className="text-slate-500">({tier.playerCount}) — starts with {tier.topPlayer}</span></span>
              <span className="font-mono text-cyan-300">{tier.startRound === tier.endRound ? `Round ${tier.startRound}` : `Rounds ${tier.startRound}–${tier.endRound}`}</span>
            </div>
            <p className="mt-1 text-xs text-slate-500">
              {(() => {
                if (draftSlot === null) {
                  return "Select your team to see which of your picks land in this range";
                }
                const picksInRange = myPicks.slice(tier.startRound - 1, tier.endRound);
                return picksInRange.length > 0
                  ? `Your pick${picksInRange.length > 1 ? "s" : ""} in this range: #${picksInRange.join(", #")}`
                  : "None of your picks fall in this range";
              })()}
            </p>
          </li>
        ))}
        {tiers.length === 0 && <li className="text-sm text-slate-500">No players available at this position.</li>}
      </ul>
    </section>
  );
}
