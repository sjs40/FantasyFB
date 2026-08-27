# FantasyFB

A draft-day dashboard for ESPN Fantasy Football leagues. It pulls your league's
real ESPN data (rankings, projections, roster settings, live draft picks) and
layers on tools ESPN doesn't give you: tiered rankings, a market-edge signal
against outside consensus rankings, need-aware suggestions, and a live
in-draft companion that tracks every team's picks as they happen.

It works with any *private* ESPN league — plug in your own league ID and ESPN
session cookies (see [Setup](#setup)) and it runs against your league, not a
hardcoded one.

## Features

### Pre-draft strategy board (`/`)

- **Tiered rankings** — players are grouped into tiers per position using
  gap-based clustering on projected points, so tier breaks reflect real drops
  in value rather than arbitrary rank cutoffs.
- **Market edge** — each player's ESPN rank is compared against free outside
  consensus rankings; a positive edge means ESPN ranks them lower than the
  market (potential value), negative means ESPN ranks them higher (reach
  risk) — useful if your league drafts off ESPN's own default rankings.
- **League-aware value (VORP)** — player value is computed relative to your
  league's actual roster slots and team count, not a generic default.
- **Cheat sheet / watchlist** — star players, flag "do not draft," and add
  free-text notes. Persisted in your browser (`localStorage`), scoped to your
  league ID so multiple leagues don't collide.
- **CSV export** — download your cheat sheet (rankings + your watchlist flags
  and notes) at any time.
- **Draft-slot scenario planner** — once you know your draft position, see
  which players are statistically likely to still be available at each of
  your upcoming picks, based on ADP.
- **Round-target overlay** — highlights realistic per-round targets based on
  your draft slot and remaining player value.
- **Scoring verification** — flags any way your league's scoring rules differ
  from standard PPR, so projections and tiers can be trusted.

### In-draft companion (`/draft`)

- **Turn-aware board** — the headline panel. Knows your draft slot (read from
  the league's own pick order), how many picks until your turn, and for every
  available player: their live value, the odds they survive to your next pick,
  and what passing on them costs.
- **Live availability-aware VORP** — replacement level is recomputed every pick
  from the players actually left and the starters the league still needs, so a
  position's value moves as the room drafts. Static VORP assumes every team
  still needs every starter, which stops being true ten picks in.
- **Cost of waiting** — per position, the best player available now against the
  expected best at your next turn, so "can I wait on TE?" has a number. The
  take-now / toss-up / safe-to-wait label sits on the player you would actually
  take at each position, since that is a decision about a position, not about
  every player on the board.
- **Live pick sync** — polls your league's live draft feed every few seconds;
  drafted players disappear from all "available" views automatically.
- **Manual override** — if live sync ever misbehaves mid-draft, you can mark
  players as drafted by hand without losing the rest of the tool.
- **Need-based suggestions & reach/value labels** — remaining players are
  scored against your current roster construction and league's starting
  lineup requirements, and each pick is labeled steal/value/fair/reach.
- **Positional run & tier-depletion alerts** — flags things like "4 of the
  last 6 picks were RBs" or "only 1 player left in this WR tier."
- **Bye-week collision warnings** — flags when a pick would stack byes with
  players already on your roster.
- **Opponent tracker & live team grades** — every team's picks so far, plus a
  running grade per team, to help read runs and predict what's coming next.
- **Scarcity chart** — visualizes remaining depth by position and tier.

### Opponent tendencies (`/opponents`)

Profiles every manager in your league from the league's *own* prior ESPN
drafts — position mix by round, when they first take each position, RB/WR
balance through round 6, and whether they reach relative to the rest of the
league.

Managers are matched across seasons by ESPN's owner GUID, the only identity
that survives team renames and league resizing. Autodrafted picks are excluded,
since those reflect ESPN's algorithm rather than the manager.

**Read the confidence labels.** Most leagues only expose two or three prior
drafts, which is at most ~32 observed picks per manager. Every rate is therefore
shrunk toward the league average in proportion to sample size, so a manager with
one draft deliberately looks close to average. Each card shows its sample size,
and managers with no history are labelled as using a league-average prior rather
than being passed off as real data.

Reach is measured against ESPN's **preseason PPR rank** rather than ADP, and is
reported relative to the league average — see [Data
caveats](#data-caveats).

### Offensive depth charts (`/depth`)

Every NFL team's offensive depth order (QB/RB/WR/TE), sourced from Sleeper's
free API. Receivers show their actual alignment — `LWR`, `RWR`, `SWR` — so you
can see who is in the slot rather than a flattened "WR2".

Each player is flagged relative to last season:

- **rookie** — first NFL season
- **new TEAM** — changed teams since last season, naming where they came from
- **no 2025 record** — a veteran with no roster record last year (practice
  squad, out of the league); labelled honestly rather than guessed at

Filter to just the players on your ESPN board, or to only rookies and new
arrivals. Players off your board are dimmed rather than hidden, so you can
still see who is ahead of a target on the chart.

**Year-over-year depth movement is deliberately not shown.** No free source
publishes historical depth charts — Sleeper exposes only a current snapshot and
ESPN's depth chart endpoints return empty — so "climbed" or "declined" could
only be inferred from production, which confuses a returning injured starter
with a genuine promotion.

### Roster-construction simulator (`/simulator`)

Monte Carlo over your actual league. It drafts forward from a chosen slot with
every other seat driven by that manager's tendency profile, then scores the
starting lineup each strategy ends up with. Five strategies are compared —
anchor RB, hero RB, WR-heavy, zero RB, and best-available as the control.

Per strategy it reports mean and median starting points, the 10th–90th
percentile range (a strategy's floor and ceiling, which the mean hides), the
odds of landing a top-5 QB or TE, position mix by round, and how often the
draft lands in each roster shape.

Design notes worth knowing:

- **Only skill starters are scored** (QB/RB/WR/TE/FLEX). Over a short horizon
  nobody drafts a defense or kicker, so including those slots would dock every
  strategy by the same constant.
- **Position caps scale with the horizon.** Inside ~12 rounds the cap is one QB
  and one TE, because a second is a wasted pick you never start. A fixed cap
  produced rosters with 1.8 tight ends that no human would draft.
- **Opponents blend tendency with the board at half weight.** Letting a
  32-pick profile drive alone manufactures managers who take a kicker in round
  two.
- **Every strategy faces identical seeded opponents**, so the comparison is
  paired rather than five separate lotteries.

Treat differences between strategies as directional. The opponent model
inherits the small-sample limits described above.

## Tech stack

Next.js (App Router) + TypeScript + Tailwind CSS, tested with Vitest. No
database — the ESPN API is called live from server-side route handlers, and
personal notes/watchlist/settings live in the browser's `localStorage`.

## Setup

### 1. Install dependencies

```bash
npm install
```

### 2. Get your ESPN league ID

Open your league on ESPN in a browser and copy the `leagueId` from the URL,
e.g. `https://fantasy.espn.com/football/league?leagueId=123456` → `123456`.

### 3. Get your ESPN session cookies

This app authenticates as you, using your browser's ESPN session cookies —
required for private leagues. With your league open in Chrome or Firefox and
logged in:

1. Open DevTools → **Application** tab (Chrome) or **Storage** tab (Firefox).
2. Under **Cookies**, select `https://fantasy.espn.com`.
3. Copy the values of the `SWID` and `espn_s2` cookies.

These cookies are tied to your ESPN login — treat them like a password and
never commit them or share them.

### 4. Configure environment variables

```bash
cp .env.example .env.local
```

Fill in `.env.local`:

```bash
ESPN_SWID={your-swid-here}       # include the curly braces, as ESPN sends them
ESPN_S2=your-espn-s2-cookie-value-here
ESPN_LEAGUE_ID=your-league-id-here
ESPN_SEASON_ID=2026
```

`.env.local` is gitignored and is never sent to the browser — the ESPN
cookies are only used server-side, inside this app's API route handlers.

### 5. (Optional) Verify ESPN auth works

```bash
npx tsx scripts/verify-espn-auth.ts
```

This hits your league's settings endpoint directly and prints the raw
response, which is the fastest way to confirm your cookies and league ID are
correct before loading the app.

### 6. Run the dev server

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) for the pre-draft board,
or [http://localhost:3000/draft](http://localhost:3000/draft) for the
in-draft companion.

## Scripts

| Command | Description |
| --- | --- |
| `npm run dev` | Start the dev server |
| `npm run build` | Production build |
| `npm start` | Run a production build |
| `npm run lint` | Lint the codebase |
| `npm test` | Run the test suite once |
| `npm run test:watch` | Run tests in watch mode |

## Notes on data sources

- **ESPN** — league settings, player pool/projections, and live draft picks,
  read via ESPN's (unofficial) Fantasy API using your session cookies.
- **Outside consensus** — free public consensus rankings, used only to
  compute the market-edge signal; if unavailable, the app still works with
  ESPN data alone.
- **League history** — prior seasons are read from ESPN's `leagueHistory`
  endpoint. Seasons before your league existed simply return 404 and are
  skipped.

## Data caveats

Things worth knowing before you trust a number, all found by checking ESPN's
responses rather than assuming:

- **Historical ADP can be corrupt.** In this league's 2025 season every player
  returns an `averageDraftPosition` of exactly `170.0`. Anything measured
  against past drafts therefore uses ESPN's preseason PPR rank, which has been
  sane in every season checked. Current-season ADP is fine and is what the live
  board uses.
- **Reach is only meaningful relative to your league.** By round 12 everyone is
  taking rank-250 players at pick 140, so raw "reach" makes an entire league look
  like reachers. It is measured only on picks inside the draftable range and
  centred on the league's own average.
- **Team defenses have negative player ids.** ESPN encodes them as e.g. `-16021`;
  filtering to positive ids silently drops every DST pick.
- **Autodrafted picks omit the manager id** entirely and have to be attributed
  by team before they can be excluded.
- **Current-season ADP is only real for the top ~165 players.** ESPN packs
  every player it considers undrafted into a synthetic band just below a fixed
  ceiling — in the 2026 pool, 337 of the top 500 sat inside ADP 165–171,
  decrementing by hundredths. Those values are detected and discarded
  (`src/lib/espn/adp.ts`) so they fall back to ESPN rank, which still separates
  players. Without this, hundreds of players collapse onto one indistinguishable
  draft position and every survival estimate for them is the same number.
- **ESPN's rank is sparse, not dense.** The top 500 players by rank include
  ranks up to ~1293, so a rank is not a position in your board.
- **Survival odds are calibrated, not universal.** The ADP dispersion model is
  fitted from your league's own past drafts by
  `scripts/calibrate-adp-sigma.ts`. Re-run it if you want to refit, then paste
  the printed constants into `src/lib/draft/survival.ts`. It is deliberately an
  offline step so draft night never depends on a call to historical endpoints.

## Privacy

- `.env.local` (your real cookies/league ID) is gitignored and must never be
  committed.
- ESPN credentials are only read server-side (`process.env`) inside API route
  handlers — they are never exposed to client-side code or bundled into the
  browser build.
- The browser only ever talks to this app's own `/api/*` routes, never
  directly to ESPN.
