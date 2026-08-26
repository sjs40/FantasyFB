export type WatchlistFlag = "star" | "do-not-draft";

export interface WatchlistEntry {
  espnId: number;
  flag: WatchlistFlag;
  note: string;
}

function storageKey(leagueId: string): string {
  return `fantasyfb:watchlist:${leagueId}`;
}

export function getWatchlist(leagueId: string): WatchlistEntry[] {
  if (typeof window === "undefined") return [];

  const raw = window.localStorage.getItem(storageKey(leagueId));
  if (!raw) return [];

  try {
    const parsed = JSON.parse(raw) as unknown;
    return Array.isArray(parsed) ? (parsed as WatchlistEntry[]) : [];
  } catch {
    return [];
  }
}

export function setWatchlistEntry(
  leagueId: string,
  entry: WatchlistEntry,
): void {
  if (typeof window === "undefined") return;

  const current = getWatchlist(leagueId).filter(
    (existing) => existing.espnId !== entry.espnId,
  );
  current.push(entry);
  window.localStorage.setItem(storageKey(leagueId), JSON.stringify(current));
}

export function removeWatchlistEntry(leagueId: string, espnId: number): void {
  if (typeof window === "undefined") return;

  const current = getWatchlist(leagueId).filter(
    (entry) => entry.espnId !== espnId,
  );
  window.localStorage.setItem(storageKey(leagueId), JSON.stringify(current));
}
