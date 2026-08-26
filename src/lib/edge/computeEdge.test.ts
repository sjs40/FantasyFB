import { describe, expect, it } from "vitest";
import { computeEdge } from "./computeEdge";

describe("computeEdge", () => {
  it("returns positive edge when ESPN ranks the player worse than consensus (value)", () => {
    expect(computeEdge(50, 30)).toBe(20);
  });

  it("returns negative edge when ESPN ranks the player better than consensus (reach risk)", () => {
    expect(computeEdge(10, 25)).toBe(-15);
  });

  it("returns null when there is no consensus rank to compare against", () => {
    expect(computeEdge(10, null)).toBeNull();
  });
});
