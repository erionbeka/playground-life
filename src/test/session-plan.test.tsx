import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import GamePlayer from "@/components/game/GamePlayer";
import { ApiAppProvider } from "@/context/ApiAppProvider";
import type { HomeworkAssignment } from "@/context/AppContext";
import { getGameById } from "@/data/games";
import { fakeApi, resetFakeApi, seedFakeApi } from "@/test/support/fakeApi";

vi.mock("@/lib/productionApi", async () => {
  const actual = await vi.importActual<typeof import("@/lib/productionApi")>("@/lib/productionApi");
  const { fakeApi } = await import("@/test/support/fakeApi");
  return { ...actual, productionApi: fakeApi };
});

async function makeAssignment(gameId: string): Promise<HomeworkAssignment> {
  // The clinic now lives behind the API, so the fixture comes from the same
  // seed the fake serves instead of a hardcoded snapshot in the app.
  const { children } = await fakeApi.listChildren();
  const childId = String((children[0] as { id?: string } | undefined)?.id ?? "child-1");
  const game = getGameById(gameId);
  const assignment: HomeworkAssignment = {
    id: "plan-hw-1",
    childId,
    type: "homework",
    gameIds: [gameId],
    difficulty: "easy",
    mode: "single",
    notes: "Session plan test",
    dueDate: "2026-12-31",
    createdAt: "2026-01-01T00:00:00.000Z",
    status: "pending",
    completedGames: [],
    results: [],
    skillFocus: game?.skills || ["attention"],
    supportLevel: "moderate",
    systemSuggestedDifficulty: "easy",
    therapistApproval: "approved",
    approvedAt: "2026-01-01T09:00:00.000Z",
    approvedBy: "therapist-1",
    monthlyPlan: {
      weekNumber: 1,
      objective: "Build confidence",
      rationale: "Practice with support",
      progressionDecision: "hold",
      supportLevel: "moderate",
      sessionLengthMinutes: 10,
      adultSupport: "co-play",
      familyGuidance: ["Play alongside your child"],
      successMarkers: ["Engages with activity", "Communicates choices"],
    },
  };

  seedFakeApi({ assignments: [assignment] });

  return assignment;
}

async function renderGamePlayer(gameId = "game-195") {
  const assignment = await makeAssignment(gameId);

  return render(
    <ApiAppProvider>
      <GamePlayer gameId={gameId} assignment={assignment} onComplete={vi.fn()} />
    </ApiAppProvider>
  );
}

async function advance(ms: number) {
  await act(async () => {
    vi.advanceTimersByTime(ms);
  });
}

beforeEach(() => {
  vi.useFakeTimers();
  vi.spyOn(Math, "random").mockReturnValue(0);
  resetFakeApi();
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe("session plan before launch", () => {
  it("shows practical family guidance without exposing clinical success markers", async () => {
    await renderGamePlayer();

    expect(screen.getByText("Start")).toBeTruthy();
    expect(screen.getByText(/Explore bubble targets that stay visible until selected/i)).toBeTruthy();
    expect(screen.getByText(/You can stop or take a break whenever you want/i)).toBeTruthy();

    const plan = screen.getByRole("region", { name: "Your plan" });
    expect(within(plan).getByText("Build confidence")).toBeInTheDocument();
    expect(within(plan).getByText("Practice with support")).toBeInTheDocument();
    expect(within(plan).getByText(/Play alongside your child/i)).toBeInTheDocument();
    expect(within(plan).queryByText(/success markers|what success looks like|caregiver/i)).toBeNull();

    expect(screen.getByRole("button", { name: /opt.?out/i })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /^back$/i })).toBeInTheDocument();
  });

  it("has an opt-out button that exits without logging completion", async () => {
    const onComplete = vi.fn();
    const onExit = vi.fn();
    const gameId = "game-195";
    const assignment = await makeAssignment(gameId);
    render(
      <ApiAppProvider>
        <GamePlayer gameId={gameId} assignment={assignment} onComplete={onComplete} onExit={onExit} />
      </ApiAppProvider>
    );

    expect(screen.getByText("Start")).toBeTruthy();

    // Click opt-out
    fireEvent.click(screen.getByRole("button", { name: /opt.?out|leave without|exit without/i }));
    await advance(300);

    // onComplete should NOT be called
    expect(onComplete).not.toHaveBeenCalled();
    // onExit should be called to signal parent to unmount
    expect(onExit).toHaveBeenCalledTimes(1);
  });

  it("start button begins the game session", async () => {
    const onComplete = vi.fn();
    const gameId = "game-195";
    const assignment = await makeAssignment(gameId);
    render(
      <ApiAppProvider>
        <GamePlayer gameId={gameId} assignment={assignment} onComplete={onComplete} />
      </ApiAppProvider>
    );

    fireEvent.click(screen.getByText("Start"));
    await advance(300);

    // Game engine should be rendering (Magic Bubbles shows bubble buttons)
    expect(screen.getByRole("region", { name: "Target field" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "bubbles 1, choose" })).toBeInTheDocument();
    expect(screen.queryByText("Start")).not.toBeInTheDocument();
  });
});
