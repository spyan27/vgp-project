import { describe, expect, it } from "vitest";
import { confidenceGap, scoreStandard, startLevelFor } from "@/lib/engine/baseline";

describe("baseline rules", () => {
  it("R-BASE-01: a baseline score of 8 or higher starts at Applied; otherwise Foundations", () => {
    expect(startLevelFor(10)).toBe(1);
    expect(startLevelFor(8)).toBe(1);
    expect(startLevelFor(7)).toBe(0);
    expect(startLevelFor(0)).toBe(0);
  });

  it("R-BASE-01: confidence gap = confidence × 2 − baseline score", () => {
    expect(confidenceGap(4, 5)).toBe(3);
    expect(confidenceGap(2, 10)).toBe(-6);
  });

  it("R-SCORE-01: standard items score from the key only", () => {
    const item = { best: "a", options: [{ id: "a", pts: 10 }, { id: "b", pts: 4 }, { id: "c", pts: 9 }] };
    expect(scoreStandard(item, "a")).toBe(10);
    expect(scoreStandard(item, "b")).toBe(4);
    // A non-keyed option is held at 7, so it can never start a skill at Applied (R-BASE-01).
    expect(scoreStandard(item, "c")).toBe(7);
    expect(() => scoreStandard(item, "z")).toThrow();
  });
});
