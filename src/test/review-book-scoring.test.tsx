import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import ReviewBook from "@/components/therapist/ReviewBook";
import type { GameResult, HomeworkAssignment } from "@/context/AppContext";

vi.mock("@/context/LanguageContext", () => ({
  useLanguage: () => ({ lang: "en" }),
}));

vi.mock("@/lib/customCatalog", () => ({
  useCatalog: () => [],
  getCatalogGameById: (id: string) => ({
    id,
    name: id === "social-exploration" ? "Social Story" : "Shape Match",
    emoji: id === "social-exploration" ? "💬" : "🔷",
    engine: id === "social-exploration" ? "social" : "matching",
  }),
}));

vi.mock("@/components/game/TraceInspector", () => ({ default: () => null }));
vi.mock("@/components/therapist/TraceInspector", () => ({ default: () => null }));
vi.mock("@/components/therapist/SessionObservations", () => ({ default: () => null }));

function renderResult(overrides: Partial<GameResult> = {}) {
  const result = {
    id: "result-1",
    gameId: "social-exploration",
    completedAt: "2026-11-29",
    durationSeconds: 90,
    score: 0,
    interactions: 4,
    trials: 0,
    completedSuccessfully: true,
    ...overrides,
  } as GameResult;
  const assignment = {
    id: "assignment-1",
    childId: "child-1",
    childName: "Child",
    type: "homework",
    gameIds: [result.gameId],
    difficulty: "easy",
    mode: "single",
    notes: "",
    dueDate: "2026-11-30",
    createdAt: "2026-11-29T10:00:00.000Z",
    status: "completed",
    completedGames: [result.gameId],
    results: [result],
    skillFocus: ["social"],
    therapistApproval: "approved",
  } as unknown as HomeworkAssignment;

  return render(<ReviewBook assignment={assignment} initialPage={0} onClose={vi.fn()} />);
}

afterEach(cleanup);

describe("session review score presentation", () => {
  it("shows exploratory sessions as participation without score or accuracy metrics", () => {
    renderResult();

    expect(screen.getByText("Participation · not scored")).toBeInTheDocument();
    expect(screen.getByText("Exploratory activity")).toBeInTheDocument();
    expect(screen.getByText(/does not assess correctness or skill mastery/i)).toBeInTheDocument();
    expect(screen.queryByText("Score 0")).not.toBeInTheDocument();
    expect(screen.queryByText("Accuracy")).not.toBeInTheDocument();
  });

  it("keeps scored task metrics visible for scored activities", () => {
    renderResult({
      gameId: "matching-task",
      score: 80,
      trials: 5,
      accuracy: 80,
      completedSuccessfully: true,
    });

    expect(screen.getByText("Score 80")).toBeInTheDocument();
    expect(screen.getByText("Accuracy")).toBeInTheDocument();
  });
});
