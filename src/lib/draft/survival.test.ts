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
    expect(adpSigma(Number.NaN)).toBeGreaterThan(0);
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

  it("gives a faller a plausible mid-range chance rather than 0 or 1", () => {
    // ADP 10, still on the board at pick 40, asked about pick 45.
    const value = survivalProbability({ adp: 10, targetPick: 45, currentPick: 40 });
    expect(value).toBeGreaterThan(0.1);
    expect(value).toBeLessThan(0.9);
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

  it("gives an early-ADP player almost no chance of lasting many rounds", () => {
    expect(survivalProbability({ adp: 3, targetPick: 60, currentPick: 2 })).toBeLessThan(0.05);
  });

  it("gives a late-ADP player a strong chance of lasting one turn", () => {
    expect(survivalProbability({ adp: 150, targetPick: 30, currentPick: 20 })).toBeGreaterThan(0.9);
  });
});
