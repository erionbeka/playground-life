import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useEffect, useRef, useState } from "react";
import { ApiAppProvider } from "@/context/ApiAppProvider";
import { useApp, type HomeworkAssignment } from "@/context/AppContext";
import GamePlayer from "@/components/game/GamePlayer";
import { ApiError } from "@/lib/productionApi";
import { fakeApi, resetFakeApi } from "@/test/support/fakeApi";

vi.mock("@/lib/productionApi", async () => {
  const actual = await vi.importActual<typeof import("@/lib/productionApi")>("@/lib/productionApi");
  const { fakeApi: api } = await import("@/test/support/fakeApi");
  return { ...actual, productionApi: api };
});

vi.mock("@/components/game/GameEngineView", () => ({
  default: ({ onComplete }: { onComplete: (score: number, socialScore?: number, metrics?: {
    completedSuccessfully: boolean;
    trials: number;
    correctTrials: number;
    errors: number;
    accuracy: number;
    sessionEvents: Array<{ type: string; at: number; source?: string; detail?: string }>;
  }) => void }) => (
    <button onClick={() => void onComplete(85, undefined, {
      completedSuccessfully: true,
      trials: 2,
      correctTrials: 2,
      errors: 0,
      accuracy: 100,
      sessionEvents: [
        { type: "choice_made", at: 120, source: "child" },
        { type: "caregiver_prompt", at: 240, detail: "gesture" },
      ],
    })}>Finish activity</button>
  ),
}));

const expectedSessionEvents = [
  { type: "choice_made", at: 120, source: "child" },
  { type: "caregiver_prompt", at: 240, detail: "gesture" },
];

const assignment: HomeworkAssignment = {
  id: "hw-1",
  childId: "child-1",
  type: "homework",
  gameIds: ["game-004"],
  difficulty: "easy",
  mode: "shared",
  notes: "",
  dueDate: "2026-12-04",
  createdAt: "2026-12-04",
  status: "in-progress",
  completedGames: [],
  results: [],
  therapistApproval: "approved",
  skillFocus: ["social"],
  supportLevel: "moderate",
};

function GamePlayerHarness({ onExit }: { onExit: () => void }) {
  const { signInTherapist } = useApp();
  const [ready, setReady] = useState(false);
  const started = useRef(false);

  useEffect(() => {
    if (started.current) return;
    started.current = true;
    void Promise.resolve(signInTherapist("therapist@playgroundlife.app", "therapist123")).then(setReady);
  }, [signInTherapist]);

  return ready
    ? <GamePlayer gameId="game-004" assignment={assignment} onComplete={vi.fn()} onExit={onExit} />
    : <p>Loading test session</p>;
}

describe("GamePlayer pending result protection", () => {
  beforeEach(() => {
    resetFakeApi();
    localStorage.clear();
  });

  afterEach(() => {
    cleanup();
    localStorage.clear();
  });

  it("prevents exiting after completion until the result save succeeds or is queued", async () => {
    vi.spyOn(fakeApi, "recordGameResult").mockRejectedValueOnce(
      new ApiError("The server rejected this result.", { status: 400, code: "http" }),
    );
    const onExit = vi.fn();

    render(
      <ApiAppProvider>
        <GamePlayerHarness onExit={onExit} />
      </ApiAppProvider>,
    );

    fireEvent.click(await screen.findByRole("button", { name: "Start" }));
    fireEvent.click(await screen.findByRole("button", { name: "Finish activity" }));
    await screen.findByRole("alert");

    const exitButton = screen.getByRole("button", { name: "Exit" });
    expect(exitButton).toBeDisabled();
    fireEvent.click(exitButton);
    expect(onExit).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole("button", { name: "Retry saving" }));

    await waitFor(() => expect(fakeApi.recordGameResult).toHaveBeenCalledTimes(2));
    await waitFor(() => expect(screen.getByText(/did it|finished strong|completed another challenge/i)).toBeInTheDocument());

    const saved = await fakeApi.listAssignments();
    const savedAssignment = saved.assignments.find((entry) => (entry as { id?: string }).id === "hw-1") as { results?: unknown[] } | undefined;
    const savedResult = savedAssignment?.results?.[0];
    expect(savedResult).toMatchObject({
      trials: 2,
      correctTrials: 2,
      accuracy: 100,
      sessionEvents: expectedSessionEvents,
    });
    expect(onExit).not.toHaveBeenCalled();
  });
});
