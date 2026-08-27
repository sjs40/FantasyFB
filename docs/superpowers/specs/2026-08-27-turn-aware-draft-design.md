# Turn-Aware Draft Intelligence — Design

**Date:** 2026-08-27
**Status:** Approved
**Deadline:** League draft begins 2026-08-28T01:00:00Z (9:00 PM ET, 2026-08-27)

## Goal

Add three capabilities to the existing ESPN draft companion:

1. **Turn-aware recommendations** — score each available player by live VORP,
   probability they survive to the user's next pick, roster need, tier cliff,
   and positional scarcity.
2. **Live availability-aware VORP** — recompute replacement level from the
   remaining board each pick, and surface "take now / safe to wait" plus the
   expected value lost by waiting one turn.
3. **Opponent tendency profiles** — profile each league manager from the
   league's own prior ESPN drafts.

## Verified data foundation

Every claim below was confirmed against the live league (ID `1234567`)
before this design was written.

| Fact | Value | Source |
| --- | --- | --- |
| 2026 draft date | `2026-08-28T01:00:00Z` | `mSettings.draftSettings.date` |
| Draft type / size | SNAKE, 12 teams, 16 rounds (192 picks) | `mSettings`, `mDraftDetail` |
| Pick order (by teamId) | `[8,2,3,1,11,4,7,5,9,6,10,12]` | `mSettings.draftSettings.pickOrder` |
| 2026 ADP | Clean and real (Gibbs 1.42, Bijan 2.45, Chase 3.96) | `kona_player_info` |
| 2026 projections | Populated for the top pool | `stats[statSourceId=1]` |
| Prior drafts available | **2025 and 2024 only** — 2023 and earlier 404 | `leagueHistory` |
| 2025 draft | 11 teams, 176 picks, 16 rounds, 10 autodrafted | `leagueHistory` |
| 2024 draft | 8 teams, 128 picks, 16 rounds, 7 autodrafted | `leagueHistory` |
| Manager identity | Stable `memberId` GUID across seasons | pick records |
| Current members with prior history | 12 of 13 | cross-reference |
| Members drafting in both prior years | 8 of 13 | cross-reference |
| Historical player resolution | `seasons/{yr}/players?view=players_wl` returns ~2,725 records with `defaultPositionId` | verified 200 |

### Two data defects that shape the design

1. **2025 ADP is corrupted.** Every player in the 2025 pool returns
   `ownership.averageDraftPosition === 170.0` exactly. 2024 ADP is real.
   → Reach is therefore measured against **ESPN preseason PPR rank**
   (`draftRanksByRankType.PPR.rank`), which is clean and sane in both years.

2. **League size changed** (8 → 11 → 12). Raw pick numbers are not comparable
   across seasons.
   → All historical pick positions are normalized to **draft percentile**
   (`overallPickNumber / totalPicks`) before any cross-season comparison.

### Sample-size honesty

With two prior drafts, a manager has **at most 32 observed picks**, and only 8
of 13 managers have both years. Raw per-manager rates are noise-dominated.
Every tendency statistic is therefore shrunk toward the league mean with weight
`n / (n + 16)`, and every profile card displays its sample size and a
confidence label. One current member has no history and is shown explicitly as
using a league-average prior. Autodrafted picks (`autoDraftTypeId !== 0`) are
excluded — they reflect ESPN's algorithm, not the manager.

## Architecture

### Survival probability

A player's draft position is modeled as a normal distribution centered on ADP
with standard deviation `σ(adp)`. Survival to pick `N`, conditioned on the
player still being on the board at the current pick `C`:

```
P(survive to N | available at C) = P(X >= N) / P(X >= C)
```

The conditional is essential: a player who "should" already be gone but is
still available is a faller, and the unconditioned tail would badly
underestimate their chance of lasting.

`σ` is **fitted offline** from this league's own 2024 and 2025 drafts (304 real
picks with known preseason ranks) by a committed script, and the fitted
constants are shipped in code. Runtime calibration was rejected: it would add a
network dependency and a failure mode to the one hour of the year when the tool
must not break.

Players with a null ADP fall back to `espnRankPPR` as the distribution center.

### Live replacement level

Static VORP uses a fixed replacement rank derived from league size. Live VORP
recomputes it from **remaining starter demand**:

```
demand(P) = Σ over teams of max(0, starterSlots(P) − rostered(P))
          + teamCount-weighted flex share
```

Team rosters are read from live picks. The replacement player is the one at
index `demand(P)` in the remaining pool at that position, sorted by projection.
When six teams still need a QB and eight startable QBs remain, replacement
level moves — and every QB's value moves with it.

### Wait value

Expected best available at the next turn, per position, under an independence
assumption:

```
E[best] = Σ_i  vorp_i · s_i · Π_{j<i} (1 − s_j)
```

where `s_i` is player `i`'s conditional survival probability to that pick. From
this:

- **EV lost by waiting** = `bestVorpNow(P) − E[best at P next turn]`
- **TAKE NOW** — survival below 0.35 *and* the player clears the next-turn
  expectation by a meaningful margin
- **SAFE TO WAIT** — survival above 0.70
- **TOSS-UP** — otherwise

### Composite score

```
pickScore = liveVorp × needMultiplier + urgency
urgency   = (1 − survival) × (liveVorp − E[best at position next turn])
```

Components are displayed alongside the total. An unauditable black-box number
is useless with 90 seconds on the clock.

### Manager profiling pipeline

1. Fetch 2025 and 2024 drafts via `leagueHistory`, tolerating 404s.
2. Resolve `playerId` → position via the season player index.
3. Fetch preseason PPR ranks per season.
4. Drop autodrafted picks; normalize pick numbers to draft percentile.
5. Per `memberId`, compute: position mix by round bucket (1–3, 4–6, 7–10,
   11–16), first QB/TE/DST/K round, RB:WR ratio through round 6, and mean reach
   versus preseason rank.
6. Shrink each statistic toward the league mean.
7. Map `memberId` → 2026 `teamId` via `teams[].primaryOwner`.

## Safety requirements

The draft page is used live, once, under time pressure. Therefore:

- All new panels are **additive**. Existing DraftBoard logic is not modified.
- Every new panel is wrapped in an error boundary and degrades to an
  "unavailable" message rather than taking down the page.
- Every new computation returns a defined value for empty/missing input.
- Historical data failure must not affect the draft board — the opponents page
  is a separate route with its own fetch.

## Out of scope

Deferred until after the draft: player risk / range-of-outcome bands (#4),
Sleeper "what changed" panel (#5, build only if time holds), and the
roster-construction simulator (#6).
