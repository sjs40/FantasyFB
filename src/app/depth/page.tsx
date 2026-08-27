"use client";

import { useEffect, useMemo, useState } from "react";
import { PanelBoundary } from "@/components/PanelBoundary";
import { TeamDepthCard } from "@/components/TeamDepthCard";
import type { TeamDepthChart } from "@/lib/depth/buildDepthCharts";

interface DepthResponse {
  charts: TeamDepthChart[];
  teamCount: number;
  boardSize: number;
  previousSeason: number;
  previousSeasonKnown: number;
  error?: string;
}

export default function DepthPage() {
  const [data, setData] = useState<DepthResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [onlyOnBoard, setOnlyOnBoard] = useState(true);
  const [onlyNew, setOnlyNew] = useState(false);

  useEffect(() => {
    let cancelled = false;

    async function load() {
      try {
        const response = await fetch("/api/depth");
        const payload = (await response.json()) as DepthResponse;
        if (!response.ok || payload.error) {
          throw new Error(payload.error ?? `Request failed (${response.status})`);
        }
        if (!cancelled) setData(payload);
      } catch (loadError) {
        if (!cancelled) setError(String(loadError));
      }
    }

    void load();
    return () => {
      cancelled = true;
    };
  }, []);

  const charts = useMemo(() => {
    if (!data) return [];
    const needle = query.trim().toUpperCase();

    return data.charts
      .filter((chart) => needle === "" || chart.team.includes(needle))
      .map((chart) =>
        onlyNew
          ? {
              ...chart,
              positions: chart.positions.map((group) => ({
                ...group,
                players: group.players.filter(
                  (player) =>
                    player.newness === "rookie" || player.newness === "new-to-team",
                ),
              })),
            }
          : chart,
      );
  }, [data, query, onlyNew]);

  return (
    <main className="min-h-full px-4 py-6 text-slate-100 sm:px-8">
      <div className="mx-auto max-w-7xl">
        <header className="mb-6 border-b border-slate-800 pb-5">
          <p className="font-mono text-[11px] tracking-[0.2em] text-[var(--accent)] uppercase">
            NFL offense
          </p>
          <h1 className="mt-1 text-4xl tracking-wide uppercase">Depth Charts</h1>
          <p className="mt-2 max-w-3xl text-sm text-slate-400">
            Every team&rsquo;s offensive depth order, with rookies and players who
            changed teams since last season flagged.
          </p>
        </header>

        <section className="mb-6 flex flex-wrap items-center gap-4 rounded-lg border border-slate-800 bg-slate-900/40 p-4">
          <label className="text-sm">
            <span className="mr-2 font-mono text-[10px] tracking-[0.12em] text-slate-500 uppercase">
              Team
            </span>
            <input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="e.g. KC"
              className="w-28 rounded-sm border border-slate-700 bg-slate-950 px-2 py-1.5 text-slate-100 placeholder:text-slate-600"
            />
          </label>

          <label className="flex cursor-pointer items-center gap-2 text-sm text-slate-300">
            <input
              type="checkbox"
              checked={onlyOnBoard}
              onChange={(event) => setOnlyOnBoard(event.target.checked)}
              className="accent-[var(--accent)]"
            />
            Only players on my board
          </label>

          <label className="flex cursor-pointer items-center gap-2 text-sm text-slate-300">
            <input
              type="checkbox"
              checked={onlyNew}
              onChange={(event) => setOnlyNew(event.target.checked)}
              className="accent-[var(--accent)]"
            />
            Only rookies &amp; new arrivals
          </label>

          {data && (
            <p className="ml-auto font-mono text-[11px] text-slate-500">
              {data.teamCount} teams · {data.boardSize} board players ·{" "}
              {data.previousSeasonKnown} {data.previousSeason} rosters known
            </p>
          )}
        </section>

        {error && (
          <p className="rounded-lg border border-rose-900 bg-rose-950/50 p-4 text-rose-200">
            {error}
          </p>
        )}

        {!data && !error && (
          <p className="rounded-lg border border-slate-800 bg-slate-900 p-4 text-slate-300">
            Loading depth charts…
          </p>
        )}

        {data && (
          <>
            <section className="mb-6 rounded-lg border border-slate-800 bg-slate-900/30 p-4">
              <div className="flex flex-wrap gap-x-6 gap-y-2 text-xs text-slate-400">
                <span>
                  <span className="mr-1.5 rounded-sm bg-fuchsia-400/15 px-1.5 py-0.5 font-mono text-[9px] text-fuchsia-300 uppercase ring-1 ring-fuchsia-400/30">
                    rookie
                  </span>
                  first NFL season
                </span>
                <span>
                  <span className="mr-1.5 rounded-sm bg-[var(--accent)]/15 px-1.5 py-0.5 font-mono text-[9px] text-[var(--accent)] uppercase ring-1 ring-[var(--accent)]/30">
                    new DEN
                  </span>
                  changed teams since {data.previousSeason}
                </span>
                <span className="font-mono text-[11px] text-slate-500">
                  LWR / RWR / SWR = left, right, slot receiver
                </span>
                <span className="font-mono text-[11px] text-slate-500">
                  proj = 2026 projected points · dimmed = not on your board
                </span>
              </div>
              <p className="mt-2 border-t border-slate-800 pt-2 text-[11px] text-slate-500">
                Depth order comes from Sleeper and reflects listed position, not
                snap share — a listed WR3 in a heavy three-receiver offense can
                out-target a WR2 elsewhere. Year-over-year movement is
                deliberately not shown: no free source publishes historical depth
                charts, so it could only be guessed at from production.
              </p>
            </section>

            <PanelBoundary title="Depth charts">
              <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
                {charts.map((chart) => (
                  <TeamDepthCard
                    key={chart.team}
                    chart={chart}
                    onlyOnBoard={onlyOnBoard}
                  />
                ))}
              </div>
            </PanelBoundary>

            {charts.length === 0 && (
              <p className="rounded-lg border border-slate-800 bg-slate-900 p-4 text-slate-300">
                No teams match that filter.
              </p>
            )}
          </>
        )}
      </div>
    </main>
  );
}
