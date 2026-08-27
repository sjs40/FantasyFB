import type { HistoricalDraft, HistoricalPick } from "@/lib/espn/history";
import type { Position } from "@/types/player";

export type RoundBucket = "1-3" | "4-6" | "7-10" | "11+";
export type Confidence = "none" | "low" | "moderate";

export const ROUND_BUCKETS: RoundBucket[] = ["1-3", "4-6", "7-10", "11+"];

/**
 * Shrinkage strength. With two drafts a manager has at most ~32 picks, so raw
 * per-manager rates are mostly noise. A manager needs SHRINKAGE_K observations
 * before their own tendency outweighs the league's.
 */
export const SHRINKAGE_K = 16;

/**
 * Reach is only measured on picks inside the draftable universe.
 *
 * Rank tracks pick number in the early rounds, but by round 12 a manager is
 * taking rank-250 players at pick 140 — which scores as a colossal "reach" for
 * everyone. Capping the rank keeps the measure comparable between managers
 * instead of just counting who took more late-round fliers.
 */
const MAX_REACH_RANK = 192;

const POSITIONS: Position[] = ["QB", "RB", "WR", "TE", "DST", "K"];

export interface CurrentMember {
  memberId: string;
  displayName: string;
  teamId: number | null;
}

export interface ManagerProfile {
  memberId: string;
  displayName: string;
  currentTeamId: number | null;
  /** Non-autodrafted picks with a resolvable position. */
  sampleSize: number;
  seasons: number[];
  confidence: Confidence;
  positionShareByBucket: Record<RoundBucket, Partial<Record<Position, number>>>;
  firstRoundByPosition: Partial<Record<Position, number>>;
  /** RB share of RB+WR picks through round 6, shrunk toward the league mean. */
  rbShareThroughRound6: number;
  /**
   * Picks earlier than the league average, relative to preseason rank.
   * Positive means this manager reaches more than their leaguemates; 0 is
   * exactly league-average. Absolute reach is not reported because it carries
   * a large draft-wide bias that says nothing about any individual.
   */
  reachIndex: number;
  usesLeaguePrior: boolean;
}

export function roundBucket(roundId: number): RoundBucket {
  if (roundId <= 3) return "1-3";
  if (roundId <= 6) return "4-6";
  if (roundId <= 10) return "7-10";
  return "11+";
}

/** Pulls a small-sample estimate toward the league mean by weight n/(n+k). */
export function shrink(
  value: number,
  leagueMean: number,
  n: number,
  k: number = SHRINKAGE_K,
): number {
  if (n <= 0) return leagueMean;
  const weight = n / (n + k);
  return weight * value + (1 - weight) * leagueMean;
}

interface UsablePick extends HistoricalPick {
  position: Position;
  rank: number | null;
}

function confidenceFor(sampleSize: number): Confidence {
  if (sampleSize === 0) return "none";
  // Two drafts never supports better than "moderate" — see the design doc.
  return sampleSize < 20 ? "low" : "moderate";
}

function shareOf(counts: Partial<Record<Position, number>>, total: number) {
  const shares: Partial<Record<Position, number>> = {};
  if (total <= 0) return shares;
  for (const position of POSITIONS) {
    const count = counts[position] ?? 0;
    if (count > 0) shares[position] = count / total;
  }
  return shares;
}

export function buildManagerProfiles({
  drafts,
  positionByPlayerId,
  ranksBySeason,
  currentMembers,
}: {
  drafts: HistoricalDraft[];
  positionByPlayerId: Map<number, Position | null>;
  ranksBySeason: Map<number, Map<number, number>>;
  currentMembers: CurrentMember[];
}): ManagerProfile[] {
  // Autodrafted picks reflect ESPN's algorithm, not the manager, and a pick we
  // cannot position is not a tendency observation.
  const usableByMember = new Map<string, UsablePick[]>();

  for (const draft of drafts) {
    const ranks = ranksBySeason.get(draft.seasonId);
    for (const pick of draft.picks) {
      if (pick.autoDrafted) continue;
      const position = positionByPlayerId.get(pick.playerId);
      if (!position) continue;
      const list = usableByMember.get(pick.memberId) ?? [];
      list.push({ ...pick, position, rank: ranks?.get(pick.playerId) ?? null });
      usableByMember.set(pick.memberId, list);
    }
  }

  const allPicks = [...usableByMember.values()].flat();

  // League-wide baselines that individual profiles are shrunk toward.
  const leagueShareByBucket = {} as Record<RoundBucket, Partial<Record<Position, number>>>;
  for (const bucket of ROUND_BUCKETS) {
    const inBucket = allPicks.filter((pick) => roundBucket(pick.roundId) === bucket);
    const counts: Partial<Record<Position, number>> = {};
    for (const pick of inBucket) {
      counts[pick.position] = (counts[pick.position] ?? 0) + 1;
    }
    leagueShareByBucket[bucket] = shareOf(counts, inBucket.length);
  }

  const earlyPicks = allPicks.filter((pick) => pick.roundId <= 6);
  const leagueRb = earlyPicks.filter((pick) => pick.position === "RB").length;
  const leagueRbWr =
    leagueRb + earlyPicks.filter((pick) => pick.position === "WR").length;
  const leagueRbShare = leagueRbWr > 0 ? leagueRb / leagueRbWr : 0.5;

  const isReachMeasurable = (pick: UsablePick) =>
    pick.rank !== null && pick.rank <= MAX_REACH_RANK;
  const rawReach = (pick: UsablePick) => pick.rank! - pick.overallPickNumber;

  const rankedPicks = allPicks.filter(isReachMeasurable);
  const leagueReach =
    rankedPicks.length > 0
      ? rankedPicks.reduce((total, pick) => total + rawReach(pick), 0) /
        rankedPicks.length
      : 0;

  const leagueFirstRound: Partial<Record<Position, number>> = {};
  for (const position of POSITIONS) {
    const rounds: number[] = [];
    for (const picks of usableByMember.values()) {
      const first = picks
        .filter((pick) => pick.position === position)
        .reduce(
          (min, pick) => Math.min(min, pick.roundId),
          Number.POSITIVE_INFINITY,
        );
      if (Number.isFinite(first)) rounds.push(first);
    }
    if (rounds.length > 0) {
      leagueFirstRound[position] =
        rounds.reduce((a, b) => a + b, 0) / rounds.length;
    }
  }

  const profiles = currentMembers.map((member): ManagerProfile => {
    const picks = usableByMember.get(member.memberId) ?? [];
    const sampleSize = picks.length;

    if (sampleSize === 0) {
      return {
        memberId: member.memberId,
        displayName: member.displayName,
        currentTeamId: member.teamId,
        sampleSize: 0,
        seasons: [],
        confidence: "none",
        positionShareByBucket: { ...leagueShareByBucket },
        firstRoundByPosition: { ...leagueFirstRound },
        rbShareThroughRound6: leagueRbShare,
        // Relative to the league, an unknown manager is league-average.
        reachIndex: 0,
        usesLeaguePrior: true,
      };
    }

    const positionShareByBucket = {} as Record<
      RoundBucket,
      Partial<Record<Position, number>>
    >;
    for (const bucket of ROUND_BUCKETS) {
      const inBucket = picks.filter((pick) => roundBucket(pick.roundId) === bucket);
      const counts: Partial<Record<Position, number>> = {};
      for (const pick of inBucket) {
        counts[pick.position] = (counts[pick.position] ?? 0) + 1;
      }
      const observed = shareOf(counts, inBucket.length);

      const shrunk: Partial<Record<Position, number>> = {};
      let total = 0;
      for (const position of POSITIONS) {
        const leagueShare = leagueShareByBucket[bucket][position] ?? 0;
        const value = shrink(observed[position] ?? 0, leagueShare, inBucket.length);
        if (value > 0) {
          shrunk[position] = value;
          total += value;
        }
      }
      // Renormalize so a bucket's shares still read as a share of 100%.
      if (total > 0) {
        for (const position of POSITIONS) {
          if (shrunk[position] !== undefined) shrunk[position]! /= total;
        }
      }
      positionShareByBucket[bucket] = shrunk;
    }

    const firstRoundByPosition: Partial<Record<Position, number>> = {};
    for (const position of POSITIONS) {
      const first = picks
        .filter((pick) => pick.position === position)
        .reduce((min, pick) => Math.min(min, pick.roundId), Number.POSITIVE_INFINITY);
      if (Number.isFinite(first)) firstRoundByPosition[position] = first;
    }

    const early = picks.filter((pick) => pick.roundId <= 6);
    const rb = early.filter((pick) => pick.position === "RB").length;
    const rbWr = rb + early.filter((pick) => pick.position === "WR").length;
    const rbShareThroughRound6 = shrink(
      rbWr > 0 ? rb / rbWr : leagueRbShare,
      leagueRbShare,
      rbWr,
    );

    const ranked = picks.filter(isReachMeasurable);
    const observedReach =
      ranked.length > 0
        ? ranked.reduce((total, pick) => total + rawReach(pick), 0) / ranked.length
        : leagueReach;

    return {
      memberId: member.memberId,
      displayName: member.displayName,
      currentTeamId: member.teamId,
      sampleSize,
      seasons: [...new Set(picks.map((pick) => pick.seasonId))].sort(),
      confidence: confidenceFor(sampleSize),
      positionShareByBucket,
      firstRoundByPosition,
      rbShareThroughRound6,
      // Centred on the league so the number reads as "vs. your leaguemates".
      reachIndex: shrink(observedReach, leagueReach, ranked.length) - leagueReach,
      usesLeaguePrior: false,
    };
  });

  return profiles.sort(
    (a, b) => (a.currentTeamId ?? 999) - (b.currentTeamId ?? 999),
  );
}
