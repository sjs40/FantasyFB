/**
 * Fits the ADP dispersion model used by src/lib/draft/survival.ts from this
 * league's own prior drafts.
 *
 * Run once, then paste the printed constants into survival.ts:
 *   npx tsx --env-file=.env.local scripts/calibrate-adp-sigma.ts
 *
 * Historical drafts do not change, so this is deliberately an offline step —
 * the draft board must not depend on these endpoints at request time.
 *
 * Note: reach is measured against ESPN's preseason PPR rank, not ADP. The
 * 2025 ADP field is corrupted (every player returns exactly 170.0).
 */
import { getAvailableHistory } from "../src/lib/espn/history";
import { getPreseasonRanks } from "../src/lib/espn/historicalRanks";

/**
 * Only ranks inside the draftable universe are fitted. Beyond the last pick
 * the sample is selection-biased: a player ranked 300 only appears if someone
 * reached for them, so the observed spread is an artefact of who got drafted
 * rather than of draft-day uncertainty.
 */
const MAX_FITTED_RANK = 192;

const BUCKETS = [
  { label: "  1-24", min: 1, max: 24 },
  { label: " 25-60", min: 25, max: 60 },
  { label: "61-120", min: 61, max: 120 },
  { label: "121-192", min: 121, max: MAX_FITTED_RANK },
];

async function main() {
  const leagueId = process.env.ESPN_LEAGUE_ID;
  const seasonId = Number(process.env.ESPN_SEASON_ID);
  if (!leagueId || !Number.isFinite(seasonId)) {
    console.error("Missing ESPN_LEAGUE_ID or ESPN_SEASON_ID — see .env.example.");
    process.exit(1);
  }

  const drafts = await getAvailableHistory(leagueId, [
    seasonId - 1,
    seasonId - 2,
    seasonId - 3,
  ]);
  if (drafts.length === 0) {
    console.error("No prior drafts found — keeping the existing constants.");
    process.exit(1);
  }

  const samples: Array<{ expected: number; actual: number }> = [];

  for (const draft of drafts) {
    const ranks = await getPreseasonRanks(leagueId, draft.seasonId, 600);
    let used = 0;

    for (const pick of draft.picks) {
      if (pick.autoDrafted) continue;
      const rank = ranks.get(pick.playerId);
      if (rank === undefined || rank > MAX_FITTED_RANK) continue;
      // No league-size scaling here: the Nth-best player goes around Nth
      // overall regardless of how many teams are in the league, so rank and
      // overall pick number are already on the same scale.
      samples.push({ expected: rank, actual: pick.overallPickNumber });
      used += 1;
    }
    console.log(
      `season ${draft.seasonId}: ${draft.teamCount} teams, ${draft.picks.length} picks, ${used} usable`,
    );
  }

  const points: Array<{ midpoint: number; sd: number }> = [];
  console.log("\nbucket    n   meanErr      sd   midRank");
  for (const bucket of BUCKETS) {
    const inBucket = samples.filter(
      (sample) => sample.expected >= bucket.min && sample.expected <= bucket.max,
    );
    if (inBucket.length < 5) {
      console.log(`${bucket.label}  ${inBucket.length} — too few to fit, skipped`);
      continue;
    }
    const errors = inBucket.map((sample) => sample.actual - sample.expected);
    const mean = errors.reduce((a, b) => a + b, 0) / errors.length;
    const variance =
      errors.reduce((a, b) => a + (b - mean) ** 2, 0) / errors.length;
    const sd = Math.sqrt(variance);
    const midpoint =
      inBucket.reduce((a, sample) => a + sample.expected, 0) / inBucket.length;
    points.push({ midpoint, sd });
    console.log(
      `${bucket.label}  ${String(inBucket.length).padStart(3)}  ${mean.toFixed(2).padStart(7)}  ${sd.toFixed(2).padStart(6)}  ${midpoint.toFixed(1).padStart(7)}`,
    );
  }

  if (points.length < 2) {
    console.error("\nNot enough buckets to fit a line — keeping existing constants.");
    process.exit(1);
  }

  // Least-squares fit of sd = intercept + slope * rank.
  const n = points.length;
  const sumX = points.reduce((a, p) => a + p.midpoint, 0);
  const sumY = points.reduce((a, p) => a + p.sd, 0);
  const sumXY = points.reduce((a, p) => a + p.midpoint * p.sd, 0);
  const sumXX = points.reduce((a, p) => a + p.midpoint ** 2, 0);
  const slope = (n * sumXY - sumX * sumY) / (n * sumXX - sumX * sumX);
  const intercept = (sumY - slope * sumX) / n;

  console.log(`\nsamples: ${samples.length} across ${drafts.length} drafts`);
  console.log("\nPaste into src/lib/draft/survival.ts:");
  console.log(`export const ADP_SIGMA_INTERCEPT = ${intercept.toFixed(2)};`);
  console.log(`export const ADP_SIGMA_SLOPE = ${slope.toFixed(3)};`);
}

void main();
