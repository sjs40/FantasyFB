"use client";

import { useCallback, useEffect, useState } from "react";
import { PanelBoundary } from "@/components/PanelBoundary";
import { StrategyOutcomeCard } from "@/components/StrategyOutcomeCard";
import type { SimulationResult } from "@/lib/sim/runSimulations";
import type { TeamInfo } from "@/lib/espn/league";
import { getSettings } from "@/lib/settings/storage";

interface SimulateResponse extends SimulationResult {
  teamCount: number;
  elapsedMs: number;
  opponentsModelled: number;
  poolSize: number;
  myTeamId: number | null;
  teams: TeamInfo[];
  pickOrder: number[];
  error?: string;
}

const SIM_CHOICES = [200, 400, 800] as const;

export default function SimulatorPage() {
  const [slot, setSlot] = useState(1);
  /** Slot the league's published order actually puts this user in. */
  const [mySlot, setMySlot] = useState<number | null>(null);
  const [rounds, setRounds] = useState(10);
  const [sims, setSims] = useState<number>(400);
  const [data, setData] = useState<SimulateResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;

    // Deferred so this reads localStorage after hydration rather than during
    // render, matching how the draft page loads the same setting.
    const timeoutId = window.setTimeout(() => {
      void (async () => {
        const savedTeamId = getSettings().myTeamId;
        if (typeof savedTeamId !== "number" || savedTeamId <= 0) return;
        try {
          const response = await fetch("/api/league");
          if (!response.ok) return;
          const league = (await response.json()) as { pickOrder?: number[] };
          const index = (league.pickOrder ?? []).indexOf(savedTeamId);
          if (cancelled || index < 0) return;
          setMySlot(index + 1);
          setSlot(index + 1);
        } catch {
          // Leave the default in place; the selector still works by hand.
        }
      })();
    }, 0);

    return () => {
      cancelled = true;
      window.clearTimeout(timeoutId);
    };
  }, []);

  const run = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await fetch(
        `/api/simulate?slot=${slot}&rounds=${rounds}&sims=${sims}`,
      );
      const payload = (await response.json()) as SimulateResponse;
      if (!response.ok || payload.error) {
        throw new Error(payload.error ?? `Request failed (${response.status})`);
      }
      setData(payload);
    } catch (runError) {
      setError(String(runError));
    } finally {
      setLoading(false);
    }
  }, [slot, rounds, sims]);

  const points = data?.outcomes.flatMap((outcome) => [
    outcome.p10Points,
    outcome.p90Points,
  ]) ?? [0, 1];
  const min = Math.min(...points);
  const max = Math.max(...points);
  const bestMean = data?.outcomes[0]?.meanPoints ?? 0;

  const teamName =
    data?.teams.find((team) => team.teamId === data.myTeamId)?.teamName ?? null;

  return (
    <main className="min-h-full px-4 py-6 text-slate-100 sm:px-8">
      <div className="mx-auto max-w-6xl">
        <header className="mb-6 border-b border-slate-800 pb-5">
          <p className="font-mono text-[11px] tracking-[0.2em] text-[var(--accent)] uppercase">
            Monte Carlo
          </p>
          <h1 className="mt-1 text-4xl tracking-wide uppercase">
            Roster Construction
          </h1>
          <p className="mt-2 max-w-3xl text-sm text-slate-400">
            Drafts your league forward from a given slot, with every other seat
            driven by that manager&rsquo;s own tendencies, and scores the starting
            lineup each strategy ends up with.
          </p>
        </header>

        <section className="mb-6 flex flex-wrap items-end gap-4 rounded-lg border border-slate-800 bg-slate-900/40 p-4">
          <label className="text-sm">
            <span className="mb-1 block font-mono text-[10px] tracking-[0.12em] text-slate-500 uppercase">
              Draft slot
            </span>
            <select
              value={slot}
              onChange={(event) => setSlot(Number(event.target.value))}
              className="rounded-sm border border-slate-700 bg-slate-950 px-2 py-1.5 text-slate-100"
            >
              {Array.from({ length: data?.teamCount ?? 12 }, (_, i) => i + 1).map(
                (value) => (
                  <option key={value} value={value}>
                    {value}
                    {value === mySlot ? " (yours)" : ""}
                  </option>
                ),
              )}
            </select>
          </label>

          <label className="text-sm">
            <span className="mb-1 block font-mono text-[10px] tracking-[0.12em] text-slate-500 uppercase">
              Rounds
            </span>
            <select
              value={rounds}
              onChange={(event) => setRounds(Number(event.target.value))}
              className="rounded-sm border border-slate-700 bg-slate-950 px-2 py-1.5 text-slate-100"
            >
              {[6, 8, 10, 12, 14, 16].map((value) => (
                <option key={value} value={value}>
                  {value}
                </option>
              ))}
            </select>
          </label>

          <label className="text-sm">
            <span className="mb-1 block font-mono text-[10px] tracking-[0.12em] text-slate-500 uppercase">
              Sims per strategy
            </span>
            <select
              value={sims}
              onChange={(event) => setSims(Number(event.target.value))}
              className="rounded-sm border border-slate-700 bg-slate-950 px-2 py-1.5 text-slate-100"
            >
              {SIM_CHOICES.map((value) => (
                <option key={value} value={value}>
                  {value}
                </option>
              ))}
            </select>
          </label>

          <button
            type="button"
            onClick={() => void run()}
            disabled={loading}
            className="rounded-sm bg-[var(--accent)] px-4 py-2 text-sm font-semibold text-slate-950 disabled:opacity-50"
          >
            {loading ? "Simulating…" : "Run simulation"}
          </button>

          {data && !loading && (
            <p className="ml-auto font-mono text-[11px] text-slate-500">
              {data.simsPerStrategy} sims × {data.outcomes.length} strategies ·{" "}
              {data.opponentsModelled}/{data.teamCount} opponents modelled ·{" "}
              {data.poolSize} players · {data.elapsedMs}ms
            </p>
          )}
        </section>

        {error && (
          <p className="rounded-lg border border-rose-900 bg-rose-950/50 p-4 text-rose-200">
            {error}
          </p>
        )}

        {loading && !data && (
          <p className="rounded-lg border border-slate-800 bg-slate-900 p-4 text-slate-300">
            Running simulations…
          </p>
        )}

        {!data && !loading && !error && (
          <div className="rounded-lg border border-dashed border-slate-800 p-10 text-center">
            <p className="text-lg text-slate-300">
              Ready to draft {sims * 5} simulated drafts.
            </p>
            <p className="mx-auto mt-2 max-w-md text-sm text-slate-500">
              Five strategies from slot {slot}, {rounds} rounds each, against your
              league&rsquo;s real managers. Takes a couple of seconds.
            </p>
          </div>
        )}

        {data && (
          <>
            <section className="mb-6 rounded-lg border border-amber-900/50 bg-amber-950/20 p-4">
              <h2 className="font-mono text-[11px] tracking-[0.14em] text-amber-200 uppercase">
                How much to trust this
              </h2>
              <ul className="mt-2 space-y-1 text-xs text-amber-100/70">
                <li>
                  Opponents blend their own tendency with what the board actually
                  offers, at half weight. Profiles rest on at most ~32 observed
                  picks, so treat differences between strategies as directional,
                  not precise.
                </li>
                <li>
                  Only skill starters are scored (QB/RB/WR/TE/FLEX). Over{" "}
                  {data.rounds} rounds nobody drafts a defense or kicker, so
                  including those slots would dock every strategy identically.
                </li>
                <li>
                  Your picks from slot {data.mySlot}
                  {teamName ? ` (${teamName})` : ""}:{" "}
                  <span className="font-mono">
                    {data.myPickNumbers.join(", ")}
                  </span>
                </li>
                <li>
                  Every strategy faces the identical set of simulated opponent
                  behaviours, so the comparison is paired rather than two separate
                  lotteries.
                </li>
              </ul>
            </section>

            <PanelBoundary title="Strategy outcomes">
              <div className="space-y-4">
                {data.outcomes.map((outcome, index) => (
                  <StrategyOutcomeCard
                    key={outcome.strategyId}
                    outcome={outcome}
                    rank={index + 1}
                    min={min}
                    max={max}
                    bestMean={bestMean}
                  />
                ))}
              </div>
            </PanelBoundary>
          </>
        )}
      </div>
    </main>
  );
}
