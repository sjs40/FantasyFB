const SLEEPER_PLAYERS_URL = "https://api.sleeper.app/v1/players/nfl";

/**
 * Sleeper's player file is multi-megabyte and changes at most daily, so it is
 * held in module memory rather than refetched per request. Sleeper explicitly
 * asks callers not to poll this endpoint.
 */
const CACHE_TTL_MS = 6 * 60 * 60 * 1000;

export interface SleeperPlayer {
  playerId: string;
  fullName: string;
  position: string;
  team: string | null;
  /** Rank within `depthChartPosition`, 1-based. Null when Sleeper has none. */
  depthChartOrder: number | null;
  /** Finer-grained than position: QB, RB, LWR, RWR, SWR, TE. */
  depthChartPosition: string | null;
  yearsExp: number | null;
  status: string | null;
  injuryStatus: string | null;
  espnId: number | null;
  active: boolean;
}

interface RawSleeperPlayer {
  player_id?: string;
  full_name?: string;
  first_name?: string;
  last_name?: string;
  position?: string;
  team?: string | null;
  depth_chart_order?: number | null;
  depth_chart_position?: string | null;
  years_exp?: number | null;
  status?: string | null;
  injury_status?: string | null;
  espn_id?: number | string | null;
  active?: boolean;
}

let cache: { at: number; players: SleeperPlayer[] } | null = null;

export function parseSleeperPlayers(raw: unknown): SleeperPlayer[] {
  if (!raw || typeof raw !== "object") return [];

  const players: SleeperPlayer[] = [];
  for (const value of Object.values(raw as Record<string, RawSleeperPlayer>)) {
    if (!value || typeof value !== "object") continue;
    const playerId = value.player_id;
    const position = value.position;
    if (!playerId || !position) continue;

    const fullName =
      value.full_name ||
      `${value.first_name ?? ""} ${value.last_name ?? ""}`.trim();
    if (!fullName) continue;

    const espnIdRaw = value.espn_id;
    const espnId =
      typeof espnIdRaw === "number"
        ? espnIdRaw
        : typeof espnIdRaw === "string" && espnIdRaw.trim() !== ""
          ? Number(espnIdRaw)
          : null;

    players.push({
      playerId,
      fullName,
      position,
      team: value.team ?? null,
      depthChartOrder: value.depth_chart_order ?? null,
      depthChartPosition: value.depth_chart_position ?? null,
      yearsExp: value.years_exp ?? null,
      status: value.status ?? null,
      injuryStatus: value.injury_status ?? null,
      espnId: espnId !== null && Number.isFinite(espnId) ? espnId : null,
      active: value.active === true,
    });
  }
  return players;
}

export async function getSleeperPlayers(): Promise<SleeperPlayer[]> {
  if (cache && Date.now() - cache.at < CACHE_TTL_MS) return cache.players;

  const response = await fetch(SLEEPER_PLAYERS_URL, { cache: "no-store" });
  if (!response.ok) {
    throw new Error(`Sleeper player request failed: ${response.status}`);
  }

  const players = parseSleeperPlayers(await response.json());
  cache = { at: Date.now(), players };
  return players;
}

/** Test seam — lets a suite drop a warm cache without a network call. */
export function __setSleeperCache(players: SleeperPlayer[] | null): void {
  cache = players === null ? null : { at: Date.now(), players };
}
