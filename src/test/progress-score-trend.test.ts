import { describe, expect, it } from "vitest";
import type { GameResult, HomeworkAssignment } from "@/context/AppContext";
import { allGames } from "@/data/games";
import { findAcceptedGameResultLocation, getRecentAcceptedScoreTrend, isScoredGameResult } from "@/lib/personalization";

const participationOnlyEngines = new Set(["choice-request", "social", "sandbox", "slide", "bench"]);
const scoredGame = allGames.find((game) => !participationOnlyEngines.has(game.engine));
if (!scoredGame) throw new Error("Expected a scored built-in game for the test.");

function result(overrides: Partial<GameResult>): GameResult {
  return {
    gameId: scoredGame.id,
    assignmentId: "assignment-1",
    completedAt: "2026-11-01T10:00:00.000Z",
    durationSeconds: 60,
    score: 70,
    interactions: 4,
    reviewStatus: "accepted",
    ...overrides,
  };
}

function assignment(childId: string, results: GameResult[]): HomeworkAssignment {
  return { childId, results } as HomeworkAssignment;
}

describe("recent accepted activity score trend", () => {
  it("includes only accepted scored results for the requested child", () => {
    const pending = result({ id: "pending", reviewStatus: "pending", score: 10 });
    const rejected = result({ id: "rejected", reviewStatus: "rejected", score: 20 });
    const accepted = result({ id: "accepted", reviewStatus: "accepted", score: 80 });
    const otherChild = assignment("other-child", [result({ id: "other", score: 99 })]);

    const trend = getRecentAcceptedScoreTrend([
      assignment("child-1", [pending, rejected, accepted]),
      otherChild,
    ], "child-1");

    expect(trend).toHaveLength(1);
    expect(trend[0]).toMatchObject({ id: "accepted", score: 80, session: 1 });
  });

  it("orders by completion time and keeps only the most recent requested sessions for the latest activity", () => {
    const results = [
      result({ id: "older", completedAt: "2026-11-01T10:00:00.000Z", score: 40 }),
      result({ id: "newer", completedAt: "2026-11-03T10:00:00.000Z", score: 90 }),
      result({ id: "middle", completedAt: "2026-11-02T10:00:00.000Z", score: 65 }),
    ];

    const trend = getRecentAcceptedScoreTrend([assignment("child-1", results)], "child-1", 2);

    expect(trend.map((point) => point.id)).toEqual(["middle", "newer"]);
    expect(trend.map((point) => point.session)).toEqual([1, 2]);
  });

  it("excludes explicitly unscored exploratory sessions from score trends", () => {
    const exploratory = result({ id: "exploratory", trials: 0, score: 0 });
    const scored = result({ id: "scored", trials: 4, score: 75, completedAt: "2026-11-02T10:00:00.000Z" });

    const trend = getRecentAcceptedScoreTrend(
      [assignment("child-1", [exploratory, scored])],
      "child-1"
    );

    expect(trend).toHaveLength(1);
    expect(trend[0]).toMatchObject({ id: "scored", score: 75 });
  });

  it("keeps legacy participation-only engines out of score trends even when trial counts are missing", () => {
    const exploratoryGames = allGames.filter((game) => participationOnlyEngines.has(game.engine));
    expect(exploratoryGames.length).toBeGreaterThan(0);

    for (const game of exploratoryGames) {
      expect(isScoredGameResult(result({ gameId: game.id, trials: undefined, score: 0 }))).toBe(false);
    }
  });

  it("never connects scores from different activities", () => {
    const otherGame = allGames.find((game) => !participationOnlyEngines.has(game.engine) && game.id !== scoredGame.id);
    expect(otherGame).toBeDefined();
    const results = [
      result({ id: "first-game-older", completedAt: "2026-11-01T10:00:00.000Z", score: 40 }),
      result({ id: "other-game", gameId: otherGame!.id, completedAt: "2026-11-02T10:00:00.000Z", score: 99 }),
      result({ id: "first-game-newer", completedAt: "2026-11-03T10:00:00.000Z", score: 70 }),
    ];

    const trend = getRecentAcceptedScoreTrend([assignment("child-1", results)], "child-1");

    expect(trend.map((point) => point.id)).toEqual(["first-game-older", "first-game-newer"]);
    expect(trend.every((point) => point.gameId === scoredGame.id)).toBe(true);
  });

  it("keeps legacy in-memory results without review status and omits non-finite scores", () => {
    const legacy = result({ id: "legacy", reviewStatus: undefined, score: 55 });
    const invalid = result({ id: "invalid", score: Number.NaN });

    const trend = getRecentAcceptedScoreTrend([assignment("child-1", [legacy, invalid])], "child-1");

    expect(trend).toHaveLength(1);
    expect(trend[0].id).toBe("legacy");
  });

  it("returns no data for zero limit or children without accepted results", () => {
    expect(getRecentAcceptedScoreTrend([assignment("child-1", [result({})])], "child-1", 0)).toEqual([]);
    expect(getRecentAcceptedScoreTrend([], "child-1")).toEqual([]);
  });
});

describe("accepted session location", () => {
  it("resolves the exact result page only within the requested child", () => {
    const first = result({ id: "first", reviewStatus: "accepted" });
    const target = result({ id: "target", reviewStatus: "accepted" });
    const assignments = [
      assignment("child-1", [first, target]),
      assignment("child-2", [result({ id: "same-activity-other-child" })]),
    ];

    expect(findAcceptedGameResultLocation(assignments, "child-1", "target")).toEqual({
      assignment: assignments[0],
      page: 1,
    });
    expect(findAcceptedGameResultLocation(assignments, "child-2", "target")).toBeUndefined();
    expect(findAcceptedGameResultLocation(assignments, "child-1", "missing")).toBeUndefined();
  });

  it.each(["pending", "rejected", "legacy_unreviewed"] as const)(
    "does not resolve a %s result",
    (reviewStatus) => {
      const unaccepted = result({ id: "not-accepted", reviewStatus });
      expect(findAcceptedGameResultLocation(
        [assignment("child-1", [unaccepted])],
        "child-1",
        "not-accepted"
      )).toBeUndefined();
    }
  );

  it("allows accepted results and legacy in-memory results with no review status", () => {
    const accepted = result({ id: "accepted", reviewStatus: "accepted" });
    const legacy = result({ id: "legacy", reviewStatus: undefined });
    const source = assignment("child-1", [accepted, legacy]);

    expect(findAcceptedGameResultLocation([source], "child-1", "accepted")?.page).toBe(0);
    expect(findAcceptedGameResultLocation([source], "child-1", "legacy")?.page).toBe(1);
  });
});
