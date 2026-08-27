export const ESPN_ROOT = "https://lm-api-reads.fantasy.espn.com/apis/v3/games/ffl";
const ESPN_BASE = `${ESPN_ROOT}/seasons`;

export interface EspnRequestOptions {
  view: string[];
  extraHeaders?: Record<string, string>;
}

function cookieHeader(): string {
  const swid = process.env.ESPN_SWID;
  const s2 = process.env.ESPN_S2;

  if (!swid || !s2) {
    throw new Error("Missing ESPN_SWID or ESPN_S2 environment variables");
  }
  return `SWID=${swid}; espn_s2=${s2}`;
}

export async function espnFetch(
  leagueId: string,
  seasonId: number,
  options: EspnRequestOptions,
): Promise<unknown> {
  const params = new URLSearchParams();
  for (const view of options.view) {
    params.append("view", view);
  }

  const url = `${ESPN_BASE}/${seasonId}/segments/0/leagues/${leagueId}?${params.toString()}`;
  const response = await fetch(url, {
    headers: {
      Cookie: cookieHeader(),
      ...options.extraHeaders,
    },
    cache: "no-store",
  });

  if (!response.ok) {
    throw new Error(
      `ESPN API request failed: ${response.status} ${response.statusText}`,
    );
  }

  return response.json();
}

/**
 * Fetches an arbitrary authenticated ESPN URL, returning null rather than
 * throwing when the resource is absent.
 *
 * Historical seasons legitimately 404 — a league that has existed for two
 * years has no 2023 endpoint — so a missing season is an expected outcome,
 * not an error.
 */
export async function espnFetchOptional(
  url: string,
  extraHeaders?: Record<string, string>,
): Promise<unknown | null> {
  const response = await fetch(url, {
    headers: { Cookie: cookieHeader(), ...extraHeaders },
    cache: "no-store",
  });

  if (!response.ok) return null;
  return response.json();
}
