"use client";

import type { DepthPlayer, Newness, TeamDepthChart } from "@/lib/depth/buildDepthCharts";
import type { Position } from "@/types/player";

const POSITION_TINT: Record<Position, string> = {
  QB: "text-rose-300",
  RB: "text-emerald-300",
  WR: "text-sky-300",
  TE: "text-amber-300",
  DST: "text-violet-300",
  K: "text-slate-400",
};

const NEWNESS: Record<Newness, { label: string; className: string } | null> = {
  rookie: {
    label: "rookie",
    className: "bg-fuchsia-400/15 text-fuchsia-300 ring-1 ring-fuchsia-400/30",
  },
  "new-to-team": {
    label: "new",
    className: "bg-[var(--accent)]/15 text-[var(--accent)] ring-1 ring-[var(--accent)]/30",
  },
  unknown: {
    label: "no 2025 record",
    className: "text-slate-500 ring-1 ring-slate-700",
  },
  // Returning players are the default; a tag on every row would be noise.
  returning: null,
};

function PlayerRow({ player }: { player: DepthPlayer }) {
  const tag = NEWNESS[player.newness];

  return (
    <li
      className={`flex items-baseline gap-2 py-1 ${
        player.onBoard ? "" : "opacity-45"
      }`}
    >
      <span className="w-8 shrink-0 font-mono text-[10px] text-slate-600">
        {player.depthSlot}
      </span>
      <span className="w-3 shrink-0 font-mono text-[11px] text-slate-500">
        {player.depthOrder}
      </span>
      <span className="min-w-0 flex-1 truncate text-[13px] text-slate-200">
        {player.fullName}
      </span>

      {player.injuryStatus && player.injuryStatus !== "Active" && (
        <span
          className="shrink-0 font-mono text-[10px] text-[var(--signal-now)]"
          title={player.injuryStatus}
        >
          {player.injuryStatus.slice(0, 1)}
        </span>
      )}

      {tag && (
        <span
          className={`shrink-0 rounded-sm px-1.5 py-0.5 font-mono text-[9px] tracking-[0.06em] uppercase ${tag.className}`}
          title={
            player.newness === "new-to-team" && player.previousTeam
              ? `Was on ${player.previousTeam} last season`
              : player.newness === "unknown"
                ? "No 2025 NFL roster record — practice squad, out of the league, or undrafted"
                : "First NFL season"
          }
        >
          {tag.label}
          {player.newness === "new-to-team" && player.previousTeam
            ? ` ${player.previousTeam}`
            : ""}
        </span>
      )}

      {/* Projected points rather than ESPN's rank: the rank is sparse across
          the whole player universe, so a depth-chart backup shows as #1277 and
          reads like an error. */}
      <span
        className="w-10 shrink-0 text-right font-mono text-[11px] text-slate-500"
        title={player.espnRank !== null ? `ESPN rank ${player.espnRank}` : undefined}
      >
        {player.projectedPoints !== null && player.projectedPoints > 0
          ? player.projectedPoints.toFixed(0)
          : "—"}
      </span>
    </li>
  );
}

export function TeamDepthCard({
  chart,
  onlyOnBoard,
}: {
  chart: TeamDepthChart;
  onlyOnBoard: boolean;
}) {
  const positions = chart.positions
    .map((group) => ({
      ...group,
      players: onlyOnBoard
        ? group.players.filter((player) => player.onBoard)
        : group.players,
    }))
    .filter((group) => group.players.length > 0);

  if (positions.length === 0) return null;

  return (
    <article className="rounded-lg border border-slate-800 bg-slate-950/60 p-4">
      <header className="mb-3 flex items-baseline justify-between gap-2 border-b border-slate-800 pb-2">
        <h2 className="text-2xl leading-none tracking-wide">{chart.team}</h2>
        <p className="font-mono text-[10px] text-slate-500">
          {chart.rookies > 0 && `${chart.rookies} rookie${chart.rookies === 1 ? "" : "s"}`}
          {chart.rookies > 0 && chart.newcomers > 0 && " · "}
          {chart.newcomers > 0 && `${chart.newcomers} new`}
        </p>
      </header>

      <div className="space-y-3">
        {positions.map((group) => (
          <section key={group.position}>
            <h3
              className={`font-mono text-[10px] tracking-[0.14em] uppercase ${POSITION_TINT[group.position]}`}
            >
              {group.position}
            </h3>
            <ul className="mt-0.5 divide-y divide-slate-800/50">
              {group.players.map((player) => (
                <PlayerRow key={player.sleeperId} player={player} />
              ))}
            </ul>
          </section>
        ))}
      </div>
    </article>
  );
}
