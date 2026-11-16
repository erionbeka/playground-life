import { describe, expect, it, vi } from "vitest";
import {
  createSessionRecorder,
  isValidMatchingReplayBoard,
  isValidActivityReplaySnapshot,
  validMatchingReplayIndexes,
  independenceRate,
  longStallCount,
  maxPerseverationRun,
  median,
  medianCorrectLatency,
  sideBiasIndex,
  summarizeTrace,
  trendInsight,
  type TrialRecord,
} from "@/lib/gameAnalytics";

function makeTrial(overrides: Partial<TrialRecord> = {}): TrialRecord {
  return {
    at: 0,
    stimulus: "stim",
    correct: true,
    latencyMs: 1000,
    positionIndex: 1,
    choiceCount: 3,
    prompted: false,
    ...overrides,
  };
}

describe("game analytics", () => {
  it("computes independence rate as unprompted-correct share of all trials", () => {
    const trials = [
      makeTrial({ correct: true, prompted: false }),
      makeTrial({ correct: true, prompted: true }),
      makeTrial({ correct: false, prompted: false }),
      makeTrial({ correct: true, prompted: false }),
    ];
    expect(independenceRate(trials)).toBe(50);
  });

  it("does not infer independence when a trace contains no scored trials", () => {
    expect(independenceRate([])).toBeUndefined();
  });

  it("takes the median of correct-trial latencies only", () => {
    const trials = [
      makeTrial({ correct: true, latencyMs: 400 }),
      makeTrial({ correct: false, latencyMs: 9000 }),
      makeTrial({ correct: true, latencyMs: 200 }),
      makeTrial({ correct: true, latencyMs: 600 }),
    ];
    expect(medianCorrectLatency(trials)).toBe(400);
  });

  it("returns unavailable latency when there are no correct trials", () => {
    expect(medianCorrectLatency([])).toBeUndefined();
    expect(medianCorrectLatency([
      makeTrial({ correct: false, latencyMs: 1200 }),
      makeTrial({ correct: false, latencyMs: 2400 }),
    ])).toBeUndefined();
  });

  it("ignores invalid latency observations rather than reporting them", () => {
    expect(medianCorrectLatency([
      makeTrial({ correct: true, latencyMs: Number.NaN }),
      makeTrial({ correct: true, latencyMs: Number.POSITIVE_INFINITY }),
      makeTrial({ correct: true, latencyMs: -1 }),
    ])).toBeUndefined();
  });

  it("does not add a response-time insight when no correct response was recorded", () => {
    const summary = summarizeTrace({
      gameId: "game-test",
      startedAt: 0,
      endedAt: 3000,
      trials: [makeTrial({ correct: false, latencyMs: 1200 })],
      events: [],
    });
    expect(summary.medianLatencyMs).toBeUndefined();
    expect(summary.insights.some((insight) => insight.kind === "latency")).toBe(false);
  });

  it("flags dominant-side answering across positioned choices", () => {
    const leftHeavy = [
      makeTrial({ positionIndex: 0, choiceCount: 3 }),
      makeTrial({ positionIndex: 0, choiceCount: 3 }),
      makeTrial({ positionIndex: 0, choiceCount: 3 }),
      makeTrial({ positionIndex: 2, choiceCount: 3 }),
      makeTrial({ positionIndex: 0, choiceCount: 3 }),
      makeTrial({ positionIndex: 0, choiceCount: 3 }),
    ];
    expect(sideBiasIndex(leftHeavy)).toBeGreaterThan(60);

    const balanced = [
      makeTrial({ positionIndex: 0, choiceCount: 3 }),
      makeTrial({ positionIndex: 1, choiceCount: 3 }),
      makeTrial({ positionIndex: 2, choiceCount: 3 }),
      makeTrial({ positionIndex: 1, choiceCount: 3 }),
      makeTrial({ positionIndex: 2, choiceCount: 3 }),
      makeTrial({ positionIndex: 0, choiceCount: 3 }),
    ];
    expect(sideBiasIndex(balanced)).toBe(0);
  });

  it("detects perseveration on the same wrong answer", () => {
    const trials = [
      makeTrial({ stimulus: "odd:colors#1", correct: false }),
      makeTrial({ stimulus: "odd:colors#1", correct: false }),
      makeTrial({ stimulus: "odd:colors#1", correct: false }),
    ];
    expect(maxPerseverationRun(trials)).toBe(3);
  });

  it("records long pauses without assigning an emotional or engagement explanation", () => {
    const trials = [
      makeTrial({ at: 0 }),
      makeTrial({ at: 20000 }),
      makeTrial({ at: 40000 }),
    ];
    expect(longStallCount(trials)).toBe(2);
    const summary = summarizeTrace({
      gameId: "game-test",
      startedAt: 0,
      endedAt: 40000,
      trials,
      events: [],
    });
    const pauseInsight = summary.insights.find((insight) => insight.kind === "engagement");
    expect(pauseInsight?.tone).toBe("info");
    expect(pauseInsight?.label).toContain("long pauses recorded");
    expect(pauseInsight?.detail).toContain("Timing alone does not explain");
    expect(pauseInsight?.detail).not.toMatch(/disengagement|overwhelm/i);
  });

  it("validates matching replay boards and rejects malformed or oversized payloads", () => {
    const validCards = [
      { id: 1, pairId: 0, label: "cat", role: "reference" },
      { id: 2, pairId: 0, label: "cat", role: "shadow" },
    ];
    expect(isValidMatchingReplayBoard(validCards, "shadow", 4)).toBe(true);
    expect(isValidMatchingReplayBoard(validCards, "unknown", 4)).toBe(false);
    expect(isValidMatchingReplayBoard(validCards, "open", 10001)).toBe(false);
    expect(isValidMatchingReplayBoard([...validCards, ...validCards], "open", 4)).toBe(false);
    expect(isValidMatchingReplayBoard([{ ...validCards[0], id: Number.MAX_SAFE_INTEGER + 1 }, validCards[1]], "open", 4)).toBe(false);
    expect(isValidMatchingReplayBoard([{ ...validCards[0], label: "x".repeat(121) }, validCards[1]], "open", 4)).toBe(false);
    expect(isValidMatchingReplayBoard([{ ...validCards[0], role: "admin" }, validCards[1]], "open", 4)).toBe(false);
    expect(isValidMatchingReplayBoard(Array.from({ length: 65 }, (_, id) => ({ id, pairId: id, label: "x" })), "open", 4)).toBe(false);
  });

  it("rejects invalid matching replay event indexes", () => {
    expect(validMatchingReplayIndexes([0, 1], 2, 2)).toEqual([0, 1]);
    expect(validMatchingReplayIndexes([0, 0], 2, 2)).toBeNull();
    expect(validMatchingReplayIndexes([-1], 2)).toBeNull();
    expect(validMatchingReplayIndexes([2], 2)).toBeNull();
    expect(validMatchingReplayIndexes([0, 1, 2], 3)).toBeNull();
    expect(validMatchingReplayIndexes(["0"], 2)).toBeNull();
  });


  it("validates bounded activity replay snapshots", () => {
    expect(isValidActivityReplaySnapshot("counting", { count: 4, emoji: "🍎", itemName: "apples", options: [3, 4, 5] })).toBe(true);
    expect(isValidActivityReplaySnapshot("counting", { count: 31, emoji: "🍎", itemName: "apples", options: [3, 4, 5] })).toBe(false);
    expect(isValidActivityReplaySnapshot("counting", { count: 4, emoji: "🍎", itemName: "apples", options: [3, "4", 5] })).toBe(false);
    expect(isValidActivityReplaySnapshot("sorting", { categories: ["Farm", "City"], items: [{ emoji: "🐄", categoryIndex: 0 }, { emoji: "🚕", categoryIndex: 1 }] })).toBe(true);
    expect(isValidActivityReplaySnapshot("sorting", { categories: ["Farm"], items: [{ emoji: "🐄", categoryIndex: 1 }] })).toBe(false);
    expect(isValidActivityReplaySnapshot("memory", { items: ["🐶", "🐱", "🐰"], choices: ["🐱", "🐰", "🐶"], answerIndex: 1 })).toBe(true);
    expect(isValidActivityReplaySnapshot("memory", { items: ["🐶", "🐱"], choices: ["🐶", "🐱"], answerIndex: 4 })).toBe(false);
    expect(isValidActivityReplaySnapshot("memory", { items: ["🐶".repeat(30), "🐱"], choices: ["🐶", "🐱"], answerIndex: 0 })).toBe(false);
    expect(isValidActivityReplaySnapshot("sequence", { items: ["Red", "Blue", "Green"], choices: ["Red", "Blue", "Green", "Yellow"] })).toBe(true);
    expect(isValidActivityReplaySnapshot("sequence", { items: ["Red", "Blue"], choices: ["Red"] })).toBe(false);
    expect(isValidActivityReplaySnapshot("sequence", { items: ["Red"], choices: ["Red", "Blue".repeat(30)] })).toBe(false);
    expect(isValidActivityReplaySnapshot("sequence", { items: ["Red".repeat(30)], choices: ["Red", "Blue"] })).toBe(false);
  });

  it("recorder measures latency from last mark and supports explicit overrides", () => {
    let clock = 0;
    vi.stubGlobal("performance", { now: () => clock });

    const recorder = createSessionRecorder("game-001");
    recorder.event("replay_board_initialized", "Board captured", { cards: [{ id: 1, label: "cat" }] });
    recorder.mark();
    clock = 850;
    recorder.trial({ stimulus: "a", correct: true });
    recorder.mark();
    clock = 1600;
    recorder.trial({ stimulus: "b", correct: false, latencyMs: 1200 });

    const trace = recorder.trace();
    expect(trace.trials[0].latencyMs).toBe(850);
    expect(trace.trials[1].latencyMs).toBe(1200);
    expect(trace.events[0]).toMatchObject({
      type: "replay_board_initialized",
      data: { cards: [{ id: 1, label: "cat" }] },
    });

    vi.unstubAllGlobals();
  });

  it("summarizes a trace into human-readable insights", () => {
    let clock = 0;
    vi.stubGlobal("performance", { now: () => clock });

    const recorder = createSessionRecorder("game-002");
    recorder.mark();
    clock = 900;
    recorder.trial({ stimulus: "apple", correct: true, prompted: false });
    clock = 2100;
    recorder.trial({ stimulus: "pear", correct: true, prompted: false });

    const summary = summarizeTrace(recorder.trace());
    expect(summary.independenceRate).toBe(100);
    expect(summary.medianLatencyMs).toBe(1050);
    expect(summary.insights.some((insight) => insight.kind === "independence" && insight.tone === "good")).toBe(true);

    vi.unstubAllGlobals();
  });

  it("reports a trend only when enough history exists", () => {
    expect(trendInsight([{ endedAt: "d1", score: 50 }])).toBeNull();

    const history = [
      { endedAt: "d1", score: 50, independenceRate: 50 },
      { endedAt: "d2", score: 55, independenceRate: 55 },
      { endedAt: "d3", score: 70, independenceRate: 80 },
      { endedAt: "d4", score: 72, independenceRate: 85 },
    ];
    const trend = trendInsight(history);
    expect(trend?.tone).toBe("good");
    expect(trend?.label).toContain("up");
  });

  it("keeps median helper honest for even-length input", () => {
    expect(median([10, 20, 30, 40])).toBe(25);
  });
});
