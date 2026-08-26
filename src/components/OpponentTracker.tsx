"use client";

import type { DraftPick } from "@/lib/espn/draft";
import type { TeamInfo } from "@/lib/espn/league";
import type { MergedPlayer } from "@/types/player";
import { useState } from "react";

export function OpponentTracker({
  players,
  teams,
  livePicks,
}: {
  players: MergedPlayer[];
  teams: TeamInfo[];
  livePicks: DraftPick[];
}) {
  const [expanded, setExpanded] = useState(true);

  return (
    <section className="rounded-xl border border-slate-800 bg-slate-900/80 p-5">
      <button
        type="button"
        onClick={() => setExpanded((value) => !value)}
        className="flex w-full items-center justify-between text-left"
      >
        <span>
          <span className="block text-lg font-semibold">Opponent rosters</span>
          <span className="text-sm text-slate-400">Track every team’s picks as the draft progresses.</span>
        </span>
        <span className="text-xl text-slate-400" aria-hidden="true">{expanded ? "▾" : "▸"}</span>
      </button>

      {expanded && (
        <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {teams.map((team) => {
            const picks = livePicks
              .filter((pick) => pick.teamId === team.teamId && pick.playerId !== null)
              .sort((a, b) => a.overallPickNumber - b.overallPickNumber);

            return (
              <div key={team.teamId} className="rounded-lg border border-slate-800 bg-slate-950/70 p-3">
                <h3 className="truncate text-sm font-semibold text-slate-200">{team.teamName}</h3>
                <p className="mt-1 text-xs text-slate-500">Team {team.teamId} · {picks.length} picks</p>
                <ul className="mt-3 space-y-1 text-xs text-slate-400">
                  {picks.map((pick) => {
                    const player = players.find((candidate) => candidate.espnId === pick.playerId);
                    return <li key={pick.overallPickNumber}>{player?.fullName ?? `Player #${pick.playerId}`}</li>;
                  })}
                  {picks.length === 0 && <li className="italic text-slate-600">No picks yet</li>}
                </ul>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
