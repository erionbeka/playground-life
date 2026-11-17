import { describe, expect, it } from "vitest";
import { sumKnownValues } from "@/lib/knownMetrics";

describe("sumKnownValues", () => {
  it("returns unknown when no measurements were recorded", () => {
    expect(sumKnownValues([null, undefined, null])).toBeNull();
    expect(sumKnownValues([])).toBeNull();
  });

  it("preserves a recorded zero as a real measurement", () => {
    expect(sumKnownValues([0, null, undefined])).toBe(0);
  });

  it("sums recorded values while ignoring missing or non-finite values", () => {
    expect(sumKnownValues([2, null, 3, undefined, Number.NaN, Number.POSITIVE_INFINITY])).toBe(5);
  });
});
