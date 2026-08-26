import { describe, expect, it } from "vitest";
import { getSnakePickNumbers } from "./snakeOrder";

describe("getSnakePickNumbers", () => {
  it("computes overall pick numbers for a slot across alternating rounds", () => {
    expect(getSnakePickNumbers(1, 12, 3)).toEqual([1, 24, 25]);
  });

  it("computes correctly for a middle slot", () => {
    expect(getSnakePickNumbers(6, 12, 3)).toEqual([6, 19, 30]);
  });

  it("computes correctly for the last slot", () => {
    expect(getSnakePickNumbers(12, 12, 3)).toEqual([12, 13, 36]);
  });
});
