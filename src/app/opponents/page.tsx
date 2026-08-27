"use client";

import { useEffect, useMemo, useState } from "react";
import { ManagerProfileCard } from "@/components/ManagerProfileCard";
import { PanelBoundary } from "@/components/PanelBoundary";
import type { ManagerProfile } from "@/lib/history/managerProfile";
import type { TeamInfo } from "@/lib/espn/league";
import type { Position } from "@/types/player";

const LEGEND: Array<[Position, string]> = [
  ["QB", "#fb7185"],
  ["RB", "#34d399"],
  ["WR", "#38bdf8"],
  ["TE", "#fbbf24"],
  ["DST", "#a78bfa"],
  ["K", "#64748b"],
];

interface DraftSummary {
  seasonId: number;
  teamCount: number;
  totalPicks: number;
  autoDrafted: number;
}

interface HistoryResponse {
  profiles: ManagerProfile[];
  seasons: number[];
  draftsAnalyzed: DraftSummary[];
  teams: TeamInfo[];
  pickOrder: number[];
  error?: string;
}

export default function OpponentsPage() {
  const [data, setData] = useState<HistoryResponse | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;

    async function load() {
      try {
        const response = await fetch("/api/history");
        const payload = (await response.json()) as HistoryResponse;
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

  const teamNameById = useMemo(
    () => new Map((data?.teams ?? []).map((team) => [team.teamId, team.teamName])),
    [data],
  );

  const slotByTeamId = useMemo(
    () => new Map((data?.pickOrder ?? []).map((teamId, index) => [teamId, index + 1])),
    [data],
  );

  // Read the room in draft order — that is the order they will pick in.
  const ordered = useMemo(() => {
    if (!data) return [];
    return [...data.profiles].sort((a, b) => {
      const slotA = slotByTeamId.get(a.currentTeamId ?? -1) ?? 99;
      const slotB = slotByTeamId.get(b.currentTeamId ?? -1) ?? 99;
      return slotA - slotB;
    });
  }, [data, slotByTeamId]);

  return (
    <main className="min-h-full px-4 py-6 text-slate-100 sm:px-8">
      <div className="mx-auto max-w-7xl">
        <header className="mb-6 border-b border-slate-800 pb-5">
          <p className="font-mono text-[11px] tracking-[0.2em] text-[var(--accent)] uppercase">
            League history
          </p>
          <h1 className="mt-1 text-4xl tracking-wide uppercase">Opponent Tendencies</h1>
          <p className="mt-2 max-w-3xl text-sm text-slate-400">
            How each manager has actually drafted in this league, in draft order.
          </p>
        </header>

        {error && (
          <p className="rounded-lg border border-rose-900 bg-rose-950/50 p-4 text-rose-200">
            {error}
          </p>
        )}

        {!data && !error && (
          <p className="rounded-lg border border-slate-800 bg-slate-900 p-4 text-slate-300">
            Loading league history…
          </p>
        )}

        {data && (
          <>
            {/* Stated up front, not buried: these samples are small. */}
            <section className="mb-6 rounded-lg border border-amber-900/50 bg-amber-950/20 p-4">
              <h2 className="font-mono text-[11px] tracking-[0.14em] text-amber-200 uppercase">
                How much to trust this
              </h2>
              <ul className="mt-2 space-y-1 text-xs text-amber-100/70">
                <li>
                  Built from{" "}
                  {data.draftsAnalyzed.length === 0
                    ? "no prior drafts"
                    : data.draftsAnalyzed
                        .map(
                          (draft) =>
                            `${draft.seasonId} (${draft.teamCount} teams, ${draft.totalPicks} picks, ${draft.autoDrafted} autodrafted and excluded)`,
                        )
                        .join(" and ")}
                  . That is at most ~32 observed picks per manager.
                </li>
                <li>
                  Every rate is shrunk toward the league average in proportion to
                  sample size, so a manager with one draft looks close to average
                  by design. Differences shown are the ones that survived that.
                </li>
                <li>
                  Reach is measured against ESPN&rsquo;s preseason rank, not ADP
                  &mdash; the 2025 ADP field is corrupted league-wide &mdash; and is
                  reported relative to this league&rsquo;s own average.
                </li>
                <li>League size changed across these seasons (8 &rarr; 11 &rarr; 12).</li>
              </ul>
            </section>

            <div className="mb-4 flex flex-wrap items-center gap-3">
              <span className="font-mono text-[10px] tracking-[0.14em] text-slate-500 uppercase">
                Positions
              </span>
              {LEGEND.map(([position, color]) => (
                <span key={position} className="flex items-center gap-1.5">
                  <span
                    className="inline-block h-2 w-2 rounded-sm"
                    style={{ backgroundColor: color }}
                  />
                  <span className="font-mono text-[11px] text-slate-400">{position}</span>
                </span>
              ))}
            </div>

            <PanelBoundary title="Opponent profiles">
              <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
                {ordered.map((profile) => (
                  <ManagerProfileCard
                    key={profile.memberId}
                    profile={profile}
                    teamName={teamNameById.get(profile.currentTeamId ?? -1) ?? null}
                    draftSlot={slotByTeamId.get(profile.currentTeamId ?? -1) ?? null}
                  />
                ))}
              </div>
            </PanelBoundary>

            {ordered.length === 0 && (
              <p className="rounded-lg border border-slate-800 bg-slate-900 p-4 text-slate-300">
                No prior drafts found for this league, so there are no tendencies to
                profile yet.
              </p>
            )}
          </>
        )}
      </div>
    </main>
  );
}
