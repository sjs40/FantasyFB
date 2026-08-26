"use client";

import type { MergedPlayer } from "@/types/player";

export function PlayerTable({ players }: { players: MergedPlayer[] }) {
  return (
    <div className="overflow-x-auto rounded-xl border border-slate-800">
      <table className="w-full min-w-[760px] text-left text-sm">
        <thead className="bg-slate-900 text-xs uppercase tracking-wider text-slate-400">
          <tr>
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
          {players.map((player) => (
            <tr key={player.espnId} className="transition-colors hover:bg-slate-900/70">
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
          ))}
        </tbody>
      </table>
    </div>
  );
}
