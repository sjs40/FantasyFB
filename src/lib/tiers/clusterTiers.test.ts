import { describe, expect, it } from "vitest";
import { assignTiers } from "./clusterTiers";

describe("assignTiers", () => {
  it("keeps players in the same tier when point drops are small", () => {
    const players = [
      { key: "a", projectedPoints: 300 },
      { key: "b", projectedPoints: 295 },
      { key: "c", projectedPoints: 290 },
    ];

    const tiers = assignTiers(players);
    expect(tiers.get("a")).toBe(1);
    expect(tiers.get("b")).toBe(1);
    expect(tiers.get("c")).toBe(1);
  });

  it("starts a new tier after a large relative point drop", () => {
    const players = [
      { key: "a", projectedPoints: 300 },
      { key: "b", projectedPoints: 290 },
      { key: "c", projectedPoints: 200 },
      { key: "d", projectedPoints: 195 },
    ];

    const tiers = assignTiers(players);
    expect(tiers.get("a")).toBe(1);
    expect(tiers.get("b")).toBe(1);
    expect(tiers.get("c")).toBe(2);
    expect(tiers.get("d")).toBe(2);
  });

  it("handles a single player", () => {
    const tiers = assignTiers([{ key: "a", projectedPoints: 100 }]);
    expect(tiers.get("a")).toBe(1);
  });

  it("handles an empty list", () => {
    const tiers = assignTiers([]);
    expect(tiers.size).toBe(0);
  });
});
