# Turn-Aware Draft Intelligence Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add turn-aware pick recommendations, live availability-aware VORP with take-now/wait guidance, and opponent tendency profiles to the existing ESPN draft companion.

**Architecture:** New pure-function libraries under `src/lib/draft/`, `src/lib/valuation/`, and `src/lib/history/`, consumed by two new UI surfaces (a recommendation panel on `/draft`, a new `/opponents` page). Existing DraftBoard logic is not modified — all additions are additive and individually error-bounded.

**Tech Stack:** Next.js 16 (App Router), React 19, TypeScript, Tailwind CSS v4, Vitest.

**Spec:** `docs/superpowers/specs/2026-08-27-turn-aware-draft-design.md`

## Global Constraints

- **Hard deadline:** draft begins `2026-08-28T01:00:00Z`. Tasks 1–8 (draft-night core) must land before Tasks 9–13.
- **No modification of existing DraftBoard pick logic.** New panels are additive.
- Every new panel is wrapped in `<PanelBoundary>` and degrades to an "unavailable" message.
- Every exported function returns a defined value for empty input — never throws on missing data.
- Reach is measured against ESPN **preseason PPR rank**, never 2025 ADP (corrupted, flat `170.0`).
- Cross-season pick comparisons use **draft percentile**, never raw pick number (league size changed 8 → 11 → 12).
- Manager statistics are shrunk toward league mean with weight `n / (n + 16)`.
- Autodrafted picks (`autoDraftTypeId !== 0`) are excluded from tendency profiling.
- Run `npx vitest run` after each task; run `npx tsc --noEmit` before each commit.
- Existing test suite must stay green throughout.

---

### Task 1: Expose draft settings (pick order, date, rounds)

**Files:**
- Modify: `src/lib/espn/league.ts`
- Test: `src/lib/espn/league.test.ts`

**Interfaces:**
- Consumes: nothing
- Produces: `LeagueSettings.pickOrder: number[]`, `LeagueSettings.draftDate: number | null`, `LeagueSettings.rounds: number`, `LeagueSettings.draftType: string | null`

- [ ] **Step 1: Write the failing test**

Append to `src/lib/espn/league.test.ts`:

```ts
import { parseDraftSettings } from "./league";

describe("parseDraftSettings", () => {
  it("reads pick order, date, and type", () => {
    const result = parseDraftSettings(
      { type: "SNAKE", date: 1787965200000, pickOrder: [8, 2, 3, 1] },
      { QB: 1, RB: 2, WR: 2, TE: 1, FLEX: 1, DST: 1, K: 1, BENCH: 7 },
    );
    expect(result.pickOrder).toEqual([8, 2, 3, 1]);
    expect(result.draftDate).toBe(1787965200000);
    expect(result.draftType).toBe("SNAKE");
    expect(result.rounds).toBe(16);
  });

  it("defaults safely when draft settings are absent", () => {
    const result = parseDraftSettings(undefined, {
      QB: 1, RB: 2, WR: 2, TE: 1, FLEX: 1, DST: 1, K: 1, BENCH: 7,
    });
    expect(result.pickOrder).toEqual([]);
    expect(result.draftDate).toBeNull();
    expect(result.draftType).toBeNull();
    expect(result.rounds).toBe(16);
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run src/lib/espn/league.test.ts`
Expected: FAIL — `parseDraftSettings is not a function`

- [ ] **Step 3: Implement**

In `src/lib/espn/league.ts`, add the exported type fields and function, and populate them in `getLeagueSettings`:

```ts
export interface DraftSettingsSummary {
  pickOrder: number[];
  draftDate: number | null;
  draftType: string | null;
  rounds: number;
}

interface RawDraftSettings {
  type?: string;
  date?: number;
  pickOrder?: number[];
}

export function parseDraftSettings(
  raw: RawDraftSettings | undefined,
  rosterSlots: RosterSlotCounts,
): DraftSettingsSummary {
  const rounds =
    rosterSlots.QB + rosterSlots.RB + rosterSlots.WR + rosterSlots.TE +
    rosterSlots.FLEX + rosterSlots.DST + rosterSlots.K + rosterSlots.BENCH;
  return {
    pickOrder: raw?.pickOrder ?? [],
    draftDate: raw?.date ?? null,
    draftType: raw?.type ?? null,
    rounds,
  };
}
```

Extend `LeagueSettings` with `pickOrder`, `draftDate`, `draftType`, `rounds`; extend `EspnSettingsResponse.settings` with `draftSettings?: RawDraftSettings`; and spread `parseDraftSettings(data.settings.draftSettings, rosterSlots)` into the returned object.

- [ ] **Step 4: Run tests**

Run: `npx vitest run && npx tsc --noEmit`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add src/lib/espn/league.ts src/lib/espn/league.test.ts
git commit -m "feat: expose draft pick order, date, and round count from league settings"
```

---

### Task 2: Pick clock

**Files:**
- Create: `src/lib/draft/pickClock.ts`
- Test: `src/lib/draft/pickClock.test.ts`

**Interfaces:**
- Consumes: `DraftPick` from `@/lib/espn/draft`, `getSnakePickNumbers` from `@/lib/draftSlots/snakeOrder`
- Produces:
```ts
export interface PickClock {
  currentOverallPick: number;
  currentRound: number;
  mySlot: number | null;
  myPickNumbers: number[];
  nextPickNumber: number | null;
  followingPickNumber: number | null;
  picksUntilNextTurn: number | null;
  isMyPick: boolean;
}
export function getPickClock(args: {
  livePicks: DraftPick[];
  pickOrder: number[];
  myTeamId: number;
  teamCount: number;
  rounds: number;
}): PickClock
```

- [ ] **Step 1: Write the failing test**

```ts
import { describe, expect, it } from "vitest";
import { getPickClock } from "./pickClock";

const ORDER = [8, 2, 3, 1, 11, 4, 7, 5, 9, 6, 10, 12];

function picks(count: number) {
  return Array.from({ length: count }, (_, index) => ({
    overallPickNumber: index + 1,
    roundId: Math.floor(index / 12) + 1,
    teamId: ORDER[index % 12],
    playerId: 1000 + index,
  }));
}

describe("getPickClock", () => {
  it("derives my slot from the league pick order", () => {
    const clock = getPickClock({ livePicks: [], pickOrder: ORDER, myTeamId: 11, teamCount: 12, rounds: 16 });
    expect(clock.mySlot).toBe(5);
    expect(clock.currentOverallPick).toBe(1);
    expect(clock.nextPickNumber).toBe(5);
    expect(clock.followingPickNumber).toBe(20);
    expect(clock.picksUntilNextTurn).toBe(4);
    expect(clock.isMyPick).toBe(false);
  });

  it("reports when it is my pick", () => {
    const clock = getPickClock({ livePicks: picks(4), pickOrder: ORDER, myTeamId: 11, teamCount: 12, rounds: 16 });
    expect(clock.currentOverallPick).toBe(5);
    expect(clock.isMyPick).toBe(true);
    expect(clock.nextPickNumber).toBe(5);
    expect(clock.followingPickNumber).toBe(20);
    expect(clock.picksUntilNextTurn).toBe(0);
  });

  it("advances to the following pick once mine has passed", () => {
    const clock = getPickClock({ livePicks: picks(5), pickOrder: ORDER, myTeamId: 11, teamCount: 12, rounds: 16 });
    expect(clock.nextPickNumber).toBe(20);
    expect(clock.followingPickNumber).toBe(29);
  });

  it("ignores unresolved picks when counting the clock", () => {
    const withEmpty = [...picks(3), { overallPickNumber: 4, roundId: 1, teamId: 1, playerId: null }];
    expect(getPickClock({ livePicks: withEmpty, pickOrder: ORDER, myTeamId: 11, teamCount: 12, rounds: 16 }).currentOverallPick).toBe(4);
  });

  it("returns nulls when my team is unknown", () => {
    const clock = getPickClock({ livePicks: [], pickOrder: ORDER, myTeamId: -1, teamCount: 12, rounds: 16 });
    expect(clock.mySlot).toBeNull();
    expect(clock.nextPickNumber).toBeNull();
    expect(clock.picksUntilNextTurn).toBeNull();
    expect(clock.isMyPick).toBe(false);
  });

  it("handles an empty pick order without throwing", () => {
    const clock = getPickClock({ livePicks: [], pickOrder: [], myTeamId: 11, teamCount: 12, rounds: 16 });
    expect(clock.mySlot).toBeNull();
    expect(clock.myPickNumbers).toEqual([]);
  });

  it("returns null next pick after the draft ends", () => {
    const clock = getPickClock({ livePicks: picks(192), pickOrder: ORDER, myTeamId: 11, teamCount: 12, rounds: 16 });
    expect(clock.nextPickNumber).toBeNull();
    expect(clock.followingPickNumber).toBeNull();
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run src/lib/draft/pickClock.test.ts`
Expected: FAIL — cannot resolve `./pickClock`

- [ ] **Step 3: Implement**

```ts
import type { DraftPick } from "@/lib/espn/draft";
import { getSnakePickNumbers } from "@/lib/draftSlots/snakeOrder";

export interface PickClock {
  currentOverallPick: number;
  currentRound: number;
  mySlot: number | null;
  myPickNumbers: number[];
  nextPickNumber: number | null;
  followingPickNumber: number | null;
  picksUntilNextTurn: number | null;
  isMyPick: boolean;
}

export function getPickClock({
  livePicks,
  pickOrder,
  myTeamId,
  teamCount,
  rounds,
}: {
  livePicks: DraftPick[];
  pickOrder: number[];
  myTeamId: number;
  teamCount: number;
  rounds: number;
}): PickClock {
  const madePicks = livePicks.filter((pick) => pick.playerId !== null).length;
  const currentOverallPick = madePicks + 1;
  const safeTeamCount = teamCount > 0 ? teamCount : 1;
  const currentRound = Math.floor(madePicks / safeTeamCount) + 1;

  const slotIndex = pickOrder.indexOf(myTeamId);
  const mySlot = myTeamId > 0 && slotIndex >= 0 ? slotIndex + 1 : null;

  if (mySlot === null) {
    return {
      currentOverallPick,
      currentRound,
      mySlot: null,
      myPickNumbers: [],
      nextPickNumber: null,
      followingPickNumber: null,
      picksUntilNextTurn: null,
      isMyPick: false,
    };
  }

  const myPickNumbers = getSnakePickNumbers(mySlot, safeTeamCount, rounds);
  const upcoming = myPickNumbers.filter((pick) => pick >= currentOverallPick);
  const nextPickNumber = upcoming[0] ?? null;
  const followingPickNumber = upcoming[1] ?? null;

  return {
    currentOverallPick,
    currentRound,
    mySlot,
    myPickNumbers,
    nextPickNumber,
    followingPickNumber,
    picksUntilNextTurn: nextPickNumber === null ? null : nextPickNumber - currentOverallPick,
    isMyPick: nextPickNumber === currentOverallPick,
  };
}
```

- [ ] **Step 4: Run tests**

Run: `npx vitest run && npx tsc --noEmit`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add src/lib/draft/pickClock.ts src/lib/draft/pickClock.test.ts
git commit -m "feat: add pick clock deriving draft slot and next turn from live picks"
```

---

### Task 3: ADP dispersion calibration + survival probability

**Files:**
- Create: `scripts/calibrate-adp-sigma.ts`
- Create: `src/lib/draft/survival.ts`
- Test: `src/lib/draft/survival.test.ts`

**Interfaces:**
- Consumes: nothing
- Produces:
```ts
export function adpSigma(adp: number): number;
export function survivalProbability(args: {
  adp: number;
  targetPick: number;
  currentPick: number;
}): number;
export function normalTailAbove(x: number, mean: number, sd: number): number;
```

**Note:** The calibration script fits `σ = intercept + slope × adp` from the 2024/2025 drafts and prints the constants. Run it once, then paste the fitted values into `survival.ts`. The script is committed for reproducibility but is not a runtime dependency.

- [ ] **Step 1: Write the failing test**

```ts
import { describe, expect, it } from "vitest";
import { adpSigma, normalTailAbove, survivalProbability } from "./survival";

describe("normalTailAbove", () => {
  it("is 0.5 at the mean", () => {
    expect(normalTailAbove(50, 50, 10)).toBeCloseTo(0.5, 3);
  });
  it("is small far above the mean", () => {
    expect(normalTailAbove(80, 50, 10)).toBeLessThan(0.01);
  });
  it("is large far below the mean", () => {
    expect(normalTailAbove(20, 50, 10)).toBeGreaterThan(0.99);
  });
  it("handles a zero standard deviation", () => {
    expect(normalTailAbove(60, 50, 0)).toBe(0);
    expect(normalTailAbove(40, 50, 0)).toBe(1);
  });
});

describe("adpSigma", () => {
  it("grows with ADP", () => {
    expect(adpSigma(100)).toBeGreaterThan(adpSigma(5));
  });
  it("never returns a degenerate sigma", () => {
    expect(adpSigma(0)).toBeGreaterThan(0);
    expect(adpSigma(-5)).toBeGreaterThan(0);
  });
});

describe("survivalProbability", () => {
  it("is 1 when the target pick is the current pick", () => {
    expect(survivalProbability({ adp: 30, targetPick: 10, currentPick: 10 })).toBe(1);
  });

  it("falls as the target pick moves further out", () => {
    const near = survivalProbability({ adp: 40, targetPick: 30, currentPick: 20 });
    const far = survivalProbability({ adp: 40, targetPick: 50, currentPick: 20 });
    expect(far).toBeLessThan(near);
  });

  it("conditions on the player still being available", () => {
    // A player with ADP 10 still on the board at pick 40 is a faller: their
    // conditional survival to pick 45 must exceed the unconditional tail.
    const conditional = survivalProbability({ adp: 10, targetPick: 45, currentPick: 40 });
    const unconditional = normalTailAbove(45, 10, adpSigma(10));
    expect(conditional).toBeGreaterThan(unconditional);
  });

  it("stays within [0, 1]", () => {
    for (const adp of [1, 25, 90, 200]) {
      for (const target of [5, 60, 150]) {
        const value = survivalProbability({ adp, targetPick: target, currentPick: 4 });
        expect(value).toBeGreaterThanOrEqual(0);
        expect(value).toBeLessThanOrEqual(1);
      }
    }
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run src/lib/draft/survival.test.ts`
Expected: FAIL — cannot resolve `./survival`

- [ ] **Step 3: Implement `src/lib/draft/survival.ts`**

```ts
// Fitted offline from this league's 2024 and 2025 drafts by
// scripts/calibrate-adp-sigma.ts. See the design doc for why calibration is
// not performed at runtime.
export const ADP_SIGMA_INTERCEPT = 3.0;
export const ADP_SIGMA_SLOPE = 0.16;
const MIN_SIGMA = 1.5;

export function adpSigma(adp: number): number {
  const safeAdp = Number.isFinite(adp) && adp > 0 ? adp : 1;
  return Math.max(MIN_SIGMA, ADP_SIGMA_INTERCEPT + ADP_SIGMA_SLOPE * safeAdp);
}

/** Abramowitz & Stegun 7.1.26 error-function approximation. */
function erf(x: number): number {
  const sign = x < 0 ? -1 : 1;
  const absX = Math.abs(x);
  const t = 1 / (1 + 0.3275911 * absX);
  const y =
    1 -
    ((((1.061405429 * t - 1.453152027) * t + 1.421413741) * t - 0.284496736) * t +
      0.254829592) *
      t *
      Math.exp(-absX * absX);
  return sign * y;
}

export function normalTailAbove(x: number, mean: number, sd: number): number {
  if (sd <= 0) return x > mean ? 0 : 1;
  return 0.5 * (1 - erf((x - mean) / (sd * Math.SQRT2)));
}

export function survivalProbability({
  adp,
  targetPick,
  currentPick,
}: {
  adp: number;
  targetPick: number;
  currentPick: number;
}): number {
  if (targetPick <= currentPick) return 1;
  const sigma = adpSigma(adp);
  const tailAtTarget = normalTailAbove(targetPick, adp, sigma);
  const tailAtCurrent = normalTailAbove(currentPick, adp, sigma);
  if (tailAtCurrent <= 1e-9) return 0;
  return Math.min(1, Math.max(0, tailAtTarget / tailAtCurrent));
}
```

- [ ] **Step 4: Write the calibration script `scripts/calibrate-adp-sigma.ts`**

```ts
import { getHistoricalDraft } from "../src/lib/espn/history";
import { getPreseasonRanks } from "../src/lib/espn/historicalRanks";

async function main() {
  const leagueId = process.env.ESPN_LEAGUE_ID!;
  const seasons = [2025, 2024];
  const samples: Array<{ expected: number; actual: number }> = [];

  for (const seasonId of seasons) {
    const draft = await getHistoricalDraft(leagueId, seasonId);
    if (!draft) continue;
    const ranks = await getPreseasonRanks(leagueId, seasonId, 600);
    for (const pick of draft.picks) {
      if (pick.autoDrafted) continue;
      const rank = ranks.get(pick.playerId);
      if (rank === undefined || rank >= 9999) continue;
      // Normalize both to this league's 12-team scale.
      const scale = 12 / draft.teamCount;
      samples.push({ expected: rank, actual: pick.overallPickNumber * scale });
    }
  }

  const buckets = [
    { label: "1-24", min: 1, max: 24 },
    { label: "25-60", min: 25, max: 60 },
    { label: "61-120", min: 61, max: 120 },
    { label: "121+", min: 121, max: Infinity },
  ];

  const points: Array<{ midpoint: number; sd: number }> = [];
  for (const bucket of buckets) {
    const inBucket = samples.filter((s) => s.expected >= bucket.min && s.expected <= bucket.max);
    if (inBucket.length < 5) continue;
    const errors = inBucket.map((s) => s.actual - s.expected);
    const mean = errors.reduce((a, b) => a + b, 0) / errors.length;
    const variance = errors.reduce((a, b) => a + (b - mean) ** 2, 0) / errors.length;
    const sd = Math.sqrt(variance);
    const midpoint = inBucket.reduce((a, s) => a + s.expected, 0) / inBucket.length;
    points.push({ midpoint, sd });
    console.log(`bucket ${bucket.label}: n=${inBucket.length} meanErr=${mean.toFixed(2)} sd=${sd.toFixed(2)} midAdp=${midpoint.toFixed(1)}`);
  }

  // Least-squares fit sd = intercept + slope * adp
  const n = points.length;
  const sumX = points.reduce((a, p) => a + p.midpoint, 0);
  const sumY = points.reduce((a, p) => a + p.sd, 0);
  const sumXY = points.reduce((a, p) => a + p.midpoint * p.sd, 0);
  const sumXX = points.reduce((a, p) => a + p.midpoint ** 2, 0);
  const slope = (n * sumXY - sumX * sumY) / (n * sumXX - sumX * sumX);
  const intercept = (sumY - slope * sumX) / n;
  console.log(`\nADP_SIGMA_INTERCEPT = ${intercept.toFixed(2)}`);
  console.log(`ADP_SIGMA_SLOPE = ${slope.toFixed(3)}`);
  console.log(`samples = ${samples.length}`);
}

void main();
```

- [ ] **Step 5: Run tests and the calibration**

Run: `npx vitest run && npx tsc --noEmit`
Expected: PASS

Then, after Task 9 lands the history modules, run:
`npx tsx --env-file=.env.local scripts/calibrate-adp-sigma.ts`
and update `ADP_SIGMA_INTERCEPT` / `ADP_SIGMA_SLOPE` with the printed values.

- [ ] **Step 6: Commit**

```bash
git add src/lib/draft/survival.ts src/lib/draft/survival.test.ts scripts/calibrate-adp-sigma.ts
git commit -m "feat: add ADP survival probability with league-calibrated dispersion"
```

---

### Task 4: Live replacement level and live VORP

**Files:**
- Create: `src/lib/valuation/liveReplacement.ts`
- Test: `src/lib/valuation/liveReplacement.test.ts`

**Interfaces:**
- Consumes: `MergedPlayer`, `RosterSlotCounts`, `DraftPick`, `FlexShare`/`DEFAULT_FLEX_SHARE` from `@/lib/valuation/replacementLevel`
- Produces:
```ts
export type RemainingDemand = Record<Position, number>;
export function computeRemainingStarterDemand(args: {
  livePicks: DraftPick[];
  players: MergedPlayer[];
  teamCount: number;
  rosterSlots: RosterSlotCounts;
  flexShare?: FlexShare;
}): RemainingDemand;
export function computeLiveVorp(args: {
  available: MergedPlayer[];
  demand: RemainingDemand;
}): Map<number, number>;
```

- [ ] **Step 1: Write the failing test**

```ts
import { describe, expect, it } from "vitest";
import { computeLiveVorp, computeRemainingStarterDemand } from "./liveReplacement";
import type { MergedPlayer } from "@/types/player";

const SLOTS = { QB: 1, RB: 2, WR: 2, TE: 1, FLEX: 1, DST: 1, K: 1, BENCH: 7 };

function player(espnId: number, position: MergedPlayer["position"], projectedPoints: number): MergedPlayer {
  return {
    espnId, fullName: `P${espnId}`, position, proTeam: "SF",
    espnRankPPR: espnId, espnAdp: espnId, projectedPoints,
    injuryStatus: null, seasonOutlook: null,
    consensusRank: null, edge: null, tier: 1, vorp: 0, byeWeek: null,
  };
}

describe("computeRemainingStarterDemand", () => {
  it("returns full starter demand before any picks", () => {
    const demand = computeRemainingStarterDemand({
      livePicks: [], players: [], teamCount: 10, rosterSlots: SLOTS,
    });
    expect(demand.QB).toBe(10);
    expect(demand.TE).toBeGreaterThanOrEqual(10);
  });

  it("shrinks demand as teams fill starters", () => {
    const players = [player(1, "QB", 300), player(2, "QB", 290)];
    const livePicks = [
      { overallPickNumber: 1, roundId: 1, teamId: 1, playerId: 1 },
      { overallPickNumber: 2, roundId: 1, teamId: 2, playerId: 2 },
    ];
    const demand = computeRemainingStarterDemand({ livePicks, players, teamCount: 10, rosterSlots: SLOTS });
    expect(demand.QB).toBe(8);
  });

  it("does not go negative when a team rosters more than it starts", () => {
    const players = [player(1, "QB", 300), player(2, "QB", 290), player(3, "QB", 280)];
    const livePicks = [1, 2, 3].map((id) => ({ overallPickNumber: id, roundId: 1, teamId: 1, playerId: id }));
    const demand = computeRemainingStarterDemand({ livePicks, players, teamCount: 2, rosterSlots: SLOTS });
    expect(demand.QB).toBe(1);
  });

  it("ignores unresolved picks", () => {
    const demand = computeRemainingStarterDemand({
      livePicks: [{ overallPickNumber: 1, roundId: 1, teamId: 1, playerId: null }],
      players: [], teamCount: 10, rosterSlots: SLOTS,
    });
    expect(demand.QB).toBe(10);
  });
});

describe("computeLiveVorp", () => {
  it("values players against the demand-indexed replacement", () => {
    const available = [
      player(1, "RB", 300), player(2, "RB", 250), player(3, "RB", 200), player(4, "RB", 100),
    ];
    const demand = { QB: 0, RB: 2, WR: 0, TE: 0, DST: 0, K: 0 };
    const vorp = computeLiveVorp({ available, demand });
    // Replacement is the player at index 2 (200 points).
    expect(vorp.get(1)).toBe(100);
    expect(vorp.get(2)).toBe(50);
    expect(vorp.get(3)).toBe(0);
    expect(vorp.get(4)).toBe(-100);
  });

  it("rises for a position once demand outstrips supply", () => {
    const available = [player(1, "TE", 200), player(2, "TE", 100)];
    const shallow = computeLiveVorp({ available, demand: { QB: 0, RB: 0, WR: 0, TE: 1, DST: 0, K: 0 } });
    const deep = computeLiveVorp({ available, demand: { QB: 0, RB: 0, WR: 0, TE: 5, DST: 0, K: 0 } });
    expect(deep.get(1)!).toBeGreaterThan(shallow.get(1)!);
  });

  it("returns an empty map for an empty board", () => {
    expect(computeLiveVorp({ available: [], demand: { QB: 0, RB: 0, WR: 0, TE: 0, DST: 0, K: 0 } }).size).toBe(0);
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run src/lib/valuation/liveReplacement.test.ts`
Expected: FAIL — cannot resolve `./liveReplacement`

- [ ] **Step 3: Implement**

```ts
import type { DraftPick } from "@/lib/espn/draft";
import type { MergedPlayer, Position, RosterSlotCounts } from "@/types/player";
import { DEFAULT_FLEX_SHARE, type FlexShare } from "./replacementLevel";

export type RemainingDemand = Record<Position, number>;

const POSITIONS: Position[] = ["QB", "RB", "WR", "TE", "DST", "K"];

export function computeRemainingStarterDemand({
  livePicks,
  players,
  teamCount,
  rosterSlots,
  flexShare = DEFAULT_FLEX_SHARE,
}: {
  livePicks: DraftPick[];
  players: MergedPlayer[];
  teamCount: number;
  rosterSlots: RosterSlotCounts;
  flexShare?: FlexShare;
}): RemainingDemand {
  const positionByEspnId = new Map(players.map((player) => [player.espnId, player.position]));
  const rosteredByTeam = new Map<number, Record<string, number>>();

  for (const pick of livePicks) {
    if (pick.playerId === null) continue;
    const position = positionByEspnId.get(pick.playerId);
    if (!position) continue;
    const counts = rosteredByTeam.get(pick.teamId) ?? {};
    counts[position] = (counts[position] ?? 0) + 1;
    rosteredByTeam.set(pick.teamId, counts);
  }

  const teamIds = new Set<number>(rosteredByTeam.keys());
  const demand = {} as RemainingDemand;

  for (const position of POSITIONS) {
    const starters = rosterSlots[position] ?? 0;
    let total = 0;
    // Teams that have picked are counted from their real roster; teams that
    // have not picked at all still owe their full starter allocation.
    for (const teamId of teamIds) {
      const counts = rosteredByTeam.get(teamId) ?? {};
      total += Math.max(0, starters - (counts[position] ?? 0));
    }
    total += Math.max(0, teamCount - teamIds.size) * starters;

    if (position === "RB" || position === "WR" || position === "TE") {
      total += Math.round(teamCount * rosterSlots.FLEX * flexShare[position]);
    }
    demand[position] = total;
  }

  return demand;
}

export function computeLiveVorp({
  available,
  demand,
}: {
  available: MergedPlayer[];
  demand: RemainingDemand;
}): Map<number, number> {
  const byPosition = new Map<Position, MergedPlayer[]>();
  for (const player of available) {
    const list = byPosition.get(player.position) ?? [];
    list.push(player);
    byPosition.set(player.position, list);
  }

  const vorp = new Map<number, number>();
  for (const [position, list] of byPosition) {
    list.sort((a, b) => b.projectedPoints - a.projectedPoints);
    const index = Math.min(Math.max(demand[position] ?? 0, 0), list.length - 1);
    const replacement = list[index]?.projectedPoints ?? 0;
    for (const player of list) {
      vorp.set(player.espnId, player.projectedPoints - replacement);
    }
  }
  return vorp;
}
```

- [ ] **Step 4: Run tests**

Run: `npx vitest run && npx tsc --noEmit`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add src/lib/valuation/liveReplacement.ts src/lib/valuation/liveReplacement.test.ts
git commit -m "feat: recompute replacement level from remaining board and starter demand"
```

---

### Task 5: Wait value and urgency classification

**Files:**
- Create: `src/lib/draft/waitValue.ts`
- Test: `src/lib/draft/waitValue.test.ts`

**Interfaces:**
- Consumes: nothing
- Produces:
```ts
export type UrgencyLabel = "take-now" | "toss-up" | "safe-to-wait";
export interface WaitCandidate { vorp: number; survival: number }
export function expectedBestVorp(candidates: WaitCandidate[]): number;
export function classifyUrgency(args: {
  survival: number; vorpNow: number; expectedBestNext: number;
}): UrgencyLabel;
```

- [ ] **Step 1: Write the failing test**

```ts
import { describe, expect, it } from "vitest";
import { classifyUrgency, expectedBestVorp } from "./waitValue";

describe("expectedBestVorp", () => {
  it("returns 0 for an empty pool", () => {
    expect(expectedBestVorp([])).toBe(0);
  });

  it("returns the player's vorp when survival is certain", () => {
    expect(expectedBestVorp([{ vorp: 40, survival: 1 }])).toBeCloseTo(40, 6);
  });

  it("weights by survival when only one candidate exists", () => {
    expect(expectedBestVorp([{ vorp: 40, survival: 0.5 }])).toBeCloseTo(20, 6);
  });

  it("falls back to the next player when the best is unlikely to last", () => {
    // 0.5*100 + 0.5*1.0*40 = 70
    expect(expectedBestVorp([
      { vorp: 100, survival: 0.5 },
      { vorp: 40, survival: 1 },
    ])).toBeCloseTo(70, 6);
  });

  it("never exceeds the best available vorp", () => {
    const result = expectedBestVorp([
      { vorp: 90, survival: 0.9 },
      { vorp: 80, survival: 0.9 },
      { vorp: 70, survival: 0.9 },
    ]);
    expect(result).toBeLessThanOrEqual(90);
  });
});

describe("classifyUrgency", () => {
  it("says take now when survival is low and the drop-off is real", () => {
    expect(classifyUrgency({ survival: 0.1, vorpNow: 60, expectedBestNext: 30 })).toBe("take-now");
  });

  it("says safe to wait when survival is high", () => {
    expect(classifyUrgency({ survival: 0.9, vorpNow: 60, expectedBestNext: 30 })).toBe("safe-to-wait");
  });

  it("says toss-up when survival is low but replacement is nearly as good", () => {
    expect(classifyUrgency({ survival: 0.1, vorpNow: 60, expectedBestNext: 59.5 })).toBe("toss-up");
  });

  it("says toss-up in the middle band", () => {
    expect(classifyUrgency({ survival: 0.5, vorpNow: 60, expectedBestNext: 30 })).toBe("toss-up");
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run src/lib/draft/waitValue.test.ts`
Expected: FAIL — cannot resolve `./waitValue`

- [ ] **Step 3: Implement**

```ts
export type UrgencyLabel = "take-now" | "toss-up" | "safe-to-wait";

export interface WaitCandidate {
  vorp: number;
  survival: number;
}

const TAKE_NOW_SURVIVAL = 0.35;
const SAFE_SURVIVAL = 0.7;
const MEANINGFUL_DROP = 3;

/**
 * Expected VORP of the best player still available at a future pick, assuming
 * each player's survival is independent: the best survivor is taken, so each
 * candidate contributes only when every better candidate is already gone.
 */
export function expectedBestVorp(candidates: WaitCandidate[]): number {
  const ordered = [...candidates].sort((a, b) => b.vorp - a.vorp);
  let allBetterGone = 1;
  let expected = 0;
  for (const candidate of ordered) {
    const survival = Math.min(1, Math.max(0, candidate.survival));
    expected += candidate.vorp * survival * allBetterGone;
    allBetterGone *= 1 - survival;
    if (allBetterGone <= 1e-9) break;
  }
  return expected;
}

export function classifyUrgency({
  survival,
  vorpNow,
  expectedBestNext,
}: {
  survival: number;
  vorpNow: number;
  expectedBestNext: number;
}): UrgencyLabel {
  if (survival >= SAFE_SURVIVAL) return "safe-to-wait";
  if (survival <= TAKE_NOW_SURVIVAL && vorpNow - expectedBestNext > MEANINGFUL_DROP) {
    return "take-now";
  }
  return "toss-up";
}
```

- [ ] **Step 4: Run tests**

Run: `npx vitest run && npx tsc --noEmit`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add src/lib/draft/waitValue.ts src/lib/draft/waitValue.test.ts
git commit -m "feat: add expected-best-at-next-turn and take-now/wait classification"
```

---

### Task 6: Recommendation assembly

**Files:**
- Create: `src/lib/draft/recommend.ts`
- Test: `src/lib/draft/recommend.test.ts`

**Interfaces:**
- Consumes: `getPickClock`/`PickClock` (Task 2), `survivalProbability` (Task 3), `computeRemainingStarterDemand`/`computeLiveVorp` (Task 4), `expectedBestVorp`/`classifyUrgency`/`UrgencyLabel` (Task 5), `scoreForNeed` from `@/lib/suggestions/needScore`
- Produces:
```ts
export interface Recommendation {
  player: MergedPlayer;
  liveVorp: number;
  survivalToNextTurn: number;
  expectedBestNextAtPosition: number;
  evLostByWaiting: number;
  needMultiplier: number;
  urgency: number;
  urgencyLabel: UrgencyLabel;
  isLastInTier: boolean;
  pickScore: number;
}
export function buildRecommendations(args: {
  available: MergedPlayer[];
  livePicks: DraftPick[];
  clock: PickClock;
  rosterSlots: RosterSlotCounts;
  teamCount: number;
  myRosterCounts: Record<string, number>;
  allPlayers: MergedPlayer[];
  limit?: number;
}): Recommendation[];
```

- [ ] **Step 1: Write the failing test**

```ts
import { describe, expect, it } from "vitest";
import { buildRecommendations } from "./recommend";
import type { MergedPlayer } from "@/types/player";

const SLOTS = { QB: 1, RB: 2, WR: 2, TE: 1, FLEX: 1, DST: 1, K: 1, BENCH: 7 };

function player(
  espnId: number,
  position: MergedPlayer["position"],
  projectedPoints: number,
  espnAdp: number | null,
  tier = 1,
): MergedPlayer {
  return {
    espnId, fullName: `P${espnId}`, position, proTeam: "SF",
    espnRankPPR: espnId, espnAdp, projectedPoints,
    injuryStatus: null, seasonOutlook: null,
    consensusRank: null, edge: null, tier, vorp: 0, byeWeek: null,
  };
}

const CLOCK = {
  currentOverallPick: 5,
  currentRound: 1,
  mySlot: 5,
  myPickNumbers: [5, 20, 29],
  nextPickNumber: 5,
  followingPickNumber: 20,
  picksUntilNextTurn: 0,
  isMyPick: true,
};

describe("buildRecommendations", () => {
  const available = [
    player(1, "RB", 300, 4), player(2, "RB", 280, 6), player(3, "RB", 200, 40),
    player(4, "WR", 290, 5), player(5, "WR", 285, 7), player(6, "WR", 210, 45),
    player(7, "QB", 320, 60), player(8, "TE", 240, 30),
  ];

  it("returns one entry per available player, best first", () => {
    const result = buildRecommendations({
      available, livePicks: [], clock: CLOCK, rosterSlots: SLOTS,
      teamCount: 12, myRosterCounts: {}, allPlayers: available,
    });
    expect(result).toHaveLength(available.length);
    for (let i = 1; i < result.length; i += 1) {
      expect(result[i - 1].pickScore).toBeGreaterThanOrEqual(result[i].pickScore);
    }
  });

  it("computes EV lost by waiting as now minus expected next turn", () => {
    const result = buildRecommendations({
      available, livePicks: [], clock: CLOCK, rosterSlots: SLOTS,
      teamCount: 12, myRosterCounts: {}, allPlayers: available,
    });
    for (const entry of result) {
      expect(entry.evLostByWaiting).toBeCloseTo(entry.liveVorp - entry.expectedBestNextAtPosition, 6);
    }
  });

  it("marks a player who is the last of their tier at their position", () => {
    const pool = [player(1, "TE", 240, 30, 1), player(2, "TE", 150, 90, 2)];
    const result = buildRecommendations({
      available: pool, livePicks: [], clock: CLOCK, rosterSlots: SLOTS,
      teamCount: 12, myRosterCounts: {}, allPlayers: pool,
    });
    expect(result.find((entry) => entry.player.espnId === 1)!.isLastInTier).toBe(true);
  });

  it("gives every player certain survival when it is my pick right now", () => {
    const result = buildRecommendations({
      available, livePicks: [], clock: { ...CLOCK, nextPickNumber: 5, currentOverallPick: 5 },
      rosterSlots: SLOTS, teamCount: 12, myRosterCounts: {}, allPlayers: available,
    });
    for (const entry of result) expect(entry.survivalToNextTurn).toBe(1);
  });

  it("falls back to ESPN rank when ADP is missing", () => {
    const pool = [player(1, "RB", 300, null)];
    const result = buildRecommendations({
      available: pool, livePicks: [], clock: { ...CLOCK, nextPickNumber: 20, currentOverallPick: 5, isMyPick: false },
      rosterSlots: SLOTS, teamCount: 12, myRosterCounts: {}, allPlayers: pool,
    });
    expect(Number.isFinite(result[0].survivalToNextTurn)).toBe(true);
  });

  it("returns an empty list when my slot is unknown", () => {
    const result = buildRecommendations({
      available, livePicks: [],
      clock: { ...CLOCK, mySlot: null, nextPickNumber: null, followingPickNumber: null, picksUntilNextTurn: null, isMyPick: false },
      rosterSlots: SLOTS, teamCount: 12, myRosterCounts: {}, allPlayers: available,
    });
    expect(result).toEqual([]);
  });

  it("honours the limit", () => {
    const result = buildRecommendations({
      available, livePicks: [], clock: CLOCK, rosterSlots: SLOTS,
      teamCount: 12, myRosterCounts: {}, allPlayers: available, limit: 3,
    });
    expect(result).toHaveLength(3);
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run src/lib/draft/recommend.test.ts`
Expected: FAIL — cannot resolve `./recommend`

- [ ] **Step 3: Implement**

```ts
import type { DraftPick } from "@/lib/espn/draft";
import type { MergedPlayer, Position, RosterSlotCounts } from "@/types/player";
import { scoreForNeed } from "@/lib/suggestions/needScore";
import {
  computeLiveVorp,
  computeRemainingStarterDemand,
} from "@/lib/valuation/liveReplacement";
import type { PickClock } from "./pickClock";
import { survivalProbability } from "./survival";
import { classifyUrgency, expectedBestVorp, type UrgencyLabel } from "./waitValue";

export interface Recommendation {
  player: MergedPlayer;
  liveVorp: number;
  survivalToNextTurn: number;
  expectedBestNextAtPosition: number;
  evLostByWaiting: number;
  needMultiplier: number;
  urgency: number;
  urgencyLabel: UrgencyLabel;
  isLastInTier: boolean;
  pickScore: number;
}

/** Distribution centre for a player: real ADP when present, ESPN rank otherwise. */
function draftCentre(player: MergedPlayer): number {
  return player.espnAdp != null && player.espnAdp > 0 ? player.espnAdp : player.espnRankPPR;
}

export function buildRecommendations({
  available,
  livePicks,
  clock,
  rosterSlots,
  teamCount,
  myRosterCounts,
  allPlayers,
  limit,
}: {
  available: MergedPlayer[];
  livePicks: DraftPick[];
  clock: PickClock;
  rosterSlots: RosterSlotCounts;
  teamCount: number;
  myRosterCounts: Record<string, number>;
  allPlayers: MergedPlayer[];
  limit?: number;
}): Recommendation[] {
  if (clock.mySlot === null || clock.nextPickNumber === null) return [];

  const demand = computeRemainingStarterDemand({
    livePicks, players: allPlayers, teamCount, rosterSlots,
  });
  const liveVorpByEspnId = computeLiveVorp({ available, demand });

  // The turn we would be waiting for: our following pick if we are on the
  // clock now, otherwise our next pick.
  const waitPick = clock.isMyPick ? clock.followingPickNumber : clock.nextPickNumber;

  const survivalToNext = new Map<number, number>();
  const survivalToWait = new Map<number, number>();
  for (const player of available) {
    const centre = draftCentre(player);
    survivalToNext.set(
      player.espnId,
      survivalProbability({
        adp: centre,
        targetPick: clock.nextPickNumber,
        currentPick: clock.currentOverallPick,
      }),
    );
    survivalToWait.set(
      player.espnId,
      waitPick === null
        ? 0
        : survivalProbability({
            adp: centre,
            targetPick: waitPick,
            currentPick: clock.currentOverallPick,
          }),
    );
  }

  const byPosition = new Map<Position, MergedPlayer[]>();
  for (const player of available) {
    const list = byPosition.get(player.position) ?? [];
    list.push(player);
    byPosition.set(player.position, list);
  }

  const expectedBestByPosition = new Map<Position, number>();
  const lastInTierIds = new Set<number>();
  for (const [position, list] of byPosition) {
    expectedBestByPosition.set(
      position,
      expectedBestVorp(
        list.map((player) => ({
          vorp: liveVorpByEspnId.get(player.espnId) ?? 0,
          survival: survivalToWait.get(player.espnId) ?? 0,
        })),
      ),
    );

    const countByTier = new Map<number, number>();
    for (const player of list) {
      countByTier.set(player.tier, (countByTier.get(player.tier) ?? 0) + 1);
    }
    for (const player of list) {
      if (countByTier.get(player.tier) === 1) lastInTierIds.add(player.espnId);
    }
  }

  const recommendations = available.map((player): Recommendation => {
    const liveVorp = liveVorpByEspnId.get(player.espnId) ?? 0;
    const survivalToNextTurn = survivalToNext.get(player.espnId) ?? 0;
    const expectedBestNextAtPosition = expectedBestByPosition.get(player.position) ?? 0;
    const evLostByWaiting = liveVorp - expectedBestNextAtPosition;

    const needAdjusted = scoreForNeed(player, myRosterCounts, rosterSlots);
    const needMultiplier =
      player.projectedPoints > 0 ? needAdjusted / player.projectedPoints : 1;

    const waitSurvival = survivalToWait.get(player.espnId) ?? 0;
    const urgency = (1 - waitSurvival) * Math.max(0, evLostByWaiting);
    const isLastInTier = lastInTierIds.has(player.espnId);

    return {
      player,
      liveVorp,
      survivalToNextTurn,
      expectedBestNextAtPosition,
      evLostByWaiting,
      needMultiplier,
      urgency,
      urgencyLabel: classifyUrgency({
        survival: waitSurvival,
        vorpNow: liveVorp,
        expectedBestNext: expectedBestNextAtPosition,
      }),
      isLastInTier,
      pickScore: liveVorp * needMultiplier + urgency + (isLastInTier ? 2 : 0),
    };
  });

  recommendations.sort((a, b) => b.pickScore - a.pickScore);
  return limit === undefined ? recommendations : recommendations.slice(0, limit);
}
```

- [ ] **Step 4: Run tests**

Run: `npx vitest run && npx tsc --noEmit`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add src/lib/draft/recommend.ts src/lib/draft/recommend.test.ts
git commit -m "feat: assemble turn-aware pick recommendations from vorp, survival, and need"
```

---

### Task 7: Panel error boundary

**Files:**
- Create: `src/components/PanelBoundary.tsx`

**Interfaces:**
- Produces: `<PanelBoundary title={string}>{children}</PanelBoundary>`

- [ ] **Step 1: Implement**

React error boundaries require a class component; there is no hook equivalent.

```tsx
"use client";

import { Component, type ReactNode } from "react";

interface Props { title: string; children: ReactNode }
interface State { error: Error | null }

export class PanelBoundary extends Component<Props, State> {
  state: State = { error: null };

  static getDerivedStateFromError(error: Error): State {
    return { error };
  }

  render() {
    if (this.state.error) {
      return (
        <section className="rounded-xl border border-amber-900/60 bg-amber-950/30 p-5">
          <h2 className="text-sm font-semibold text-amber-200">{this.props.title} unavailable</h2>
          <p className="mt-1 text-xs text-amber-200/70">
            This panel hit an error and was skipped so the rest of the board keeps working.
          </p>
          <p className="mt-2 font-mono text-xs break-all text-amber-200/50">{this.state.error.message}</p>
        </section>
      );
    }
    return this.props.children;
  }
}
```

- [ ] **Step 2: Verify it compiles**

Run: `npx tsc --noEmit`
Expected: no errors

- [ ] **Step 3: Commit**

```bash
git add src/components/PanelBoundary.tsx
git commit -m "feat: add panel error boundary so one bad panel cannot break the draft board"
```

---

### Task 8: Recommendation panel UI and draft page wiring

**Files:**
- Create: `src/components/RecommendationPanel.tsx`
- Modify: `src/app/draft/page.tsx`
- Modify: `src/components/DraftBoard.tsx` (pass-through props only — no logic changes)

**Interfaces:**
- Consumes: `Recommendation`, `buildRecommendations`, `PickClock`, `getPickClock`, `PanelBoundary`
- Produces: `<RecommendationPanel clock recommendations />`

- [ ] **Step 1: Build the panel**

Design goals: the three numbers that drive a decision (score, EV lost, survival) must be readable at arm's length; the urgency label is the primary visual signal; components are visible so the score is auditable.

```tsx
"use client";

import type { Recommendation } from "@/lib/draft/recommend";
import type { PickClock } from "@/lib/draft/pickClock";
import type { UrgencyLabel } from "@/lib/draft/waitValue";

const URGENCY_STYLE: Record<UrgencyLabel, { chip: string; label: string }> = {
  "take-now": { chip: "bg-rose-500/15 text-rose-300 ring-1 ring-rose-500/30", label: "Take now" },
  "toss-up": { chip: "bg-amber-500/15 text-amber-300 ring-1 ring-amber-500/30", label: "Toss-up" },
  "safe-to-wait": { chip: "bg-emerald-500/15 text-emerald-300 ring-1 ring-emerald-500/30", label: "Safe to wait" },
};

export function RecommendationPanel({
  clock,
  recommendations,
}: {
  clock: PickClock;
  recommendations: Recommendation[];
}) {
  if (clock.mySlot === null) {
    return (
      <section className="rounded-xl border border-slate-800 bg-slate-900/80 p-5">
        <h2 className="text-lg font-semibold">Turn-aware board</h2>
        <p className="mt-1 text-sm text-slate-400">
          Select your team above to unlock survival odds and wait-value guidance.
        </p>
      </section>
    );
  }

  return (
    <section className="rounded-xl border border-slate-800 bg-slate-900/80">
      <header className="flex flex-wrap items-baseline justify-between gap-3 border-b border-slate-800 px-5 py-4">
        <div>
          <p className="text-xs font-semibold tracking-[0.18em] text-cyan-300 uppercase">Turn-aware board</p>
          <h2 className="mt-1 text-xl font-bold">
            {clock.isMyPick ? "You're on the clock" : `${clock.picksUntilNextTurn} picks until your turn`}
          </h2>
        </div>
        <p className="text-sm text-slate-400">
          Pick {clock.currentOverallPick} · Round {clock.currentRound} · Slot {clock.mySlot}
          {clock.nextPickNumber !== null && <> · your picks {clock.nextPickNumber}
            {clock.followingPickNumber !== null && `, ${clock.followingPickNumber}`}</>}
        </p>
      </header>

      <ul className="divide-y divide-slate-800">
        {recommendations.map((entry) => {
          const style = URGENCY_STYLE[entry.urgencyLabel];
          return (
            <li key={entry.player.espnId} className="grid grid-cols-[1fr_auto] gap-x-4 gap-y-2 px-5 py-3.5">
              <div className="min-w-0">
                <p className="flex flex-wrap items-center gap-2">
                  <span className="font-medium text-slate-100">{entry.player.fullName}</span>
                  <span className="text-xs text-slate-400">
                    {entry.player.position} · Tier {entry.player.tier}
                  </span>
                  {entry.isLastInTier && (
                    <span className="rounded bg-fuchsia-500/15 px-1.5 py-0.5 text-[10px] font-semibold tracking-wide text-fuchsia-300 uppercase ring-1 ring-fuchsia-500/30">
                      Tier cliff
                    </span>
                  )}
                </p>
                <p className="mt-1 font-mono text-xs text-slate-500">
                  VORP {entry.liveVorp.toFixed(1)}
                  {" · "}need ×{entry.needMultiplier.toFixed(2)}
                  {" · "}urgency {entry.urgency.toFixed(1)}
                </p>
              </div>

              <div className="flex items-center gap-4 text-right">
                <div>
                  <p className="font-mono text-lg leading-none font-semibold text-cyan-300">
                    {entry.pickScore.toFixed(1)}
                  </p>
                  <p className="mt-1 text-[10px] tracking-wide text-slate-500 uppercase">Score</p>
                </div>
                <div className="w-20">
                  <p className="font-mono text-sm leading-none text-slate-200">
                    {Math.round(entry.survivalToNextTurn * 100)}%
                  </p>
                  <p className="mt-1 text-[10px] tracking-wide text-slate-500 uppercase">Survives</p>
                </div>
                <div className="w-24">
                  <p className={`font-mono text-sm leading-none ${entry.evLostByWaiting > 0 ? "text-rose-300" : "text-slate-400"}`}>
                    {entry.evLostByWaiting > 0 ? "−" : ""}{Math.abs(entry.evLostByWaiting).toFixed(1)}
                  </p>
                  <p className="mt-1 text-[10px] tracking-wide text-slate-500 uppercase">If you wait</p>
                </div>
                <span className={`shrink-0 rounded-full px-2.5 py-1 text-[11px] font-semibold ${style.chip}`}>
                  {style.label}
                </span>
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
```

- [ ] **Step 2: Wire into the draft page**

In `src/app/draft/page.tsx`: extend `LeagueResponse` with `pickOrder: number[]`, `rounds: number`, `teamCount: number`; store them in state; compute the clock and recommendations with `useMemo`; render `<PanelBoundary title="Turn-aware board"><RecommendationPanel …/></PanelBoundary>` above `<DraftBoard/>`.

The available-player set must match DraftBoard's (live picks minus do-not-draft). Lift that derivation into the page so both consume the same list.

- [ ] **Step 3: Verify in the browser**

Run: `npm run dev`, open `http://localhost:3000/draft`, select your team.
Expected: panel renders, shows slot 5 for team 11, survival percentages populate, no console errors.

- [ ] **Step 4: Run the full suite**

Run: `npx vitest run && npx tsc --noEmit && npm run lint`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add src/components/RecommendationPanel.tsx src/app/draft/page.tsx src/components/DraftBoard.tsx
git commit -m "feat: add turn-aware recommendation panel to the draft page"
```

---

### Task 9: ESPN league history fetchers

**Files:**
- Create: `src/lib/espn/history.ts`
- Create: `src/lib/espn/seasonPlayers.ts`
- Create: `src/lib/espn/historicalRanks.ts`
- Test: `src/lib/espn/history.test.ts`

**Interfaces:**
- Produces:
```ts
export interface HistoricalPick {
  seasonId: number; memberId: string; teamId: number;
  overallPickNumber: number; roundId: number; playerId: number;
  autoDrafted: boolean; keeper: boolean;
}
export interface HistoricalDraft {
  seasonId: number; teamCount: number; totalPicks: number; rounds: number;
  picks: HistoricalPick[]; memberNames: Record<string, string>;
  teamIdByMemberId: Record<string, number>;
}
export function parseHistoricalDraft(raw: unknown, seasonId: number): HistoricalDraft | null;
export async function getHistoricalDraft(leagueId: string, seasonId: number): Promise<HistoricalDraft | null>;
export async function getAvailableHistory(leagueId: string, seasons: number[]): Promise<HistoricalDraft[]>;

// seasonPlayers.ts
export interface SeasonPlayerInfo { playerId: number; fullName: string; position: Position | null }
export async function getSeasonPlayerIndex(seasonId: number): Promise<Map<number, SeasonPlayerInfo>>;

// historicalRanks.ts
export async function getPreseasonRanks(leagueId: string, seasonId: number, limit?: number): Promise<Map<number, number>>;
```

**Endpoints (all verified):**
- Draft: `GET {BASE}/leagueHistory/{leagueId}?seasonId={yr}&view=mDraftDetail&view=mTeam` — returns an **array**, take `[0]`. 404 when the season does not exist.
- Season players: `GET {BASE}/seasons/{yr}/players?scoringPeriodId=0&view=players_wl` with header `x-fantasy-filter: {"filterActive":{"value":true}}` — returns a flat array of ~2,725 records.
- Preseason ranks: `GET {BASE}/leagueHistory/{leagueId}?seasonId={yr}&view=kona_player_info` with header `x-fantasy-filter: {"players":{"limit":600,"sortDraftRanks":{"sortPriority":100,"sortAsc":true,"value":"PPR"}}}`.

Where `{BASE}` is `https://lm-api-reads.fantasy.espn.com/apis/v3/games/ffl`.

- [ ] **Step 1: Write the failing test for the pure parser**

Only `parseHistoricalDraft` is unit-tested; the fetchers are thin wrappers verified manually in Step 4.

```ts
import { describe, expect, it } from "vitest";
import { parseHistoricalDraft } from "./history";

const RAW = [{
  seasonId: 2025,
  settings: { size: 11 },
  draftDetail: {
    drafted: true,
    picks: [
      { overallPickNumber: 1, roundId: 1, teamId: 11, playerId: 3929630, memberId: "{A}", autoDraftTypeId: 0, keeper: false },
      { overallPickNumber: 2, roundId: 1, teamId: 2, playerId: 4241389, memberId: "{B}", autoDraftTypeId: 1, keeper: false },
    ],
  },
  teams: [
    { id: 11, primaryOwner: "{A}" },
    { id: 2, primaryOwner: "{B}" },
  ],
  members: [
    { id: "{A}", firstName: "Ada", lastName: "L" },
    { id: "{B}", displayName: "ESPNFAN1" },
  ],
}];

describe("parseHistoricalDraft", () => {
  it("extracts picks with owner identity and autodraft flags", () => {
    const draft = parseHistoricalDraft(RAW, 2025)!;
    expect(draft.seasonId).toBe(2025);
    expect(draft.teamCount).toBe(11);
    expect(draft.totalPicks).toBe(2);
    expect(draft.picks[0]).toMatchObject({ memberId: "{A}", autoDrafted: false, playerId: 3929630 });
    expect(draft.picks[1].autoDrafted).toBe(true);
  });

  it("builds display names, preferring real names over ESPN handles", () => {
    const draft = parseHistoricalDraft(RAW, 2025)!;
    expect(draft.memberNames["{A}"]).toBe("Ada L");
    expect(draft.memberNames["{B}"]).toBe("ESPNFAN1");
  });

  it("maps member ids to team ids", () => {
    expect(parseHistoricalDraft(RAW, 2025)!.teamIdByMemberId["{A}"]).toBe(11);
  });

  it("returns null when there is no draft detail", () => {
    expect(parseHistoricalDraft([{ seasonId: 2023 }], 2023)).toBeNull();
  });

  it("returns null for a non-array or empty payload", () => {
    expect(parseHistoricalDraft([], 2023)).toBeNull();
    expect(parseHistoricalDraft(null, 2023)).toBeNull();
  });

  it("derives round count from the highest round id", () => {
    expect(parseHistoricalDraft(RAW, 2025)!.rounds).toBe(1);
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run src/lib/espn/history.test.ts`
Expected: FAIL — cannot resolve `./history`

- [ ] **Step 3: Implement the three modules**

`history.ts` exports `parseHistoricalDraft` (pure, per the tests above), plus `getHistoricalDraft` which fetches the endpoint with the SWID/espn_s2 cookie header, returns `null` on a non-OK response, and passes the body to the parser. `getAvailableHistory` maps over the requested seasons with `Promise.all` and filters out nulls.

`seasonPlayers.ts` fetches the season player list and reduces it to a `Map<number, SeasonPlayerInfo>` keyed by `id`, mapping `defaultPositionId` through the same position map used in `players.ts` (extract that map into a shared export rather than duplicating it).

`historicalRanks.ts` fetches `kona_player_info` for the historical season and returns `Map<playerId, draftRanksByRankType.PPR.rank>`, skipping entries with no rank.

All three must throw only on programmer error — network and shape failures return `null` or an empty map.

- [ ] **Step 4: Verify against the live API**

Run: `npx tsx --env-file=.env.local -e "import('./src/lib/espn/history.ts').then(async m => { const d = await m.getAvailableHistory(process.env.ESPN_LEAGUE_ID, [2025, 2024, 2023]); console.log(d.map(x => ({ season: x.seasonId, teams: x.teamCount, picks: x.totalPicks }))); })"`
Expected: two entries — 2025 (11 teams, 176 picks) and 2024 (8 teams, 128 picks); 2023 absent.

- [ ] **Step 5: Run the suite and commit**

Run: `npx vitest run && npx tsc --noEmit`

```bash
git add src/lib/espn/history.ts src/lib/espn/seasonPlayers.ts src/lib/espn/historicalRanks.ts src/lib/espn/history.test.ts src/lib/espn/players.ts
git commit -m "feat: fetch prior-season drafts, player index, and preseason ranks from ESPN"
```

- [ ] **Step 6: Run the ADP calibration from Task 3**

Run: `npx tsx --env-file=.env.local scripts/calibrate-adp-sigma.ts`

Paste the printed `ADP_SIGMA_INTERCEPT` and `ADP_SIGMA_SLOPE` into `src/lib/draft/survival.ts`, re-run `npx vitest run`, and commit:

```bash
git add src/lib/draft/survival.ts
git commit -m "chore: calibrate ADP dispersion from the league's 2024-2025 drafts"
```

---

### Task 10: Manager tendency profiling

**Files:**
- Create: `src/lib/history/managerProfile.ts`
- Test: `src/lib/history/managerProfile.test.ts`

**Interfaces:**
- Consumes: `HistoricalDraft`, `HistoricalPick` (Task 9), `Position`
- Produces:
```ts
export type RoundBucket = "1-3" | "4-6" | "7-10" | "11+";
export interface ManagerProfile {
  memberId: string;
  displayName: string;
  currentTeamId: number | null;
  sampleSize: number;
  seasons: number[];
  confidence: "none" | "low" | "moderate";
  positionShareByBucket: Record<RoundBucket, Partial<Record<Position, number>>>;
  firstRoundByPosition: Partial<Record<Position, number>>;
  rbShareThroughRound6: number;
  reachIndex: number;
  usesLeaguePrior: boolean;
}
export const SHRINKAGE_K = 16;
export function roundBucket(roundId: number): RoundBucket;
export function shrink(value: number, leagueMean: number, n: number, k?: number): number;
export function buildManagerProfiles(args: {
  drafts: HistoricalDraft[];
  positionByPlayerId: Map<number, Position | null>;
  ranksBySeason: Map<number, Map<number, number>>;
  currentMembers: Array<{ memberId: string; displayName: string; teamId: number | null }>;
}): ManagerProfile[];
```

- [ ] **Step 1: Write the failing test**

```ts
import { describe, expect, it } from "vitest";
import { buildManagerProfiles, roundBucket, shrink, SHRINKAGE_K } from "./managerProfile";
import type { HistoricalDraft } from "@/lib/espn/history";
import type { Position } from "@/types/player";

describe("roundBucket", () => {
  it("buckets rounds", () => {
    expect(roundBucket(1)).toBe("1-3");
    expect(roundBucket(3)).toBe("1-3");
    expect(roundBucket(4)).toBe("4-6");
    expect(roundBucket(7)).toBe("7-10");
    expect(roundBucket(11)).toBe("11+");
    expect(roundBucket(16)).toBe("11+");
  });
});

describe("shrink", () => {
  it("returns the league mean with no observations", () => {
    expect(shrink(1, 0, 0)).toBe(0);
  });
  it("approaches the observed value as n grows", () => {
    const few = shrink(1, 0, 4);
    const many = shrink(1, 0, 200);
    expect(many).toBeGreaterThan(few);
    expect(many).toBeLessThanOrEqual(1);
  });
  it("weights exactly n/(n+k)", () => {
    expect(shrink(1, 0, SHRINKAGE_K)).toBeCloseTo(0.5, 6);
  });
});

function draft(seasonId: number, teamCount: number, picks: HistoricalDraft["picks"]): HistoricalDraft {
  return {
    seasonId, teamCount, totalPicks: picks.length,
    rounds: Math.max(...picks.map((p) => p.roundId)),
    picks, memberNames: { "{A}": "Ada", "{B}": "Bo" },
    teamIdByMemberId: { "{A}": 1, "{B}": 2 },
  };
}

function pick(memberId: string, overall: number, round: number, playerId: number, autoDrafted = false) {
  return { seasonId: 2025, memberId, teamId: 1, overallPickNumber: overall, roundId: round, playerId, autoDrafted, keeper: false };
}

describe("buildManagerProfiles", () => {
  const positions = new Map<number, Position | null>([
    [1, "RB"], [2, "RB"], [3, "WR"], [4, "QB"], [5, "TE"], [6, "WR"],
  ]);
  const ranks = new Map([[2025, new Map([[1, 1], [2, 5], [3, 3], [4, 40], [5, 20], [6, 8]])]]);

  const drafts = [draft(2025, 12, [
    pick("{A}", 1, 1, 1), pick("{A}", 24, 2, 3), pick("{A}", 25, 3, 4),
    pick("{B}", 2, 1, 2), pick("{B}", 23, 2, 5), pick("{B}", 26, 3, 6),
  ])];

  const currentMembers = [
    { memberId: "{A}", displayName: "Ada", teamId: 1 },
    { memberId: "{B}", displayName: "Bo", teamId: 2 },
    { memberId: "{C}", displayName: "Cy", teamId: 3 },
  ];

  it("profiles one entry per current member", () => {
    const profiles = buildManagerProfiles({ drafts, positionByPlayerId: positions, ranksBySeason: ranks, currentMembers });
    expect(profiles.map((p) => p.memberId).sort()).toEqual(["{A}", "{B}", "{C}"]);
  });

  it("flags a member with no history as using the league prior", () => {
    const profiles = buildManagerProfiles({ drafts, positionByPlayerId: positions, ranksBySeason: ranks, currentMembers });
    const cy = profiles.find((p) => p.memberId === "{C}")!;
    expect(cy.usesLeaguePrior).toBe(true);
    expect(cy.sampleSize).toBe(0);
    expect(cy.confidence).toBe("none");
  });

  it("records the first round each position was taken", () => {
    const profiles = buildManagerProfiles({ drafts, positionByPlayerId: positions, ranksBySeason: ranks, currentMembers });
    const ada = profiles.find((p) => p.memberId === "{A}")!;
    expect(ada.firstRoundByPosition.RB).toBe(1);
    expect(ada.firstRoundByPosition.QB).toBe(3);
    expect(ada.firstRoundByPosition.TE).toBeUndefined();
  });

  it("excludes autodrafted picks from the sample", () => {
    const withAuto = [draft(2025, 12, [pick("{A}", 1, 1, 1), pick("{A}", 2, 1, 3, true)])];
    const profiles = buildManagerProfiles({ drafts: withAuto, positionByPlayerId: positions, ranksBySeason: ranks, currentMembers });
    expect(profiles.find((p) => p.memberId === "{A}")!.sampleSize).toBe(1);
  });

  it("computes a positive reach index for a manager who picks ahead of rank", () => {
    // Player 4 is ranked 40 but taken at overall 25 → a reach.
    const profiles = buildManagerProfiles({ drafts, positionByPlayerId: positions, ranksBySeason: ranks, currentMembers });
    expect(profiles.find((p) => p.memberId === "{A}")!.reachIndex).toBeGreaterThan(0);
  });

  it("keeps position shares within a bucket summing to about 1", () => {
    const profiles = buildManagerProfiles({ drafts, positionByPlayerId: positions, ranksBySeason: ranks, currentMembers });
    const shares = profiles.find((p) => p.memberId === "{A}")!.positionShareByBucket["1-3"];
    const total = Object.values(shares).reduce((a, b) => a + (b ?? 0), 0);
    expect(total).toBeCloseTo(1, 2);
  });

  it("does not throw on an empty draft list", () => {
    const profiles = buildManagerProfiles({ drafts: [], positionByPlayerId: positions, ranksBySeason: new Map(), currentMembers });
    expect(profiles).toHaveLength(3);
    expect(profiles.every((p) => p.usesLeaguePrior)).toBe(true);
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run src/lib/history/managerProfile.test.ts`
Expected: FAIL — cannot resolve `./managerProfile`

- [ ] **Step 3: Implement**

Key rules, all required by the spec:
- Skip picks where `autoDrafted` is true or the position cannot be resolved.
- Reach for one pick = `expectedPick − actualPick`, both on a **12-team scale**:
  `expectedPick = rank`, `actualPick = overallPickNumber × (12 / draft.teamCount)`.
  Positive means the manager took the player earlier than rank implied.
- `reachIndex` = shrunk mean reach across the manager's picks.
- `positionShareByBucket` = per bucket, count of each position ÷ bucket total, each share shrunk toward the league-wide share for that bucket.
- `rbShareThroughRound6` = RB ÷ (RB + WR) over rounds 1–6, shrunk toward the league mean.
- `confidence`: `"none"` for n = 0, `"low"` for n < 20, `"moderate"` otherwise. Never higher — two drafts do not support "high".
- Members with n = 0 get `usesLeaguePrior: true` and every statistic set to the league mean.

- [ ] **Step 4: Run tests**

Run: `npx vitest run && npx tsc --noEmit`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add src/lib/history/managerProfile.ts src/lib/history/managerProfile.test.ts
git commit -m "feat: profile manager draft tendencies with shrinkage toward league mean"
```

---

### Task 11: History API route

**Files:**
- Create: `src/app/api/history/route.ts`

**Interfaces:**
- Produces: `GET /api/history` → `{ profiles: ManagerProfile[]; seasons: number[]; leagueMeans: {...} }`, or `{ error }` with status 500.

- [ ] **Step 1: Implement**

Mirror the existing route style in `src/app/api/players/route.ts`: read `ESPN_LEAGUE_ID` / `ESPN_SEASON_ID`, return a 500 with the same guidance message when absent.

Then: probe seasons `[seasonId-1, seasonId-2, seasonId-3]` via `getAvailableHistory`; build a merged `positionByPlayerId` from `getSeasonPlayerIndex` for each available season; build `ranksBySeason` from `getPreseasonRanks`; read current members from `getLeagueSettings` plus the current-season members payload; call `buildManagerProfiles`.

Historical data never changes, so cache it: `export const revalidate = 3600;`

- [ ] **Step 2: Verify**

Run: `npm run dev`, then `curl -s localhost:3000/api/history | head -c 800`
Expected: 13 profiles, `seasons: [2025, 2024]`, exactly one profile with `usesLeaguePrior: true`.

- [ ] **Step 3: Commit**

```bash
git add src/app/api/history/route.ts
git commit -m "feat: serve manager tendency profiles from prior league drafts"
```

---

### Task 12: Opponents page

**Files:**
- Create: `src/app/opponents/page.tsx`
- Create: `src/components/ManagerProfileCard.tsx`
- Modify: `src/components/NavBar.tsx`

**Interfaces:**
- Consumes: `GET /api/history`, `ManagerProfile`, `PanelBoundary`

- [ ] **Step 1: Build the card**

Every card leads with its sample size and confidence — the spec requires that uncertainty be visible, not buried. Include:
- Header: manager name, current team, `n picks across N drafts`, confidence chip.
- Position-mix bar per round bucket (a stacked horizontal bar, one segment per position, labelled with percentages).
- First-taken round per position (QB / RB / WR / TE / DST / K).
- RB share through round 6 as a two-sided RB↔WR bar.
- Reach index with a plain-language reading: "reaches ~N picks early" / "waits ~N picks" / "drafts near rank".
- Managers with `usesLeaguePrior` show a clear "No prior drafts — showing league average" banner instead of implying real data.

- [ ] **Step 2: Build the page**

Client component fetching `/api/history` on mount, with loading and error states matching `/draft`'s conventions. Sort cards by current draft slot when available so they read in draft order. Wrap the grid in `<PanelBoundary title="Opponent profiles">`.

Include a prominent caveat at the top: profiles are built from 2 drafts (2025, 2024), league size changed across those years, and all rates are shrunk toward the league mean.

- [ ] **Step 3: Add the nav link**

Add `/opponents` labelled "Opponents" to `NavBar.tsx`, following the existing link pattern.

- [ ] **Step 4: Verify**

Run: `npm run dev`, open `http://localhost:3000/opponents`.
Expected: 13 cards, sample sizes between 0 and ~32, one league-prior card, no console errors.

- [ ] **Step 5: Run the full suite**

Run: `npx vitest run && npx tsc --noEmit && npm run lint`
Expected: PASS

- [ ] **Step 6: Commit**

```bash
git add src/app/opponents/page.tsx src/components/ManagerProfileCard.tsx src/components/NavBar.tsx
git commit -m "feat: add opponent tendency page with per-manager draft profiles"
```

---

### Task 13: Draft-page layout pass

**Files:**
- Modify: `src/app/draft/page.tsx`
- Modify: `src/components/DraftBoard.tsx` (presentation only)

**Interfaces:** none — presentational changes only.

- [ ] **Step 1: Restructure the page**

The current page stacks nine panels in one column at `max-w-5xl`, which buries the recommendation panel below the fold during a draft. Changes:
- Widen to `max-w-7xl`.
- Sticky header strip showing pick number, round, and picks-until-your-turn — visible while scrolling.
- Two-column grid at `lg:`: recommendations and best-available on the left (primary), roster / scarcity / alerts / opponent tracker / grades on the right rail.
- Keep the single-column stack below `lg`.

Do not change any computation in `DraftBoard.tsx` — only markup and class names.

- [ ] **Step 2: Verify nothing regressed**

Run: `npx vitest run && npx tsc --noEmit && npm run lint`, then load `/draft` and confirm every pre-existing panel still renders and manual mark-drafted still works.

- [ ] **Step 3: Commit**

```bash
git add src/app/draft/page.tsx src/components/DraftBoard.tsx
git commit -m "refactor: restructure draft page layout around the turn-aware board"
```

---

### Task 14: End-to-end verification

**Files:** none

- [ ] **Step 1: Full check**

Run: `npx vitest run && npx tsc --noEmit && npm run lint && npm run build`
Expected: all pass, build succeeds.

- [ ] **Step 2: Live smoke test**

With `npm run dev`:
1. `/` still loads with tiers, edge, and watchlist intact.
2. `/draft` — select your team; confirm slot 5, picks 5/20/29, survival percentages that fall as picks advance, and take-now/safe-to-wait labels that differ across players.
3. `/opponents` — 13 cards render with visible sample sizes.
4. Temporarily throw inside `RecommendationPanel` and confirm `PanelBoundary` catches it and the rest of `/draft` survives. Revert.

- [ ] **Step 3: Update the README**

Document the three new capabilities and the `/opponents` route under Features, and note the two-draft sample-size limitation.

- [ ] **Step 4: Commit**

```bash
git add README.md
git commit -m "docs: document turn-aware board and opponent profiles"
```

---

## Self-Review

**Spec coverage:**
- Turn-aware recommendations → Tasks 2, 3, 6, 8
- Live availability-aware VORP → Task 4
- Take-now/wait + EV lost → Tasks 5, 6, 8
- Opponent tendencies → Tasks 9, 10, 11, 12
- Reach vs preseason rank (not 2025 ADP) → Tasks 9, 10
- Draft-percentile normalization → Task 10, Step 3
- Shrinkage `n/(n+16)` → Task 10
- Autodraft exclusion → Tasks 9, 10
- Additive/error-bounded panels → Tasks 7, 8, 12, 14
- Offline σ calibration → Tasks 3, 9 Step 6

**Type consistency:** `PickClock`, `RemainingDemand`, `Recommendation`, `UrgencyLabel`, `HistoricalDraft`, `ManagerProfile` are each defined once and referenced with matching field names throughout. `computeLiveVorp` returns `Map<number, number>` keyed by `espnId` in both its definition and its consumer in Task 6.

**Known ordering dependency:** Task 3's calibration constants are placeholders until Task 9 Step 6 runs the script. The survival tests assert only monotonicity and bounds, so they pass with either the placeholder or the fitted values.
