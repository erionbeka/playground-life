import { describe, expect, it } from "vitest";
import { filterEvidenceSignals } from "@/lib/therapistEvidence";

const signals = [
  { id: "a", insight: { kind: "independence" as const } },
  { id: "b", insight: { kind: "latency" as const } },
  { id: "c", insight: { kind: "independence" as const } },
];

describe("therapist session evidence filters", () => {
  it("shows every signal in its original order when All is selected", () => {
    expect(filterEvidenceSignals(signals, "all").map((signal) => signal.id)).toEqual(["a", "b", "c"]);
  });

  it("filters by insight kind without changing evidence identity or order", () => {
    expect(filterEvidenceSignals(signals, "independence").map((signal) => signal.id)).toEqual(["a", "c"]);
    expect(filterEvidenceSignals(signals, "latency").map((signal) => signal.id)).toEqual(["b"]);
  });

  it("returns an empty list when no signal matches", () => {
    expect(filterEvidenceSignals(signals, "trend")).toEqual([]);
  });
});
