import type { MergedPlayer } from "@/types/player";
import type { WatchlistEntry } from "@/lib/watchlist/storage";

function csvCell(value: string | number): string {
  return `"${String(value).replace(/"/g, '""')}"`;
}

export function playersToCsv(
  players: MergedPlayer[],
  watchlistEntries: WatchlistEntry[],
): string {
  const entryByEspnId = new Map(watchlistEntries.map((entry) => [entry.espnId, entry]));
  const header = [
    "Tier", "Rank", "Player", "Pos", "Team", "Consensus", "Edge", "VORP",
    "Proj Pts", "ADP", "Bye", "Flag", "Note",
  ];

  const rows = [...players]
    .sort((a, b) => a.espnRankPPR - b.espnRankPPR)
    .map((player) => {
      const entry = entryByEspnId.get(player.espnId);
      return [
        player.tier,
        player.espnRankPPR,
        player.fullName,
        player.position,
        player.proTeam,
        player.consensusRank ?? "",
        player.edge ?? "",
        player.vorp.toFixed(1),
        player.projectedPoints.toFixed(1),
        player.espnAdp ?? "",
        player.byeWeek ?? "",
        entry?.flag ?? "",
        entry?.note ?? "",
      ].map(csvCell).join(",");
    });

  return [header.join(","), ...rows].join("\n");
}

export function downloadCsv(filename: string, csv: string): void {
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
