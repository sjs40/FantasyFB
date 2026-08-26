"use client";

import { useEffect, useState } from "react";
import { DraftBoard } from "@/components/DraftBoard";
import type { MergedPlayer, RosterSlotCounts } from "@/types/player";

interface LeagueResponse {
  rosterSlots: RosterSlotCounts;
}

export default function DraftPage() {
  const [players, setPlayers] = useState<MergedPlayer[] | null>(null);
  const [rosterSlots, setRosterSlots] = useState<RosterSlotCounts | null>(null);
  const [error, setError] = useState<string | null>(null);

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
          <DraftBoard players={players} rosterSlots={rosterSlots} />
        )}
      </div>
    </main>
  );
}
