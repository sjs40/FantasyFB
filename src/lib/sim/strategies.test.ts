import { describe, expect, it } from "vitest";
import {
  getStrategy,
  isPositionAllowed,
  positionLimits,
  STRATEGIES,
} from "./strategies";
import type { SimPlayer } from "./types";
import type { Position } from "@/types/player";

function p(position: Position): SimPlayer {
  return {
    espnId: Math.random(),
    fullName: position,
    position,
    projectedPoints: 100,
    adp: 1,
    tier: 1,
  };
}

describe("positionLimits", () => {
  it("allows only one quarterback and tight end over a short horizon", () => {
    const limits = positionLimits(10);
    expect(limits.QB).toBe(1);
    expect(limits.TE).toBe(1);
  });

  it("allows a backup once the draft is deep enough to afford one", () => {
    const limits = positionLimits(16);
    expect(limits.QB).toBe(2);
    expect(limits.TE).toBe(2);
  });

  it("keeps defenses and kickers off the board over a short horizon", () => {
    const limits = positionLimits(10);
    expect(limits.DST).toBe(0);
    expect(limits.K).toBe(0);
  });

  it("permits a defense and kicker in a full-length draft", () => {
    const limits = positionLimits(16);
    expect(limits.DST).toBe(1);
    expect(limits.K).toBe(1);
  });

  it("leaves running backs and receivers uncapped", () => {
    const limits = positionLimits(10);
    expect(limits.RB).toBeUndefined();
    expect(limits.WR).toBeUndefined();
  });
});

describe("isPositionAllowed", () => {
  const limits = positionLimits(10);

  it("blocks a second quarterback over a short horizon", () => {
    expect(isPositionAllowed([], "QB", limits)).toBe(true);
    expect(isPositionAllowed([p("QB")], "QB", limits)).toBe(false);
  });

  it("never blocks a receiver", () => {
    const many = Array.from({ length: 9 }, () => p("WR"));
    expect(isPositionAllowed(many, "WR", limits)).toBe(true);
  });
});

describe("STRATEGIES", () => {
  it("exposes five distinct strategies with unique ids", () => {
    expect(STRATEGIES).toHaveLength(5);
    expect(new Set(STRATEGIES.map((s) => s.id)).size).toBe(5);
  });

  it("gives every strategy a label and description", () => {
    for (const strategy of STRATEGIES) {
      expect(strategy.label.length).toBeGreaterThan(0);
      expect(strategy.description.length).toBeGreaterThan(0);
    }
  });

  it("throws on an unknown id", () => {
    // @ts-expect-error deliberately invalid
    expect(() => getStrategy("nonsense")).toThrow();
  });

  it("leaves best-available unconstrained in every round", () => {
    const strategy = getStrategy("best-available");
    for (let round = 1; round <= 10; round += 1) {
      expect(strategy.preferences(round, [])).toEqual([]);
    }
  });

  it("opens zero RB up from round 5", () => {
    const strategy = getStrategy("zero-rb");
    expect(strategy.preferences(4, [])).not.toEqual([]);
    expect(strategy.preferences(5, [])).toEqual([]);
  });
});
