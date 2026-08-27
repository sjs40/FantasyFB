"use client";

import type { MergedPlayer } from "@/types/player";
import type { WatchlistEntry } from "@/lib/watchlist/storage";

export function WatchlistPanel({
  players,
  entries,
  onToggleStar,
  onToggleDoNotDraft,
  onUpdateNote,
}: {
  players: MergedPlayer[];
  entries: WatchlistEntry[];
  onToggleStar: (espnId: number) => void;
  onToggleDoNotDraft: (espnId: number) => void;
  onUpdateNote: (espnId: number, note: string) => void;
}) {
  const starred = entries.filter((entry) => entry.flag === "star");
  const doNotDraft = entries.filter((entry) => entry.flag === "do-not-draft");

  function renderEntry(entry: WatchlistEntry, onRemove: () => void) {
    const player = players.find((candidate) => candidate.espnId === entry.espnId);
    return (
      <li key={entry.espnId} className="space-y-1 text-sm">
        <div className="flex items-center justify-between gap-3">
          <span className="truncate text-slate-200">{player?.fullName ?? `#${entry.espnId}`}</span>
          <button type="button" onClick={onRemove} className="shrink-0 text-xs font-semibold text-rose-300 hover:text-rose-200">
            Remove
          </button>
        </div>
        <input
          type="text"
          defaultValue={entry.note}
          placeholder="Add a note…"
          onBlur={(event) => onUpdateNote(entry.espnId, event.target.value)}
          className="w-full rounded border border-slate-800 bg-slate-950 px-2 py-1 text-xs text-slate-300 outline-none focus:border-cyan-400"
        />
      </li>
    );
  }

  return (
    <aside className="space-y-6 rounded-xl border border-slate-800 bg-slate-900/60 p-5">
      <div>
        <div className="mb-3 flex items-center justify-between">
          <h2 className="font-semibold text-white">Starred</h2>
          <span className="rounded-full bg-cyan-400/10 px-2 py-1 text-xs font-semibold text-cyan-300">{starred.length}</span>
        </div>
        <ul className="space-y-3">
          {starred.map((entry) => renderEntry(entry, () => onToggleStar(entry.espnId)))}
          {starred.length === 0 && <li className="text-sm text-slate-500">Star players from the table to track them here.</li>}
        </ul>
      </div>
      <div>
        <div className="mb-3 flex items-center justify-between">
          <h2 className="font-semibold text-white">Do not draft</h2>
          <span className="rounded-full bg-rose-400/10 px-2 py-1 text-xs font-semibold text-rose-300">{doNotDraft.length}</span>
        </div>
        <ul className="space-y-3">
          {doNotDraft.map((entry) => renderEntry(entry, () => onToggleDoNotDraft(entry.espnId)))}
          {doNotDraft.length === 0 && <li className="text-sm text-slate-500">Flag players to keep them out of suggestions.</li>}
        </ul>
      </div>
    </aside>
  );
}
