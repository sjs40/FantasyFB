"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { DraftBoard } from "@/components/DraftBoard";
import { OpponentTracker } from "@/components/OpponentTracker";
import type { DraftPick } from "@/lib/espn/draft";
import type { TeamInfo } from "@/lib/espn/league";
import type { MergedPlayer, RosterSlotCounts } from "@/types/player";
import { getWatchlist, type WatchlistEntry } from "@/lib/watchlist/storage";
import { getSettings, updateSettings } from "@/lib/settings/storage";
import { computeTeamGrades } from "@/lib/valuation/teamGrades";
import { TeamGrades } from "@/components/TeamGrades";
import { PanelBoundary } from "@/components/PanelBoundary";
import { RecommendationPanel } from "@/components/RecommendationPanel";
import { getPickClock } from "@/lib/draft/pickClock";
import { buildRecommendations } from "@/lib/draft/recommend";

interface LeagueResponse {
  leagueId: string;
  rosterSlots: RosterSlotCounts;
  teams: TeamInfo[];
  teamCount: number;
  pickOrder: number[];
  rounds: number;
}

const POLL_INTERVAL_MS = 3_000;
const LEAGUE_REFRESH_INTERVAL_MS = 60_000;

export default function DraftPage() {
  const [players, setPlayers] = useState<MergedPlayer[] | null>(null);
  const [rosterSlots, setRosterSlots] = useState<RosterSlotCounts | null>(null);
  const [teams, setTeams] = useState<TeamInfo[]>([]);
  const [leagueId, setLeagueId] = useState<string | null>(null);
  const [pickOrder, setPickOrder] = useState<number[]>([]);
  const [rounds, setRounds] = useState(16);
  const [teamCount, setTeamCount] = useState(0);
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

  // Owned here rather than inside DraftBoard so the recommendation panel and
  // the board are always looking at the identical set of available players.
  const [manualDraftedIds, setManualDraftedIds] = useState<Set<number>>(new Set());

  const markDraftedManually = useCallback((espnId: number) => {
    setManualDraftedIds((previous) => new Set(previous).add(espnId));
  }, []);

  const doNotDraftIds = useMemo(
    () =>
      new Set(
        watchlistEntries
          .filter((entry) => entry.flag === "do-not-draft")
          .map((entry) => entry.espnId),
      ),
    [watchlistEntries],
  );

  const availablePlayers = useMemo(() => {
    if (!players) return [];
    const drafted = new Set<number>(
      livePicks
        .filter((pick): pick is DraftPick & { playerId: number } => pick.playerId !== null)
        .map((pick) => pick.playerId),
    );
    for (const id of manualDraftedIds) drafted.add(id);
    return players.filter(
      (player) => !drafted.has(player.espnId) && !doNotDraftIds.has(player.espnId),
    );
  }, [players, livePicks, manualDraftedIds, doNotDraftIds]);

  const myRosterCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    if (!players) return counts;
    const myPickedIds = new Set(
      livePicks
        .filter((pick) => pick.teamId === myTeamId && pick.playerId !== null)
        .map((pick) => pick.playerId),
    );
    for (const player of players) {
      if (myPickedIds.has(player.espnId)) {
        counts[player.position] = (counts[player.position] ?? 0) + 1;
      }
    }
    return counts;
  }, [livePicks, players, myTeamId]);

  const clock = useMemo(
    () =>
      getPickClock({
        livePicks,
        pickOrder,
        myTeamId,
        teamCount: teamCount || teams.length || 12,
        rounds,
      }),
    [livePicks, pickOrder, myTeamId, teamCount, teams.length, rounds],
  );

  const recommendationSet = useMemo(() => {
    if (!players || !rosterSlots) {
      return { waitPickNumber: null, recommendations: [] };
    }
    return buildRecommendations({
      available: availablePlayers,
      livePicks,
      clock,
      rosterSlots,
      teamCount: teamCount || teams.length || 12,
      myRosterCounts,
      allPlayers: players,
      // Deliberately unlimited: the panel slices the visible list itself, but
      // the cost-of-waiting strip needs every position — including ones whose
      // best player is nowhere near the overall top of the board.
    });
  }, [
    players,
    rosterSlots,
    availablePlayers,
    livePicks,
    clock,
    teamCount,
    teams.length,
    myRosterCounts,
  ]);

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
          setLeagueId(leagueData.leagueId);
          setPickOrder(leagueData.pickOrder ?? []);
          setRounds(leagueData.rounds ?? 16);
          setTeamCount(leagueData.teamCount ?? leagueData.teams.length);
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

  // ESPN publishes the real draft order only shortly before the draft, so the
  // pickOrder fetched on mount can go stale while this page sits open. Re-read
  // the league settings periodically; the slot also self-corrects from
  // round-one picks once the draft actually starts.
  useEffect(() => {
    let cancelled = false;

    async function refreshLeague() {
      try {
        const response = await fetch("/api/league");
        if (!response.ok) return;
        const leagueData = (await response.json()) as LeagueResponse;
        if (cancelled) return;
        setPickOrder(leagueData.pickOrder ?? []);
        setRounds(leagueData.rounds ?? 16);
        setTeamCount(leagueData.teamCount ?? leagueData.teams.length);
        setTeams(leagueData.teams);
      } catch {
        // A failed refresh just leaves the previous settings in place.
      }
    }

    const intervalId = window.setInterval(
      () => void refreshLeague(),
      LEAGUE_REFRESH_INTERVAL_MS,
    );
    return () => {
      cancelled = true;
      window.clearInterval(intervalId);
    };
  }, []);

  useEffect(() => {
    if (!leagueId) return;
    const timeoutId = window.setTimeout(() => {
      setWatchlistEntries(getWatchlist(leagueId));
    }, 0);
    return () => window.clearTimeout(timeoutId);
  }, [leagueId]);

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
    <main className="min-h-full px-4 py-6 text-slate-100 sm:px-8">
      <div className="mx-auto max-w-7xl">
        <header className="mb-6 flex flex-wrap items-end justify-between gap-4 border-b border-slate-800 pb-5">
          <div>
            <p className="font-mono text-[11px] tracking-[0.2em] text-[var(--accent)] uppercase">
              {leagueId ? `ESPN League ${leagueId}` : "ESPN League"}
            </p>
            <h1 className="mt-1 text-4xl tracking-wide uppercase">In-Draft Companion</h1>
            <p className="mt-1.5 flex items-center gap-2 font-mono text-[11px] text-slate-500">
              <span
                className={`inline-block h-1.5 w-1.5 rounded-full ${
                  syncError ? "bg-rose-400" : "bg-[var(--signal-wait)]"
                }`}
              />
              {syncError ? "sync error — use manual mark-drafted" : "live sync"}
              <span className="text-slate-700">/</span>
              {livePicks.filter((pick) => pick.playerId !== null).length} picks in
            </p>
          </div>
          <label className="text-sm text-slate-300">
            <span className="mr-2 font-mono text-[11px] tracking-[0.12em] text-slate-500 uppercase">
              Your team
            </span>
            <select
              value={myTeamId}
              onChange={(event) => setMyTeamId(Number(event.target.value))}
              className="max-w-56 rounded-sm border border-slate-700 bg-slate-950 px-2 py-1.5 text-slate-100"
            >
              <option value={-1}>Select your team…</option>
              {teams.map((team) => (
                <option key={team.teamId} value={team.teamId}>
                  {team.teamName}
                </option>
              ))}
            </select>
          </label>
        </header>

        {error && (
          <p className="rounded-lg border border-rose-900 bg-rose-950/50 p-4 text-rose-200">
            {error}
          </p>
        )}
        {!players || !rosterSlots ? (
          !error && (
            <p className="rounded-lg border border-slate-800 bg-slate-900 p-4 text-slate-300">
              Loading draft board…
            </p>
          )
        ) : (
          <div className="grid gap-6 lg:grid-cols-[minmax(0,1.7fr)_minmax(0,1fr)] lg:items-start">
            {/* Primary column: what to do right now. */}
            <div className="space-y-6">
              <PanelBoundary title="Turn-aware board">
                <RecommendationPanel
                  clock={clock}
                  recommendations={recommendationSet.recommendations}
                  waitPickNumber={recommendationSet.waitPickNumber}
                />
              </PanelBoundary>

              <DraftBoard
                players={players}
                rosterSlots={rosterSlots}
                livePicks={livePicks}
                syncError={syncError}
                watchlistEntries={watchlistEntries}
                teams={teams}
                myTeamId={myTeamId}
                draftSlot={clock.mySlot}
                manualDraftedIds={manualDraftedIds}
                onMarkDrafted={markDraftedManually}
              />
            </div>

            {/* Right rail: context you glance at, not act on. */}
            <div className="space-y-6">
              <PanelBoundary title="Opponent tracker">
                <OpponentTracker players={players} teams={teams} livePicks={livePicks} />
              </PanelBoundary>
              <PanelBoundary title="Team grades">
                <TeamGrades grades={teamGrades} myTeamId={myTeamId} />
              </PanelBoundary>
            </div>
          </div>
        )}
      </div>
    </main>
  );
}
