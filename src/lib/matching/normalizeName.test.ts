import { describe, expect, it } from "vitest";
import { normalizePlayerKey } from "./normalizeName";

describe("normalizePlayerKey", () => {
  it("lowercases and strips punctuation/suffixes", () => {
    expect(normalizePlayerKey("A.J. Brown", "WR", "PHI")).toBe("aj brown|wr");
    expect(normalizePlayerKey("Michael Pittman Jr.", "WR", "IND")).toBe(
      "michael pittman|wr",
    );
    expect(normalizePlayerKey("Kenneth Walker III", "RB", "SEA")).toBe(
      "kenneth walker|rb",
    );
  });

  it("normalizes defense/special teams naming to city name", () => {
    expect(normalizePlayerKey("San Francisco 49ers", "DST", "SF")).toBe(
      "san francisco|dst",
    );
    expect(normalizePlayerKey("49ers D/ST", "DST", "SF")).toBe(
      "san francisco|dst",
    );
  });

  it("treats equivalent names as equal keys regardless of source formatting", () => {
    const a = normalizePlayerKey("Patrick Mahomes II", "QB", "KC");
    const b = normalizePlayerKey("Patrick Mahomes", "QB", "KC");
    expect(a).toBe(b);
  });
});
