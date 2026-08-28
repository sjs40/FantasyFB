"use client";

import { useMemo } from "react";
import type { DraftPick } from "@/lib/espn/draft";
import { assignRosterSlots } from "@/lib/draftSlots/assignRosterSlots";
import { classifyPickValue, type PickValueLabel } from "@/lib/draftSlots/reachValue";
import { findByeCollisions } from "@/lib/bye/detectByeCollision";
import { buildPlayerLinks } from "@/lib/relationships/playerLinks";
import { detectRunAlerts, detectTierDepletion } from "@/lib/suggestions/runAlerts";
import { scoreForNeed } from "@/lib/suggestions/needScore";
import type { TeamInfo } from "@/lib/espn/league";
import type { MergedPlayer, RosterSlotCounts } from "@/types/player";
import type { WatchlistEntry } from "@/lib/watchlist/storage";
import { MyRosterPanel } from "./MyRosterPanel";
import { RunAlerts } from "./RunAlerts";
import { ScarcityChart } from "./ScarcityChart";
import { RoundTargetOverlay } from "./RoundTargetOverlay";

const VALUE_STYLES: Record<PickValueLabel, string> = {
  steal: "text-emerald-400",
  value: "text-emerald-300",
  fair: "text-slate-400",
  reach: "text-rose-400",
};

export function DraftBoard({
  players,
  rosterSlots,
  livePicks,
  syncError,
  watchlistEntries,
  teams,
  myTeamId,
  draftSlot,
  manualDraftedIds,
  onMarkDrafted,
}: {
  players: MergedPlayer[];
  rosterSlots: RosterSlotCounts;
  livePicks: DraftPick[];
  syncError: string | null;
  watchlistEntries: WatchlistEntry[];
  teams: TeamInfo[];
  myTeamId: number;
  /** Real draft slot, or null while it is still unknown. */
  draftSlot: number | null;
  /** Owned by the page so every panel sees the same available pool. */
  manualDraftedIds: Set<number>;
  onMarkDrafted: (espnId: number) => void;
}) {
  const rosterAssignments = useMemo(
    () => assignRosterSlots(livePicks, players, myTeamId, rosterSlots),
    [livePicks, players, myTeamId, rosterSlots],
  );

  const doNotDraftIds = useMemo(
    () => new Set(watchlistEntries.filter((entry) => entry.flag === "do-not-draft").map((entry) => entry.espnId)),
    [watchlistEntries],
  );

  const draftedIds = useMemo(() => {
    const ids = new Set<number>(
      livePicks
        .filter((pick): pick is DraftPick & { playerId: number } => pick.playerId !== null)
        .map((pick) => pick.playerId),
    );
    for (const id of manualDraftedIds) ids.add(id);
    return ids;
  }, [livePicks, manualDraftedIds]);

  const availablePlayers = useMemo(
    () => players.filter((player) => !draftedIds.has(player.espnId) && !doNotDraftIds.has(player.espnId)),
    [players, draftedIds, doNotDraftIds],
  );

  const myRosterCounts = useMemo(() => {
    const counts: Record<string, number> = {};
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

  const suggestions = useMemo(
    () =>
      [...availablePlayers]
        .map((player) => ({
          player,
          score: scoreForNeed(player, myRosterCounts, rosterSlots),
        }))
        .sort((a, b) => b.score - a.score)
        .slice(0, 20),
    [availablePlayers, myRosterCounts, rosterSlots],
  );
  const linksByEspnId = useMemo(() => buildPlayerLinks(players), [players]);
  const currentOverallPick = livePicks.filter((pick) => pick.playerId !== null).length + 1;
  const myRosteredPlayers = useMemo(
    () => rosterAssignments.map((assignment) => assignment.player).filter((player): player is MergedPlayer => player !== null),
    [rosterAssignments],
  );

  const recentPicksByPosition = useMemo(() => {
    return [...livePicks]
      .filter((pick) => pick.playerId !== null)
      .sort((a, b) => a.overallPickNumber - b.overallPickNumber)
      .map((pick) => ({
        position: players.find((player) => player.espnId === pick.playerId)?.position ?? "UNKNOWN",
      }));
  }, [livePicks, players]);

  const remainingByPosition = useMemo(() => {
    const grouped: Record<string, { tier: number }[]> = {};
    for (const player of availablePlayers) {
      grouped[player.position] ??= [];
      grouped[player.position].push({ tier: player.tier });
    }
    return grouped;
  }, [availablePlayers]);

  const alerts = [
    ...detectRunAlerts(recentPicksByPosition),
    ...detectTierDepletion(remainingByPosition),
  ];

  return (
    <section className="space-y-5">
      {syncError && (
        <p className="rounded-lg border border-rose-900 bg-rose-950/50 p-3 text-sm text-rose-200">
          Live sync error ({syncError}) — use manual mark-as-drafted below.
        </p>
      )}

      <RunAlerts alerts={alerts} />

      {myTeamId > 0 && <MyRosterPanel assignments={rosterAssignments} />}

      <ScarcityChart remainingByPosition={remainingByPosition} />

      <RoundTargetOverlay
        players={availablePlayers}
        teamCount={teams.length || 12}
        draftSlot={draftSlot}
      />

      <div className="rounded-xl border border-slate-800 bg-slate-900/80 p-5">
        <h2 className="mb-1 text-lg font-semibold">Best available</h2>
        <p className="mb-4 text-sm text-slate-400">Need-adjusted projected value for your roster.</p>
        <ul className="divide-y divide-slate-800">
          {suggestions.map(({ player, score }) => {
            const valueLabel = classifyPickValue(player.espnRankPPR, currentOverallPick);
            const byeCollisions = findByeCollisions(player, myRosteredPlayers);
            const links = linksByEspnId.get(player.espnId);
            const linkNote = links?.handcuff != null
              ? `Handcuff: ${links.handcuff.fullName}`
              : links?.stackPartners.length
                ? `Stacks: ${links.stackPartners.map((partner) => partner.fullName).join(", ")}`
                : links?.stackQb != null
                  ? `Stacks with: ${links.stackQb.fullName}`
                  : null;

            return (
            <li key={player.espnId} className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm">
              <span>
                <span className="font-medium text-slate-100">{player.fullName}</span>
                <span className="ml-2 text-slate-400">{player.position} · Tier {player.tier}</span>
                {linkNote && <span className="mt-0.5 block text-xs text-slate-500">{linkNote}</span>}
              </span>
              <span className="flex items-center gap-3">
                <span className="font-mono text-cyan-300">{score.toFixed(1)}</span>
                <span className={`text-xs font-semibold uppercase ${VALUE_STYLES[valueLabel]}`}>{valueLabel}</span>
                {byeCollisions.length > 0 && (
                  <span className="text-xs text-amber-400">Bye wk {player.byeWeek} collides with {byeCollisions.map((candidate) => candidate.fullName).join(", ")}</span>
                )}
                <button
                  type="button"
                  onClick={() => onMarkDrafted(player.espnId)}
                  className="text-xs text-slate-400 underline decoration-slate-600 underline-offset-2 hover:text-slate-100"
                >
                  Mark drafted
                </button>
              </span>
            </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}
