"use client";

import type { MergedPlayer } from "@/types/player";
import type { PlayerLinks } from "@/lib/relationships/playerLinks";

export type SortKey = "tier" | "player" | "rank" | "consensus" | "edge" | "vorp" | "points";
export interface SortState {
  key: SortKey;
  direction: "asc" | "desc";
}

function SortableHeader({
  sortKey,
  label,
  align = "left",
  sortState,
  onSortChange,
}: {
  sortKey: SortKey;
  label: string;
  align?: "left" | "right";
  sortState: SortState;
  onSortChange: (key: SortKey) => void;
}) {
  const isActive = sortState.key === sortKey;
  return (
    <th className={`p-3 ${align === "right" ? "text-right" : ""}`}>
      <button
        type="button"
        onClick={() => onSortChange(sortKey)}
        className="cursor-pointer select-none hover:text-white"
      >
        {label}{isActive ? (sortState.direction === "asc" ? " ▲" : " ▼") : ""}
      </button>
    </th>
  );
}

export function PlayerTable({
  players,
  starredIds,
  onToggleStar,
  doNotDraftIds,
  onToggleDoNotDraft,
  linksByEspnId,
  sortState,
  onSortChange,
}: {
  players: MergedPlayer[];
  starredIds: Set<number>;
  onToggleStar: (espnId: number) => void;
  doNotDraftIds: Set<number>;
  onToggleDoNotDraft: (espnId: number) => void;
  linksByEspnId?: Map<number, PlayerLinks>;
  sortState: SortState;
  onSortChange: (key: SortKey) => void;
}) {
  return (
    <div className="overflow-x-auto rounded-xl border border-slate-800">
      <table className="w-full min-w-[800px] text-left text-sm">
        <thead className="bg-slate-900 text-xs uppercase tracking-wider text-slate-400">
          <tr>
            <th className="w-12 p-3"><span className="sr-only">Watchlist</span></th>
            <th className="w-12 p-3"><span className="sr-only">Do not draft</span></th>
            <SortableHeader sortKey="tier" label="Tier" sortState={sortState} onSortChange={onSortChange} />
            <SortableHeader sortKey="player" label="Player" sortState={sortState} onSortChange={onSortChange} />
            <th className="p-3">Pos</th>
            <th className="p-3">Team</th>
            <SortableHeader sortKey="rank" label="ESPN" align="right" sortState={sortState} onSortChange={onSortChange} />
            <th className="p-3 text-right">ADP</th>
            <th className="p-3 text-right">Bye</th>
            <SortableHeader sortKey="consensus" label="Consensus" align="right" sortState={sortState} onSortChange={onSortChange} />
            <SortableHeader sortKey="edge" label="Edge" align="right" sortState={sortState} onSortChange={onSortChange} />
            <SortableHeader sortKey="vorp" label="VORP" align="right" sortState={sortState} onSortChange={onSortChange} />
            <SortableHeader sortKey="points" label="Proj. Pts" align="right" sortState={sortState} onSortChange={onSortChange} />
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-800">
          {players.map((player) => {
            const isStarred = starredIds.has(player.espnId);
            const isDoNotDraft = doNotDraftIds.has(player.espnId);
            const links = linksByEspnId?.get(player.espnId);
            const linkNote = links?.handcuff != null
              ? `Handcuff: ${links.handcuff.fullName}`
              : links?.stackPartners.length
                ? `Stacks: ${links.stackPartners.map((partner) => partner.fullName).join(", ")}`
                : links?.stackQb != null
                  ? `Stacks with: ${links.stackQb.fullName}`
                  : null;

            return (
              <tr
                key={player.espnId}
                className={
                  isStarred
                    ? "bg-amber-400/10 transition-colors hover:bg-amber-400/15"
                    : "transition-colors hover:bg-slate-900/70"
                }
              >
                <td className="p-3">
                  <button
                    type="button"
                    aria-label={`${isStarred ? "Remove" : "Add"} ${player.fullName} ${isStarred ? "from" : "to"} watchlist`}
                    aria-pressed={isStarred}
                    onClick={() => onToggleStar(player.espnId)}
                    className={
                      isStarred
                        ? "text-lg leading-none text-amber-300"
                        : "text-lg leading-none text-slate-600 hover:text-amber-300"
                    }
                  >
                    {isStarred ? "★" : "☆"}
                  </button>
                </td>
                <td className="p-3">
                  <button
                    type="button"
                    aria-label={`${isDoNotDraft ? "Remove" : "Add"} ${player.fullName} ${isDoNotDraft ? "from" : "to"} do-not-draft`}
                    aria-pressed={isDoNotDraft}
                    onClick={() => onToggleDoNotDraft(player.espnId)}
                    className={
                      isDoNotDraft
                        ? "text-lg leading-none text-rose-400"
                        : "text-lg leading-none text-slate-600 hover:text-rose-400"
                    }
                  >
                    ⚑
                  </button>
                </td>
                <td className="p-3 font-medium text-cyan-300">{player.tier}</td>
                <td className="group relative p-3 font-medium text-slate-100">
                  <span tabIndex={0} className="outline-none">{player.fullName}</span>
                  {linkNote && <span className="mt-0.5 block text-xs font-normal text-slate-500">{linkNote}</span>}
                  {player.seasonOutlook && (
                    <div className="pointer-events-none absolute top-full left-0 z-20 mt-1 w-80 rounded-lg border border-slate-700 bg-slate-950 p-3 text-xs font-normal leading-relaxed text-slate-300 opacity-0 shadow-xl transition-opacity group-hover:opacity-100 group-focus-within:opacity-100">
                      {player.seasonOutlook}
                    </div>
                  )}
                </td>
                <td className="p-3 text-slate-300">{player.position}</td>
                <td className="p-3 text-slate-400">{player.proTeam}</td>
                <td className="p-3 text-right text-slate-300">{player.espnRankPPR}</td>
                <td className="p-3 text-right text-slate-300">{player.espnAdp?.toFixed(1) ?? "—"}</td>
                <td className="p-3 text-right text-slate-300">{player.byeWeek ?? "—"}</td>
                <td className="p-3 text-right text-slate-300">
                  {player.consensusRank ?? "—"}
                </td>
                <td
                  className={
                    player.edge != null && player.edge > 10
                      ? "p-3 text-right font-semibold text-emerald-400"
                      : player.edge != null && player.edge < -10
                        ? "p-3 text-right font-semibold text-rose-400"
                        : "p-3 text-right text-slate-300"
                  }
                >
                  {player.edge != null && player.edge > 0 ? "+" : ""}
                  {player.edge ?? "—"}
                </td>
                <td className={player.vorp > 0 ? "p-3 text-right font-semibold text-emerald-400" : "p-3 text-right text-slate-300"}>
                  {player.vorp > 0 ? "+" : ""}{player.vorp.toFixed(1)}
                </td>
                <td className="p-3 text-right tabular-nums text-slate-300">
                  {player.projectedPoints.toFixed(1)}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
