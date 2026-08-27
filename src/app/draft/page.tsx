"use client";

import { useEffect, useMemo, useState } from "react";
import { DraftBoard } from "@/components/DraftBoard";
import { OpponentTracker } from "@/components/OpponentTracker";
import type { DraftPick } from "@/lib/espn/draft";
import type { TeamInfo } from "@/lib/espn/league";
import type { MergedPlayer, RosterSlotCounts } from "@/types/player";
import { getWatchlist, type WatchlistEntry } from "@/lib/watchlist/storage";
import { getSettings, updateSettings } from "@/lib/settings/storage";
import { computeTeamGrades } from "@/lib/valuation/teamGrades";
import { TeamGrades } from "@/components/TeamGrades";

interface LeagueResponse {
  rosterSlots: RosterSlotCounts;
  teams: TeamInfo[];
}

const POLL_INTERVAL_MS = 3_000;
const LEAGUE_ID = "1234567";

export default function DraftPage() {
  const [players, setPlayers] = useState<MergedPlayer[] | null>(null);
  const [rosterSlots, setRosterSlots] = useState<RosterSlotCounts | null>(null);
  const [teams, setTeams] = useState<TeamInfo[]>([]);
  const [livePicks, setLivePicks] = useState<DraftPick[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [syncError, setSyncError] = useState<string | null>(null);
  const [watchlistEntries, setWatchlistEntries] = useState<WatchlistEntry[]>([]);
  const [myTeamId, setMyTeamId] = useState(-1);
  const [settingsLoaded, setSettingsLoaded] = useState(false);

  useEffect(() => {
    const timeoutId = window.setTimeout(() => {
      const saved = getSettings().myTeamId;
      if (typeof saved === "number" && Number.isFinite(saved)) setMyTeamId(saved);
      setSettingsLoaded(true);
    }, 0);
    return () => window.clearTimeout(timeoutId);
  }, []);

  useEffect(() => {
    if (!settingsLoaded) return;
    updateSettings({ myTeamId });
  }, [myTeamId, settingsLoaded]);

  const teamGrades = useMemo(
    () => computeTeamGrades(livePicks, players ?? [], teams),
    [livePicks, players, teams],
  );

  useEffect(() => {
    let cancelled = false;

    async function load() {
      try {
        const [playersResponse, leagueResponse] = await Promise.all([
          fetch("/api/players"),
          fetch("/api/league"),
        ]);
        if (!playersResponse.ok || !leagueResponse.ok) {
          throw new Error("Failed to load draft data");
        }

        const [playersData, leagueData] = (await Promise.all([
          playersResponse.json(),
          leagueResponse.json(),
        ])) as [MergedPlayer[], LeagueResponse];
        if (!cancelled) {
          setPlayers(playersData);
          setRosterSlots(leagueData.rosterSlots);
          setTeams(leagueData.teams);
        }
      } catch (loadError) {
        if (!cancelled) setError(String(loadError));
      }
    }

    void load();
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    const timeoutId = window.setTimeout(() => {
      setWatchlistEntries(getWatchlist(LEAGUE_ID));
    }, 0);
    return () => window.clearTimeout(timeoutId);
  }, []);

  useEffect(() => {
    let cancelled = false;

    async function pollDraft() {
      try {
        const response = await fetch("/api/draft");
        if (!response.ok) throw new Error(`${response.status}`);
        const picks = (await response.json()) as DraftPick[];
        if (!cancelled) {
          setLivePicks(picks);
          setSyncError(null);
        }
      } catch (pollError) {
        if (!cancelled) setSyncError(String(pollError));
      }
    }

    void pollDraft();
    const intervalId = window.setInterval(() => void pollDraft(), POLL_INTERVAL_MS);
    return () => {
      cancelled = true;
      window.clearInterval(intervalId);
    };
  }, []);

  return (
    <main className="min-h-full bg-slate-950 px-4 py-8 text-slate-100 sm:px-8">
      <div className="mx-auto max-w-5xl">
        <header className="mb-8 border-b border-slate-800 pb-6">
          <p className="mb-2 text-sm font-semibold tracking-[0.18em] text-cyan-300 uppercase">
            ESPN League 1234567
          </p>
          <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">In-Draft Companion</h1>
          <p className="mt-2 max-w-2xl text-slate-400">
            Live picks, need-adjusted recommendations, and draft-room alerts in one view.
          </p>
        </header>

        {error && (
          <p className="rounded-lg border border-rose-900 bg-rose-950/50 p-4 text-rose-200">{error}</p>
        )}
        {!players || !rosterSlots ? (
          !error && <p className="rounded-lg border border-slate-800 bg-slate-900 p-4 text-slate-300">Loading draft board…</p>
        ) : (
          <div className="space-y-6">
            <DraftBoard
              players={players}
              rosterSlots={rosterSlots}
              livePicks={livePicks}
              syncError={syncError}
              watchlistEntries={watchlistEntries}
              teams={teams}
              myTeamId={myTeamId}
              onTeamIdChange={setMyTeamId}
            />
            <OpponentTracker players={players} teams={teams} livePicks={livePicks} />
            <TeamGrades grades={teamGrades} myTeamId={myTeamId} />
          </div>
        )}
      </div>
    </main>
  );
}
