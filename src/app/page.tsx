"use client";

import { TierBoard } from "@/components/TierBoard";
import { ScenarioPlanner } from "@/components/ScenarioPlanner";
import { RoundTargetOverlay } from "@/components/RoundTargetOverlay";
import { WatchlistPanel } from "@/components/WatchlistPanel";
import type { LeagueSettings } from "@/lib/espn/league";
import { buildPlayerLinks } from "@/lib/relationships/playerLinks";
import { downloadCsv, playersToCsv } from "@/lib/export/exportCheatSheet";
import { getSettings, updateSettings } from "@/lib/settings/storage";
import type { MergedPlayer } from "@/types/player";
import {
  getWatchlist,
  removeWatchlistEntry,
  setWatchlistEntry,
  type WatchlistEntry,
} from "@/lib/watchlist/storage";
import { useEffect, useMemo, useState } from "react";

export default function PreDraftBoardPage() {
  const [players, setPlayers] = useState<MergedPlayer[] | null>(null);
  const [leagueSettings, setLeagueSettings] = useState<LeagueSettings | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [watchlistEntries, setWatchlistEntries] = useState<WatchlistEntry[]>([]);
  const [draftSlot, setDraftSlot] = useState(1);
  const [settingsLoaded, setSettingsLoaded] = useState(false);

  useEffect(() => {
    const timeoutId = window.setTimeout(() => {
      const saved = getSettings().draftSlot;
      if (typeof saved === "number" && Number.isFinite(saved)) {
        setDraftSlot(Math.min(12, Math.max(1, Math.trunc(saved))));
      }
      setSettingsLoaded(true);
    }, 0);
    return () => window.clearTimeout(timeoutId);
  }, []);

  useEffect(() => {
    if (!settingsLoaded) return;
    updateSettings({ draftSlot });
  }, [draftSlot, settingsLoaded]);

  useEffect(() => {
    Promise.all([fetch("/api/players"), fetch("/api/league")])
      .then(async ([playersResponse, leagueResponse]) => {
        if (!playersResponse.ok) {
          throw new Error(`Failed to load players: ${playersResponse.status}`);
        }
        if (!leagueResponse.ok) {
          throw new Error(`Failed to load league settings: ${leagueResponse.status}`);
        }

        const [playersData, leagueData] = await Promise.all([
          playersResponse.json() as Promise<MergedPlayer[]>,
          leagueResponse.json() as Promise<LeagueSettings>,
        ]);
        setPlayers(playersData);
        setLeagueSettings(leagueData);
      })
      .catch((fetchError: unknown) => setError(String(fetchError)));
  }, []);

  const leagueId = leagueSettings?.leagueId ?? null;

  useEffect(() => {
    if (!leagueId) return;
    const timeoutId = window.setTimeout(() => {
      setWatchlistEntries(getWatchlist(leagueId));
    }, 0);

    return () => window.clearTimeout(timeoutId);
  }, [leagueId]);

  const starredIds = useMemo(
    () => new Set(watchlistEntries.filter((entry) => entry.flag === "star").map((entry) => entry.espnId)),
    [watchlistEntries],
  );
  const doNotDraftIds = useMemo(
    () => new Set(watchlistEntries.filter((entry) => entry.flag === "do-not-draft").map((entry) => entry.espnId)),
    [watchlistEntries],
  );
  const linksByEspnId = useMemo(() => (players ? buildPlayerLinks(players) : new Map()), [players]);

  function toggleStar(espnId: number) {
    if (!leagueId) return;
    const existing = watchlistEntries.find((entry) => entry.espnId === espnId);

    if (existing?.flag === "star") {
      removeWatchlistEntry(leagueId, espnId);
    } else {
      setWatchlistEntry(leagueId, {
        espnId,
        flag: "star",
        note: existing?.note ?? "",
      });
    }

    setWatchlistEntries(getWatchlist(leagueId));
  }

  function toggleDoNotDraft(espnId: number) {
    if (!leagueId) return;
    const existing = watchlistEntries.find((entry) => entry.espnId === espnId);
    if (existing?.flag === "do-not-draft") {
      removeWatchlistEntry(leagueId, espnId);
    } else {
      setWatchlistEntry(leagueId, {
        espnId,
        flag: "do-not-draft",
        note: existing?.note ?? "",
      });
    }
    setWatchlistEntries(getWatchlist(leagueId));
  }

  function updateNote(espnId: number, note: string) {
    if (!leagueId) return;
    const existing = watchlistEntries.find((entry) => entry.espnId === espnId);
    if (!existing) return;
    setWatchlistEntry(leagueId, { ...existing, note });
    setWatchlistEntries(getWatchlist(leagueId));
  }

  return (
    <main className="min-h-full bg-slate-950 px-4 py-8 text-slate-100 sm:px-8">
      <div className="mx-auto max-w-7xl">
        <header className="mb-8 border-b border-slate-800 pb-6">
          <p className="mb-2 text-sm font-semibold tracking-[0.18em] text-cyan-300 uppercase">
            {leagueId ? `ESPN League ${leagueId}` : "ESPN League"}
          </p>
          <div className="flex flex-wrap items-start justify-between gap-4">
            <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">
              Pre-Draft Board
            </h1>
            {players && (
              <button
                type="button"
                onClick={() => downloadCsv(`cheat-sheet-${new Date().toISOString().slice(0, 10)}.csv`, playersToCsv(players, watchlistEntries))}
                className="rounded-lg border border-slate-700 px-4 py-2 text-sm font-semibold text-slate-300 hover:border-slate-500 hover:text-white"
              >
                Export cheat sheet (CSV)
              </button>
            )}
          </div>
          <p className="mt-2 max-w-2xl text-slate-400">
            ESPN rankings compared with consensus. Positive edge highlights players ESPN
            ranks lower than the market.
          </p>
        </header>

        {error && (
          <p className="rounded-lg border border-rose-900 bg-rose-950/50 p-4 text-rose-200">
            {error}
          </p>
        )}
        {leagueSettings && leagueSettings.scoringWarnings.length === 0 && (
          <p className="mb-4 text-xs text-emerald-400">
            Verified: league scoring matches standard PPR — projections and tiers are aligned.
          </p>
        )}
        {leagueSettings && leagueSettings.scoringWarnings.length > 0 && (
          <div className="mb-4 rounded-lg border border-amber-700/60 bg-amber-950/40 p-3 text-xs text-amber-200">
            {leagueSettings.scoringWarnings.map((warning) => (
              <p key={warning}>⚠ {warning}</p>
            ))}
          </div>
        )}
        {!players && !error && (
          <p className="rounded-lg border border-slate-800 bg-slate-900 p-4 text-slate-300">
            Loading player rankings…
          </p>
        )}
        {players && (
          <div className="space-y-6">
            <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_18rem]">
              <TierBoard
                players={players}
                starredIds={starredIds}
                onToggleStar={toggleStar}
                doNotDraftIds={doNotDraftIds}
                onToggleDoNotDraft={toggleDoNotDraft}
                linksByEspnId={linksByEspnId}
              />
              <WatchlistPanel
                players={players}
                entries={watchlistEntries}
                onToggleStar={toggleStar}
                onToggleDoNotDraft={toggleDoNotDraft}
                onUpdateNote={updateNote}
              />
            </div>
            <ScenarioPlanner players={players} teamCount={12} draftSlot={draftSlot} onDraftSlotChange={setDraftSlot} />
            <RoundTargetOverlay players={players} teamCount={12} draftSlot={draftSlot} />
          </div>
        )}
      </div>
    </main>
  );
}
