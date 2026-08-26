const ESPN_BASE =
  "https://lm-api-reads.fantasy.espn.com/apis/v3/games/ffl/seasons";

export interface EspnRequestOptions {
  view: string[];
  extraHeaders?: Record<string, string>;
}

export async function espnFetch(
  leagueId: string,
  seasonId: number,
  options: EspnRequestOptions,
): Promise<unknown> {
  const swid = process.env.ESPN_SWID;
  const s2 = process.env.ESPN_S2;

  if (!swid || !s2) {
    throw new Error("Missing ESPN_SWID or ESPN_S2 environment variables");
  }

  const params = new URLSearchParams();
  for (const view of options.view) {
    params.append("view", view);
  }

  const url = `${ESPN_BASE}/${seasonId}/segments/0/leagues/${leagueId}?${params.toString()}`;
  const response = await fetch(url, {
    headers: {
      Cookie: `SWID=${swid}; espn_s2=${s2}`,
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
