"use client";

import { computeRoundTargets } from "@/lib/tiers/roundTargets";
import type { MergedPlayer, Position } from "@/types/player";
import { useState } from "react";

const POSITIONS: Position[] = ["QB", "RB", "WR", "TE", "DST", "K"];

export function RoundTargetOverlay({ players, teamCount }: { players: MergedPlayer[]; teamCount: number }) {
  const [position, setPosition] = useState<Position>("RB");
  const tiers = computeRoundTargets(players, position, teamCount);

  return (
    <section className="rounded-xl border border-slate-800 bg-slate-900/60 p-5">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-lg font-semibold text-white">Round-target overlay</h2>
        <div className="flex flex-wrap gap-2">
          {POSITIONS.map((pos) => (
            <button key={pos} type="button" onClick={() => setPosition(pos)} className={pos === position ? "rounded bg-cyan-400 px-3 py-1 text-xs font-bold text-slate-950" : "rounded border border-slate-700 px-3 py-1 text-xs text-slate-300"}>
              {pos}
            </button>
          ))}
        </div>
      </div>
      <ul className="space-y-2">
        {tiers.map((tier) => (
          <li key={tier.tier} className="flex items-center justify-between rounded-lg border border-slate-800 bg-slate-950/60 p-3 text-sm">
            <span className="text-slate-200">Tier {tier.tier} <span className="text-slate-500">({tier.playerCount}) — starts with {tier.topPlayer}</span></span>
            <span className="font-mono text-cyan-300">{tier.startRound === tier.endRound ? `Round ${tier.startRound}` : `Rounds ${tier.startRound}–${tier.endRound}`}</span>
          </li>
        ))}
        {tiers.length === 0 && <li className="text-sm text-slate-500">No players available at this position.</li>}
      </ul>
    </section>
  );
}
