"use client";

import { useState } from "react";
import type { StrategyOutcome } from "@/lib/sim/runSimulations";
import type { Position } from "@/types/player";

const POSITION_COLOR: Record<Position, string> = {
  QB: "#fb7185",
  RB: "#34d399",
  WR: "#38bdf8",
  TE: "#fbbf24",
  DST: "#a78bfa",
  K: "#64748b",
};

const ORDER: Position[] = ["QB", "RB", "WR", "TE", "DST", "K"];

/**
 * Floor-to-ceiling bar on a shared scale.
 *
 * A strategy's mean hides the thing that decides drafts: whether it can blow
 * up. Showing p10–p90 against every other strategy's range makes a high floor
 * as visible as a high average.
 */
function RangeBar({
  outcome,
  min,
  max,
  isBest,
}: {
  outcome: StrategyOutcome;
  min: number;
  max: number;
  isBest: boolean;
}) {
  const span = Math.max(1, max - min);
  const toPct = (value: number) => ((value - min) / span) * 100;

  const left = toPct(outcome.p10Points);
  const width = Math.max(1.5, toPct(outcome.p90Points) - left);
  const median = toPct(outcome.medianPoints);

  return (
    <div className="relative h-6 w-full rounded-sm bg-white/[0.04]">
      <div
        className={`absolute inset-y-1 rounded-sm ${
          isBest ? "bg-[var(--accent)]/30" : "bg-slate-600/30"
        }`}
        style={{ left: `${left}%`, width: `${width}%` }}
        title={`10th–90th percentile: ${outcome.p10Points.toFixed(0)}–${outcome.p90Points.toFixed(0)}`}
      />
      <span
        className={`absolute inset-y-0 w-0.5 ${
          isBest ? "bg-[var(--accent)]" : "bg-slate-300"
        }`}
        style={{ left: `${median}%` }}
        title={`Median ${outcome.medianPoints.toFixed(0)}`}
      />
    </div>
  );
}

function RoundMix({ outcome }: { outcome: StrategyOutcome }) {
  return (
    <div className="flex gap-0.5">
      {outcome.positionMixByRound.map((mix, index) => (
        <div key={index} className="flex-1">
          <div className="flex h-8 w-full flex-col-reverse overflow-hidden rounded-sm bg-white/[0.04]">
            {ORDER.filter((position) => (mix[position] ?? 0) > 0.01).map(
              (position) => (
                <div
                  key={position}
                  title={`Round ${index + 1} — ${position}: ${Math.round((mix[position] ?? 0) * 100)}%`}
                  style={{
                    height: `${(mix[position] ?? 0) * 100}%`,
                    backgroundColor: POSITION_COLOR[position],
                  }}
                />
              ),
            )}
          </div>
          <p className="mt-1 text-center font-mono text-[9px] text-slate-600">
            {index + 1}
          </p>
        </div>
      ))}
    </div>
  );
}

function Metric({
  label,
  value,
  tone = "text-slate-200",
}: {
  label: string;
  value: string;
  tone?: string;
}) {
  return (
    <div>
      <p className={`font-mono text-lg leading-none ${tone}`}>{value}</p>
      <p className="mt-1 text-[10px] leading-tight tracking-[0.1em] text-slate-500 uppercase">
        {label}
      </p>
    </div>
  );
}

export function StrategyOutcomeCard({
  outcome,
  rank,
  min,
  max,
  bestMean,
}: {
  outcome: StrategyOutcome;
  rank: number;
  min: number;
  max: number;
  bestMean: number;
}) {
  const [showRoster, setShowRoster] = useState(false);
  const isBest = rank === 1;
  const gap = outcome.meanPoints - bestMean;

  return (
    <article
      className={`rounded-lg border p-5 ${
        isBest
          ? "border-[var(--accent)]/50 bg-[var(--accent)]/[0.04]"
          : "border-slate-800 bg-slate-950/60"
      }`}
    >
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex items-baseline gap-2.5">
            <span className="font-mono text-xs text-slate-600">#{rank}</span>
            <h2 className="text-2xl leading-none">{outcome.label}</h2>
            {isBest && (
              <span className="rounded-sm bg-[var(--accent)]/20 px-1.5 py-0.5 font-mono text-[10px] tracking-[0.1em] text-[var(--accent)] uppercase">
                Best mean
              </span>
            )}
          </div>
          <p className="mt-1.5 max-w-xl text-xs text-slate-400">
            {outcome.description}
          </p>
        </div>
        <div className="text-right">
          <p className="font-mono text-3xl leading-none text-[var(--accent)]">
            {outcome.meanPoints.toFixed(0)}
          </p>
          <p className="mt-1 text-[10px] tracking-[0.1em] text-slate-500 uppercase">
            Mean starters
          </p>
          {!isBest && (
            <p className="mt-1 font-mono text-[11px] text-[var(--signal-now)]">
              {gap.toFixed(0)}
            </p>
          )}
        </div>
      </header>

      <div className="mt-4">
        <div className="mb-1 flex justify-between font-mono text-[10px] tracking-[0.1em] text-slate-500 uppercase">
          <span>Floor &rarr; ceiling (10th&ndash;90th pct)</span>
          <span className="text-slate-400">
            {outcome.p10Points.toFixed(0)} &ndash; {outcome.p90Points.toFixed(0)}
          </span>
        </div>
        <RangeBar outcome={outcome} min={min} max={max} isBest={isBest} />
      </div>

      <div className="mt-5 grid grid-cols-2 gap-4 sm:grid-cols-4">
        <Metric
          label="Top-5 QB"
          value={`${Math.round(outcome.eliteQbRate * 100)}%`}
        />
        <Metric
          label="Top-5 TE"
          value={`${Math.round(outcome.eliteTeRate * 100)}%`}
        />
        <Metric
          label="RB / WR"
          value={`${outcome.meanCounts.RB.toFixed(1)} / ${outcome.meanCounts.WR.toFixed(1)}`}
        />
        <Metric
          label="Spread"
          value={(outcome.p90Points - outcome.p10Points).toFixed(0)}
          tone={
            outcome.p90Points - outcome.p10Points < 150
              ? "text-[var(--signal-wait)]"
              : "text-[var(--signal-maybe)]"
          }
        />
      </div>

      <div className="mt-5">
        <p className="mb-1.5 font-mono text-[10px] tracking-[0.1em] text-slate-500 uppercase">
          Position mix by round
        </p>
        <RoundMix outcome={outcome} />
      </div>

      <div className="mt-4 flex flex-wrap gap-x-5 gap-y-1 border-t border-slate-800 pt-3 font-mono text-[11px] text-slate-500">
        <span>anchor RB {Math.round(outcome.shapes.anchorRb * 100)}%</span>
        <span>hero RB {Math.round(outcome.shapes.heroRb * 100)}%</span>
        <span>WR-heavy {Math.round(outcome.shapes.wrHeavy * 100)}%</span>
        <span>zero RB {Math.round(outcome.shapes.zeroRb * 100)}%</span>
      </div>

      <button
        type="button"
        onClick={() => setShowRoster((previous) => !previous)}
        className="mt-3 font-mono text-[11px] text-slate-400 underline decoration-slate-700 underline-offset-4 hover:text-slate-100"
      >
        {showRoster ? "Hide" : "Show"} a typical simulated roster
      </button>

      {showRoster && (
        <ol className="mt-3 grid gap-1 sm:grid-cols-2">
          {outcome.typicalRoster.map((player, index) => (
            <li
              key={player.espnId}
              className="flex items-baseline gap-2 rounded-sm bg-white/[0.03] px-2 py-1 text-xs"
            >
              <span className="w-6 font-mono text-slate-600">R{index + 1}</span>
              <span
                className="w-8 font-mono"
                style={{ color: POSITION_COLOR[player.position] }}
              >
                {player.position}
              </span>
              <span className="truncate text-slate-200">{player.fullName}</span>
            </li>
          ))}
        </ol>
      )}
    </article>
  );
}
