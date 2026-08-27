"use client";

import {
  ROUND_BUCKETS,
  type Confidence,
  type ManagerProfile,
} from "@/lib/history/managerProfile";
import type { Position } from "@/types/player";

const POSITION_COLOR: Record<Position, string> = {
  QB: "#fb7185",
  RB: "#34d399",
  WR: "#38bdf8",
  TE: "#fbbf24",
  DST: "#a78bfa",
  K: "#64748b",
};

const ORDERED_POSITIONS: Position[] = ["QB", "RB", "WR", "TE", "DST", "K"];

const CONFIDENCE_COPY: Record<Confidence, { label: string; className: string }> = {
  none: {
    label: "no history",
    className: "text-slate-500 ring-1 ring-slate-700",
  },
  low: {
    label: "low confidence",
    className: "text-amber-300/80 ring-1 ring-amber-500/30",
  },
  moderate: {
    label: "moderate confidence",
    className: "text-[var(--signal-wait)]/80 ring-1 ring-[var(--signal-wait)]/25",
  },
};

/** Plain language beats a signed number nobody can calibrate against. */
function reachReading(reachIndex: number): string {
  const magnitude = Math.abs(reachIndex);
  if (magnitude < 1) return "drafts about at rank, like the league";
  const rounded = magnitude.toFixed(1);
  return reachIndex > 0
    ? `reaches ~${rounded} picks earlier than the league`
    : `waits ~${rounded} picks longer than the league`;
}

function PositionMixBar({
  shares,
}: {
  shares: Partial<Record<Position, number>>;
}) {
  const entries = ORDERED_POSITIONS.filter(
    (position) => (shares[position] ?? 0) > 0.005,
  );

  if (entries.length === 0) {
    return <div className="h-2.5 w-full rounded-sm bg-white/5" />;
  }

  return (
    <div className="flex h-2.5 w-full overflow-hidden rounded-sm bg-white/5">
      {entries.map((position) => (
        <div
          key={position}
          title={`${position}: ${Math.round((shares[position] ?? 0) * 100)}%`}
          style={{
            width: `${(shares[position] ?? 0) * 100}%`,
            backgroundColor: POSITION_COLOR[position],
          }}
        />
      ))}
    </div>
  );
}

export function ManagerProfileCard({
  profile,
  teamName,
  draftSlot,
}: {
  profile: ManagerProfile;
  teamName: string | null;
  draftSlot: number | null;
}) {
  const confidence = CONFIDENCE_COPY[profile.confidence];

  return (
    <article className="flex flex-col rounded-lg border border-slate-800 bg-slate-950/60 p-4">
      <header className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <h2 className="truncate text-xl leading-tight">{profile.displayName}</h2>
          <p className="mt-0.5 truncate font-mono text-[11px] text-slate-500">
            {draftSlot !== null && `Slot ${draftSlot} · `}
            {teamName ?? "—"}
          </p>
        </div>
        <span
          className={`shrink-0 rounded-sm px-2 py-0.5 font-mono text-[10px] tracking-[0.06em] uppercase ${confidence.className}`}
        >
          {confidence.label}
        </span>
      </header>

      <p className="mt-2 font-mono text-[11px] text-slate-500">
        {profile.sampleSize === 0
          ? "No prior drafts in this league"
          : `${profile.sampleSize} picks across ${profile.seasons.length} draft${
              profile.seasons.length === 1 ? "" : "s"
            } (${profile.seasons.join(", ")})`}
      </p>

      {profile.usesLeaguePrior ? (
        <p className="mt-3 rounded-sm border border-slate-800 bg-slate-900/60 p-3 text-xs text-slate-400">
          New to the league — everything below is the league average, not this
          manager&rsquo;s own tendency.
        </p>
      ) : null}

      <div className="mt-4 space-y-2">
        <p className="font-mono text-[10px] tracking-[0.14em] text-slate-500 uppercase">
          Position mix by round
        </p>
        {ROUND_BUCKETS.map((bucket) => (
          <div key={bucket} className="flex items-center gap-3">
            <span className="w-10 shrink-0 font-mono text-[11px] text-slate-500">
              {bucket}
            </span>
            <PositionMixBar shares={profile.positionShareByBucket[bucket]} />
          </div>
        ))}
      </div>

      <div className="mt-4 space-y-2">
        <p className="font-mono text-[10px] tracking-[0.14em] text-slate-500 uppercase">
          First taken (round)
        </p>
        <dl className="grid grid-cols-6 gap-1">
          {ORDERED_POSITIONS.map((position) => {
            const round = profile.firstRoundByPosition[position];
            return (
              <div key={position} className="text-center">
                <dt
                  className="font-mono text-[10px]"
                  style={{ color: POSITION_COLOR[position] }}
                >
                  {position}
                </dt>
                <dd className="font-mono text-sm text-slate-200">
                  {round === undefined ? (
                    <span className="text-slate-700">—</span>
                  ) : (
                    round.toFixed(round % 1 === 0 ? 0 : 1)
                  )}
                </dd>
              </div>
            );
          })}
        </dl>
      </div>

      <div className="mt-4 grid grid-cols-2 gap-3 border-t border-slate-800 pt-3">
        <div>
          <p className="font-mono text-[10px] tracking-[0.14em] text-slate-500 uppercase">
            RB / WR through rd 6
          </p>
          <div className="mt-1.5 flex h-2 w-full overflow-hidden rounded-sm bg-white/5">
            <div
              style={{
                width: `${profile.rbShareThroughRound6 * 100}%`,
                backgroundColor: POSITION_COLOR.RB,
              }}
            />
            <div
              style={{
                width: `${(1 - profile.rbShareThroughRound6) * 100}%`,
                backgroundColor: POSITION_COLOR.WR,
              }}
            />
          </div>
          <p className="mt-1 font-mono text-[11px] text-slate-400">
            {Math.round(profile.rbShareThroughRound6 * 100)}% RB
          </p>
        </div>

        <div>
          <p className="font-mono text-[10px] tracking-[0.14em] text-slate-500 uppercase">
            Reach vs league
          </p>
          <p
            className={`mt-1 font-mono text-lg leading-none ${
              profile.reachIndex > 1
                ? "text-[var(--signal-now)]"
                : profile.reachIndex < -1
                  ? "text-[var(--signal-wait)]"
                  : "text-slate-300"
            }`}
          >
            {profile.reachIndex > 0 ? "+" : ""}
            {profile.reachIndex.toFixed(1)}
          </p>
          <p className="mt-1 text-[11px] leading-tight text-slate-500">
            {reachReading(profile.reachIndex)}
          </p>
        </div>
      </div>
    </article>
  );
}
