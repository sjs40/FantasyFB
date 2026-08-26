"use client";

import type { MergedPlayer } from "@/types/player";
import type { WatchlistEntry } from "@/lib/watchlist/storage";

export function WatchlistPanel({
  players,
  entries,
  onToggleStar,
}: {
  players: MergedPlayer[];
  entries: WatchlistEntry[];
  onToggleStar: (espnId: number) => void;
}) {
  const starred = entries.filter((entry) => entry.flag === "star");

  return (
    <aside className="rounded-xl border border-slate-800 bg-slate-900/60 p-5">
      <div className="mb-4 flex items-center justify-between">
        <h2 className="font-semibold text-white">Watchlist</h2>
        <span className="rounded-full bg-cyan-400/10 px-2 py-1 text-xs font-semibold text-cyan-300">
          {starred.length}
        </span>
      </div>
      <ul className="space-y-2">
        {starred.map((entry) => {
          const player = players.find((candidate) => candidate.espnId === entry.espnId);
          return (
            <li key={entry.espnId} className="flex items-center justify-between gap-3 text-sm">
              <span className="truncate text-slate-200">
                {player?.fullName ?? `#${entry.espnId}`}
              </span>
              <button
                type="button"
                onClick={() => onToggleStar(entry.espnId)}
                className="shrink-0 text-xs font-semibold text-rose-300 hover:text-rose-200"
              >
                Remove
              </button>
            </li>
          );
        })}
        {starred.length === 0 && (
          <li className="text-sm text-slate-500">Star players from the table to track them here.</li>
        )}
      </ul>
    </aside>
  );
}
