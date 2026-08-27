import dotenv from "dotenv";
import { espnFetch } from "../src/lib/espn/client";

dotenv.config({ path: ".env.local" });

async function main() {
  const leagueId = process.env.ESPN_LEAGUE_ID;
  const seasonId = Number(process.env.ESPN_SEASON_ID);

  if (!leagueId || !Number.isFinite(seasonId)) {
    console.error(
      "Missing ESPN_LEAGUE_ID or ESPN_SEASON_ID in .env.local — copy .env.example and fill in your league's values.",
    );
    process.exit(1);
  }

  try {
    const data = await espnFetch(leagueId, seasonId, { view: ["mSettings"] });
    console.log("SUCCESS — league settings response:");
    console.log(JSON.stringify(data, null, 2));
  } catch (err) {
    console.error("FAILED:", err);
    console.error(
      "If this is a 401/404, try replacing ESPN_BASE host in client.ts " +
        "with https://lm-api-reads.fantasy.espn.com/apis/v3/games/ffl/seasons " +
        "(ESPN has migrated some read traffic to this host).",
    );
    process.exit(1);
  }
}

void main();
