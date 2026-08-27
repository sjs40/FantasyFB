"use client";

import { useEffect, useMemo, useState } from "react";
import type { MergedPlayer, Position } from "@/types/player";
import type { PlayerLinks } from "@/lib/relationships/playerLinks";
import { getSettings, updateSettings } from "@/lib/settings/storage";
import { PlayerTable, type SortKey, type SortState } from "./PlayerTable";

type TabValue = "ALL" | Position;
const TABS: TabValue[] = ["ALL", "QB", "RB", "WR", "TE", "DST", "K"];
type PageSize = 25 | 50 | 100 | "all";
const PAGE_SIZE_OPTIONS: PageSize[] = [25, 50, 100, "all"];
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
  const [pageSize, setPageSize] = useState<PageSize>(50);
  const [page, setPage] = useState(1);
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
      if (saved.pageSize === "all" || saved.pageSize === 25 || saved.pageSize === 50 || saved.pageSize === 100) {
        setPageSize(saved.pageSize);
      }
      setSettingsLoaded(true);
    }, 0);
    return () => window.clearTimeout(timeoutId);
  }, []);

  useEffect(() => {
    if (!settingsLoaded) return;
    updateSettings({ activeTab: activePosition, sortState, pageSize });
  }, [activePosition, pageSize, settingsLoaded, sortState]);

  function handleSortChange(key: SortKey) {
    setPage(1);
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
  const totalCount = filteredPlayers.length;
  const totalPages = pageSize === "all" ? 1 : Math.max(1, Math.ceil(totalCount / pageSize));
  const pagedPlayers = useMemo(() => {
    if (pageSize === "all") return filteredPlayers;
    const start = (page - 1) * pageSize;
    return filteredPlayers.slice(start, start + pageSize);
  }, [filteredPlayers, page, pageSize]);

  return (
    <section>
      <div className="mb-5 flex flex-wrap items-center gap-2">
        {TABS.map((tab) => (
          <button
            key={tab}
            type="button"
            onClick={() => {
              setActivePosition(tab);
              setPage(1);
            }}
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
            onChange={(event) => {
              setSearchQuery(event.target.value);
              setPage(1);
            }}
            placeholder="Search players…"
            className="w-56 rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-100 outline-none placeholder:text-slate-500 focus:border-cyan-400"
          />
        </label>
      </div>
      <div className="mb-3 flex items-baseline justify-between">
        <h2 className="text-lg font-semibold text-white">{activePosition === "ALL" ? "All" : activePosition} rankings</h2>
        <p className="text-sm text-slate-400">{totalCount} players</p>
      </div>
      <PlayerTable
        players={pagedPlayers}
        starredIds={starredIds}
        onToggleStar={onToggleStar}
        doNotDraftIds={doNotDraftIds}
        onToggleDoNotDraft={onToggleDoNotDraft}
        linksByEspnId={linksByEspnId}
        sortState={sortState}
        onSortChange={handleSortChange}
      />
      <div className="mt-4 flex flex-wrap items-center justify-between gap-3 text-sm text-slate-400">
        <div className="flex items-center gap-2">
          <span>Show</span>
          {PAGE_SIZE_OPTIONS.map((size) => (
            <button
              key={size}
              type="button"
              onClick={() => {
                setPageSize(size);
                setPage(1);
              }}
              className={size === pageSize ? "rounded bg-slate-700 px-2 py-1 text-xs font-semibold text-white" : "rounded border border-slate-800 px-2 py-1 text-xs"}
            >
              {size === "all" ? "All" : size}
            </button>
          ))}
        </div>
        {pageSize !== "all" && totalCount > 0 && (
          <div className="flex items-center gap-3">
            <span>{(page - 1) * pageSize + 1}–{Math.min(page * pageSize, totalCount)} of {totalCount}</span>
            <button type="button" disabled={page === 1} onClick={() => setPage((current) => current - 1)} className="disabled:opacity-30">‹ Prev</button>
            <span>Page {page} of {totalPages}</span>
            <button type="button" disabled={page === totalPages} onClick={() => setPage((current) => current + 1)} className="disabled:opacity-30">Next ›</button>
          </div>
        )}
      </div>
    </section>
  );
}
