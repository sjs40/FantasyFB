"use client";

import { useMemo, useState } from "react";
import type { MergedPlayer, Position } from "@/types/player";
import type { PlayerLinks } from "@/lib/relationships/playerLinks";
import { PlayerTable } from "./PlayerTable";

type TabValue = "ALL" | Position;
const TABS: TabValue[] = ["ALL", "QB", "RB", "WR", "TE", "DST", "K"];
type SortMode = "rank" | "vorp" | "points";
const SORT_LABELS: Record<SortMode, string> = { rank: "ESPN Rank", vorp: "VORP", points: "Proj. Points" };

export function TierBoard({
  players,
  starredIds,
  onToggleStar,
  doNotDraftIds,
  onToggleDoNotDraft,
  linksByEspnId,
}: {
  players: MergedPlayer[];
  starredIds: Set<number>;
  onToggleStar: (espnId: number) => void;
  doNotDraftIds: Set<number>;
  onToggleDoNotDraft: (espnId: number) => void;
  linksByEspnId?: Map<number, PlayerLinks>;
}) {
  const [activePosition, setActivePosition] = useState<TabValue>("RB");
  const [sortMode, setSortMode] = useState<SortMode>("rank");
  const [searchQuery, setSearchQuery] = useState("");
  const filteredPlayers = useMemo(
    () => {
      const byTab = players.filter(
        (player) => activePosition === "ALL" || player.position === activePosition,
      );
      const normalizedQuery = searchQuery.trim().toLowerCase();
      const bySearch = normalizedQuery
        ? byTab.filter((player) => player.fullName.toLowerCase().includes(normalizedQuery))
        : byTab;
      return bySearch.toSorted((a, b) => {
        if (sortMode === "vorp") return b.vorp - a.vorp;
        if (sortMode === "points") return b.projectedPoints - a.projectedPoints;
        return a.espnRankPPR - b.espnRankPPR;
      });
    },
    [activePosition, players, searchQuery, sortMode],
  );

  return (
    <section>
      <div className="mb-5 flex flex-wrap items-center gap-2">
        {TABS.map((tab) => (
          <button
            key={tab}
            type="button"
            onClick={() => setActivePosition(tab)}
            className={
              tab === activePosition
                ? "rounded-lg bg-cyan-400 px-4 py-2 text-sm font-bold text-slate-950"
                : "rounded-lg border border-slate-700 bg-slate-900 px-4 py-2 text-sm font-semibold text-slate-300 transition-colors hover:border-slate-500 hover:text-white"
            }
          >
            {tab === "ALL" ? "All" : tab}
          </button>
        ))}
        <label className="ml-auto">
          <span className="sr-only">Search players</span>
          <input
            type="text"
            value={searchQuery}
            onChange={(event) => setSearchQuery(event.target.value)}
            placeholder="Search players…"
            className="w-56 rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-100 outline-none placeholder:text-slate-500 focus:border-cyan-400"
          />
        </label>
      </div>
      <div className="mb-5 flex flex-wrap gap-2">
        {(Object.keys(SORT_LABELS) as SortMode[]).map((mode) => (
          <button
            key={mode}
            type="button"
            onClick={() => setSortMode(mode)}
            className={
              mode === sortMode
                ? "rounded bg-slate-700 px-3 py-1 text-xs font-semibold text-white"
                : "rounded border border-slate-800 px-3 py-1 text-xs text-slate-400"
            }
          >
            Sort: {SORT_LABELS[mode]}
          </button>
        ))}
      </div>

      <div className="mb-3 flex items-baseline justify-between">
        <h2 className="text-lg font-semibold text-white">{activePosition === "ALL" ? "All" : activePosition} rankings</h2>
        <p className="text-sm text-slate-400">{filteredPlayers.length} players</p>
      </div>
      <PlayerTable
        players={filteredPlayers}
        starredIds={starredIds}
        onToggleStar={onToggleStar}
        doNotDraftIds={doNotDraftIds}
        onToggleDoNotDraft={onToggleDoNotDraft}
        linksByEspnId={linksByEspnId}
      />
    </section>
  );
}
