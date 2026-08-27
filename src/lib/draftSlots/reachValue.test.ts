import { describe, expect, it } from "vitest";
import { classifyPickValue } from "./reachValue";

describe("classifyPickValue", () => {
  it("classifies picks by rank relative to the current pick", () => {
    expect(classifyPickValue(5, 30)).toBe("steal");
    expect(classifyPickValue(15, 30)).toBe("value");
    expect(classifyPickValue(25, 30)).toBe("fair");
    expect(classifyPickValue(50, 30)).toBe("reach");
  });
});
