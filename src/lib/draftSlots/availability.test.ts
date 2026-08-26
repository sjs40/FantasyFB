import { describe, expect, it } from "vitest";
import { estimateAvailability } from "./availability";

describe("estimateAvailability", () => {
  it("returns likely-available when rank is well beyond the pick number", () => {
    expect(estimateAvailability(50, 20)).toBe("likely-available");
  });

  it("returns likely-gone when rank is well before the pick number", () => {
    expect(estimateAvailability(5, 20)).toBe("likely-gone");
  });

  it("returns toss-up within the buffer window", () => {
    expect(estimateAvailability(22, 20)).toBe("toss-up");
    expect(estimateAvailability(18, 20)).toBe("toss-up");
  });
});
