"use client";

import { TierBoard } from "@/components/TierBoard";
import type { MergedPlayer } from "@/types/player";
import { useEffect, useState } from "react";

export default function PreDraftBoardPage() {
  const [players, setPlayers] = useState<MergedPlayer[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/players")
      .then((response) => {
        if (!response.ok) {
          throw new Error(`Failed to load players: ${response.status}`);
        }

        return response.json() as Promise<MergedPlayer[]>;
      })
      .then(setPlayers)
      .catch((fetchError: unknown) => setError(String(fetchError)));
  }, []);

  return (
    <main className="min-h-full bg-slate-950 px-4 py-8 text-slate-100 sm:px-8">
      <div className="mx-auto max-w-7xl">
        <header className="mb-8 border-b border-slate-800 pb-6">
          <p className="mb-2 text-sm font-semibold tracking-[0.18em] text-cyan-300 uppercase">
            ESPN League 1234567
          </p>
          <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">
            Pre-Draft Board
          </h1>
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
        {!players && !error && (
          <p className="rounded-lg border border-slate-800 bg-slate-900 p-4 text-slate-300">
            Loading player rankings…
          </p>
        )}
        {players && <TierBoard players={players} />}
      </div>
    </main>
  );
}
