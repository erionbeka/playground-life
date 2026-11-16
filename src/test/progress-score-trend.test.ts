import { describe, expect, it } from "vitest";
import type { GameResult, HomeworkAssignment } from "@/context/AppContext";
import { allGames } from "@/data/games";
import { getRecentAcceptedScoreTrend } from "@/lib/personalization";

const scoredGame = allGames.find((game) => game.engine !== "choice-request");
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

  it("never connects scores from different activities", () => {
    const otherGame = allGames.find((game) => game.engine !== "choice-request" && game.id !== scoredGame.id);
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
