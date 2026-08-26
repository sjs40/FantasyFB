const SUFFIXES = /\s+(jr\.?|sr\.?|ii|iii|iv|v)$/i;
const PUNCTUATION = /[.'’]/g;

const PRO_TEAM_CITY: Record<string, string> = {
  ARI: "arizona",
  ATL: "atlanta",
  BAL: "baltimore",
  BUF: "buffalo",
  CAR: "carolina",
  CHI: "chicago",
  CIN: "cincinnati",
  CLE: "cleveland",
  DAL: "dallas",
  DEN: "denver",
  DET: "detroit",
  GB: "green bay",
  HOU: "houston",
  IND: "indianapolis",
  JAX: "jacksonville",
  KC: "kansas city",
  LAC: "los angeles",
  LAR: "los angeles",
  LV: "las vegas",
  MIA: "miami",
  MIN: "minnesota",
  NE: "new england",
  NO: "new orleans",
  NYG: "new york",
  NYJ: "new york",
  PHI: "philadelphia",
  PIT: "pittsburgh",
  SEA: "seattle",
  SF: "san francisco",
  TB: "tampa bay",
  TEN: "tennessee",
  WSH: "washington",
};

export function normalizePlayerKey(
  fullName: string,
  position: string,
  proTeam: string,
): string {
  const normalizedPosition = position.toLowerCase();

  if (normalizedPosition === "dst" || normalizedPosition === "d/st") {
    const city = PRO_TEAM_CITY[proTeam.toUpperCase()];
    return `${city ?? fullName.toLowerCase()}|dst`;
  }

  const normalizedName = fullName
    .toLowerCase()
    .replace(PUNCTUATION, "")
    .trim()
    .replace(SUFFIXES, "")
    .trim();

  return `${normalizedName}|${normalizedPosition}`;
}
