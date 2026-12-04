import { fireEvent, render, screen, act, cleanup } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ApiAppProvider } from "@/context/ApiAppProvider";
import type { HomeworkAssignment } from "@/context/AppContext";
import { allGames } from "@/data/games";
import GamePlayer from "@/components/game/GamePlayer";
import { ApiError } from "@/lib/productionApi";
import { fakeApi, resetFakeApi } from "@/test/support/fakeApi";

vi.mock("@/lib/productionApi", async () => {
  const actual = await vi.importActual<typeof import("@/lib/productionApi")>("@/lib/productionApi");
  const { fakeApi } = await import("@/test/support/fakeApi");
  return { ...actual, productionApi: fakeApi };
});

function findMagicGame() {
  const game = allGames.find((entry) => entry.engine === "magic-toys");
  if (!game) throw new Error("no magic-toys game in catalog");
  return game;
}

function assignmentFor(gameId: string): HomeworkAssignment {
  return {
    id: "safety-hw-1",
    childId: "child-1",
    type: "homework",
    gameIds: [gameId],
    difficulty: "medium",
    mode: "single",
    notes: "safety screen test",
    dueDate: "2026-09-20",
    createdAt: "2026-09-13",
    status: "pending",
    completedGames: [],
    results: [],
    skillFocus: ["attention"],
    therapistApproval: "approved",
    approvedAt: "2026-09-13T09:00:00.000Z",
    approvedBy: "therapist-1",
  };
}

async function advance(ms: number) {
  await act(async () => {
    vi.advanceTimersByTime(ms);
  });
}

async function finishMagicGame() {
  const toyButtons = screen.queryAllByRole("button", { name: /magic toy \d+/ });
  for (const button of toyButtons) {
    fireEvent.click(button);
    await advance(120);
  }
}

describe("game player safety", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    resetFakeApi();
  });

  afterEach(() => {
    cleanup();
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it("reserves toolbar space so the fixed language switcher cannot cover Exit", () => {
    const game = findMagicGame();
    render(
      <ApiAppProvider>
        <GamePlayer gameId={game.id} assignment={assignmentFor(game.id)} onComplete={vi.fn()} />
      </ApiAppProvider>,
    );

    // The toolbar is rendered only after the child starts the game.
    fireEvent.click(screen.getByText("Start"));

    const toolbar = document.querySelector(".game-player-toolbar");
    expect(toolbar).not.toBeNull();
    expect(toolbar).toHaveClass("pr-32", "sm:pr-36");
    expect(screen.getByRole("button", { name: "Exit" })).toBeInTheDocument();
  });

  it("measures from Start and excludes a breathing break from active play duration", async () => {
    const game = findMagicGame();
    const onComplete = vi.fn();
    const saveSpy = vi.spyOn(fakeApi, "recordGameResult");
    render(
      <ApiAppProvider>
        <GamePlayer gameId={game.id} assignment={assignmentFor(game.id)} onComplete={onComplete} />
      </ApiAppProvider>,
    );

    await advance(10_000);
    fireEvent.click(screen.getByText("Start"));
    await advance(3_000);
    fireEvent.click(screen.getByRole("button", { name: "Take a calming breath break" }));
    await advance(5_000);
    fireEvent.click(screen.getByText("I'm ready to go back"));
    await advance(0);
    await finishMagicGame();

    expect(saveSpy).toHaveBeenCalledTimes(1);
    const payload = saveSpy.mock.calls[0][1];
    expect(payload.durationSeconds).toBeGreaterThanOrEqual(3);
    expect(payload.durationSeconds).toBeLessThan(5);
  });

  it("saves unscored Action Words without reading or writing score-based rewards", async () => {
    // This flow does not depend on time; real timers let Testing Library wait for
    // the async save/refresh chain without stalling its findBy* polling.
    vi.useRealTimers();
    const game = allGames.find((entry) => entry.engine === "action-imitation");
    if (!game) throw new Error("no action-imitation game in catalog");
    const onComplete = vi.fn();
    const saveSpy = vi.spyOn(fakeApi, "recordGameResult");
    const rewardsSpy = vi.spyOn(fakeApi, "getChildRewards");
    const saveRewardsSpy = vi.spyOn(fakeApi, "saveChildRewards");

    render(
      <ApiAppProvider>
        <GamePlayer gameId={game.id} assignment={assignmentFor(game.id)} onComplete={onComplete} />
      </ApiAppProvider>,
    );

    fireEvent.click(screen.getByText("Start"));
    fireEvent.click(screen.getByTestId("action-imitation-choice-wave"));
    fireEvent.click(screen.getByTestId("action-imitation-finish"));

    await screen.findByText("Session Complete");
    expect(screen.getByText("Activity record saved to the clinic.")).toBeInTheDocument();
    expect(saveSpy).toHaveBeenCalledTimes(1);
    expect(saveSpy.mock.calls[0][1]).toEqual(expect.objectContaining({ gameId: game.id, score: 0 }));
    expect(rewardsSpy).not.toHaveBeenCalled();
    expect(saveRewardsSpy).not.toHaveBeenCalled();
    expect(onComplete).not.toHaveBeenCalled();
  });

  it("celebration waits for the child to press Continue instead of auto-advancing", async () => {
    const game = findMagicGame();
    const onComplete = vi.fn();
    render(
      <ApiAppProvider>
        <GamePlayer gameId={game.id} assignment={assignmentFor(game.id)} onComplete={onComplete} />
      </ApiAppProvider>,
    );

    fireEvent.click(screen.getByText("Start"));
    await finishMagicGame();

    expect(screen.getByText("Session Complete")).toBeInTheDocument();
    expect(screen.getByText("Activity record saved to the clinic.")).toBeInTheDocument();
    const continueButton = screen.getByRole("button", { name: "Continue" });
    expect(continueButton).toBeInTheDocument();

    await advance(6_000);
    expect(onComplete).not.toHaveBeenCalled();
    expect(screen.getByRole("button", { name: "Continue" })).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Continue" }));
    expect(onComplete).toHaveBeenCalledTimes(1);
  });

  it("does not celebrate an unconfirmed result and retries with the same submission ID", async () => {
    const game = findMagicGame();
    const onComplete = vi.fn();
    const saveSpy = vi.spyOn(fakeApi, "recordGameResult").mockRejectedValueOnce(
      new ApiError("Submission rejected", { status: 409, code: "http" })
    );
    render(
      <ApiAppProvider>
        <GamePlayer gameId={game.id} assignment={assignmentFor(game.id)} onComplete={onComplete} />
      </ApiAppProvider>,
    );

    fireEvent.click(screen.getByText("Start"));
    await finishMagicGame();

    expect(screen.getByRole("alert")).toHaveTextContent("not been confirmed as saved");
    expect(screen.queryByText("Session Complete")).toBeNull();
    const firstPayload = saveSpy.mock.calls[0][1];

    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Retry saving" }));
      await Promise.resolve();
      await Promise.resolve();
    });

    expect(screen.getByText("Session Complete")).toBeInTheDocument();
    expect(saveSpy).toHaveBeenCalledTimes(2);
    expect(saveSpy.mock.calls[1][1].submissionId).toBe(firstPayload.submissionId);
    expect(onComplete).not.toHaveBeenCalled();
  });

  it("keeps the saved-result celebration when reward progress cannot be updated", async () => {
    const game = findMagicGame();
    const onComplete = vi.fn();
    vi.spyOn(fakeApi, "getChildRewards").mockRejectedValueOnce(new Error("Rewards unavailable"));
    render(
      <ApiAppProvider>
        <GamePlayer gameId={game.id} assignment={assignmentFor(game.id)} onComplete={onComplete} />
      </ApiAppProvider>,
    );

    fireEvent.click(screen.getByText("Start"));
    await finishMagicGame();

    await advance(0);
    expect(screen.getByText("Session Complete")).toBeInTheDocument();
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("quit dialog never frames leaving as failure, and Keep playing resumes", async () => {
    const game = findMagicGame();
    const onComplete = vi.fn();
    render(
      <ApiAppProvider>
        <GamePlayer gameId={game.id} assignment={assignmentFor(game.id)} onComplete={onComplete} />
      </ApiAppProvider>,
    );

    fireEvent.click(screen.getByText("Start"));
    const toyButtons = screen.queryAllByRole("button", { name: /magic toy \d+/ });
    fireEvent.click(toyButtons[0]);

    fireEvent.click(screen.getByText("Exit"));
    expect(screen.getByText("Leave this game?")).toBeInTheDocument();
    expect(screen.getByText(/This round will not be saved, and that is okay\./i)).toBeInTheDocument();
    expect(screen.queryByText(/failed/i)).toBeNull();
    expect(screen.queryByText(/try again/i)).toBeNull();
    expect(screen.queryByText(/not good/i)).toBeNull();

    fireEvent.click(screen.getByText("Keep playing"));
    await advance(1200);
    expect(onComplete).not.toHaveBeenCalled();

    fireEvent.click(screen.getByText("Exit"));
    fireEvent.click(screen.getByText("Leave now"));
    expect(onComplete).toHaveBeenCalledTimes(1);
    expect(fakeApi.listChildEvents("child-1", "quit_mid_game").length).toBe(1);
  });

  it("starting the game without interacting does not log a quit_mid_game event", () => {
    const game = findMagicGame();
    const onComplete = vi.fn();
    render(
      <ApiAppProvider>
        <GamePlayer gameId={game.id} assignment={assignmentFor(game.id)} onComplete={onComplete} />
      </ApiAppProvider>,
    );

    fireEvent.click(screen.getByText("Start"));
    fireEvent.click(screen.getByText("Exit"));
    expect(onComplete).toHaveBeenCalledTimes(1);
    expect(fakeApi.listChildEvents("child-1", "quit_mid_game").length).toBe(0);
  });

  it("breathing break overlay opens and resumes play without quitting", async () => {
    const game = findMagicGame();
    const onComplete = vi.fn();
    render(
      <ApiAppProvider>
        <GamePlayer gameId={game.id} assignment={assignmentFor(game.id)} onComplete={onComplete} />
      </ApiAppProvider>,
    );

    fireEvent.click(screen.getByText("Start"));
    fireEvent.click(screen.getByRole("button", { name: "Take a calming breath break" }));
    expect(screen.getByText("Breathing with me")).toBeInTheDocument();
    expect(onComplete).not.toHaveBeenCalled();

    fireEvent.click(screen.getByText("I'm ready to go back"));
    await advance(200);
    expect(onComplete).not.toHaveBeenCalled();
    expect(fakeApi.listChildEvents("child-1", "breathing_break").length).toBe(1);

    fireEvent.click(screen.getAllByRole("button", { name: /magic toy \d+/ })[0]);
    expect(screen.getByText(/Found 1 of \d+/)).toBeInTheDocument();
    expect(onComplete).not.toHaveBeenCalled();
  });

  it("completing and pressing Continue records the celebration_closed event only then", async () => {
    const game = findMagicGame();
    const onComplete = vi.fn();
    render(
      <ApiAppProvider>
        <GamePlayer gameId={game.id} assignment={assignmentFor(game.id)} onComplete={onComplete} />
      </ApiAppProvider>,
    );

    fireEvent.click(screen.getByText("Start"));
    await finishMagicGame();
    expect(fakeApi.listChildEvents("child-1", "celebration_closed").length).toBe(0);

    fireEvent.click(screen.getByRole("button", { name: "Continue" }));
    expect(onComplete).toHaveBeenCalledTimes(1);
    expect(fakeApi.listChildEvents("child-1", "celebration_closed").length).toBe(1);
  });
});
