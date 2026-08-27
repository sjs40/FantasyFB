"use client";

import { useEffect, useMemo, useState } from "react";
import type { MergedPlayer, Position } from "@/types/player";
import type { PlayerLinks } from "@/lib/relationships/playerLinks";
import { getSettings, updateSettings } from "@/lib/settings/storage";
import { PlayerTable, type SortKey, type SortState } from "./PlayerTable";

type TabValue = "ALL" | Position;
const TABS: TabValue[] = ["ALL", "QB", "RB", "WR", "TE", "DST", "K"];
const DEFAULT_DIRECTION: Record<SortKey, "asc" | "desc"> = {
  rank: "asc",
  tier: "asc",
  player: "asc",
  consensus: "asc",
  edge: "desc",
  vorp: "desc",
  points: "desc",
};

const SORT_ACCESSORS: Record<SortKey, (player: MergedPlayer) => number | string> = {
  tier: (player) => player.tier,
  player: (player) => player.fullName,
  rank: (player) => player.espnRankPPR,
  consensus: (player) => player.consensusRank ?? Number.MAX_SAFE_INTEGER,
  edge: (player) => player.edge ?? -Infinity,
  vorp: (player) => player.vorp,
  points: (player) => player.projectedPoints,
};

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
  const [sortState, setSortState] = useState<SortState>({ key: "rank", direction: "asc" });
  const [searchQuery, setSearchQuery] = useState("");
  const [settingsLoaded, setSettingsLoaded] = useState(false);

  useEffect(() => {
    const timeoutId = window.setTimeout(() => {
      const saved = getSettings();
      if (saved.activeTab && TABS.includes(saved.activeTab as TabValue)) {
        setActivePosition(saved.activeTab as TabValue);
      }
      const savedSort = saved.sortState;
      const validSortKey = savedSort && Object.prototype.hasOwnProperty.call(DEFAULT_DIRECTION, savedSort.key);
      if (validSortKey && (savedSort?.direction === "asc" || savedSort?.direction === "desc")) {
        setSortState({ key: savedSort.key as SortKey, direction: savedSort.direction });
      }
      setSettingsLoaded(true);
    }, 0);
    return () => window.clearTimeout(timeoutId);
  }, []);

  useEffect(() => {
    if (!settingsLoaded) return;
    updateSettings({ activeTab: activePosition, sortState });
  }, [activePosition, settingsLoaded, sortState]);

  function handleSortChange(key: SortKey) {
    setSortState((current) =>
      current.key === key
        ? { key, direction: current.direction === "asc" ? "desc" : "asc" }
        : { key, direction: DEFAULT_DIRECTION[key] },
    );
  }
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
        const av = SORT_ACCESSORS[sortState.key](a);
        const bv = SORT_ACCESSORS[sortState.key](b);
        const comparison = typeof av === "string"
          ? av.localeCompare(bv as string)
          : av - (bv as number);
        return sortState.direction === "asc" ? comparison : -comparison;
      });
    },
    [activePosition, players, searchQuery, sortState],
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
        sortState={sortState}
        onSortChange={handleSortChange}
      />
    </section>
  );
}
