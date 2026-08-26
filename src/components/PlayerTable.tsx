"use client";

import type { MergedPlayer } from "@/types/player";

export function PlayerTable({
  players,
  starredIds,
  onToggleStar,
}: {
  players: MergedPlayer[];
  starredIds: Set<number>;
  onToggleStar: (espnId: number) => void;
}) {
  return (
    <div className="overflow-x-auto rounded-xl border border-slate-800">
      <table className="w-full min-w-[800px] text-left text-sm">
        <thead className="bg-slate-900 text-xs uppercase tracking-wider text-slate-400">
          <tr>
            <th className="w-12 p-3"><span className="sr-only">Watchlist</span></th>
            <th className="p-3">Tier</th>
            <th className="p-3">Player</th>
            <th className="p-3">Pos</th>
            <th className="p-3">Team</th>
            <th className="p-3 text-right">ESPN</th>
            <th className="p-3 text-right">Consensus</th>
            <th className="p-3 text-right">Edge</th>
            <th className="p-3 text-right">Proj. Pts</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-800">
          {players.map((player) => {
            const isStarred = starredIds.has(player.espnId);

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
                <td className="p-3 font-medium text-cyan-300">{player.tier}</td>
                <td className="p-3 font-medium text-slate-100">{player.fullName}</td>
                <td className="p-3 text-slate-300">{player.position}</td>
                <td className="p-3 text-slate-400">{player.proTeam}</td>
                <td className="p-3 text-right text-slate-300">{player.espnRankPPR}</td>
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
