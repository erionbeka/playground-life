import { ComponentType } from "react";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { GameConfig } from "@/data/games";
import type { GameCompletionMetrics } from "@/components/game/gameCompletion";
import { ENGINE_COMPONENTS } from "@/components/game/GameEngineView";

vi.mock("@/lib/speech", () => ({ speak: vi.fn() }));

interface EngineProps {
  game: GameConfig;
  onInteraction: () => void;
  onComplete: (score: number, socialScore?: number, metrics?: GameCompletionMetrics) => void;
}

async function advance(ms: number) {
  await act(async () => {
    vi.advanceTimersByTime(ms);
  });
}

function makeGame(overrides: Partial<GameConfig> & Pick<GameConfig, "engine">): GameConfig {
  return {
    id: "game-quality-round-4",
    name: "Test game",
    emoji: "🎮",
    category: "memory",
    description: "",
    skills: [],
    difficulty: "easy",
    estimatedMinutes: 1,
    supportsShared: false,
    supportsMultiplayer: false,
    config: {},
    ...overrides,
  };
}

beforeEach(() => {
  vi.useFakeTimers();
  vi.spyOn(Math, "random").mockReturnValue(0);
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe("Sound Memory evidence", () => {
  it("records each correct note and each incorrect attempt as a separate trial", async () => {
    const game = makeGame({
      engine: "sound-memory",
      name: "Rainbow Sound Memory",
      config: { theme: "rainbow", startLevel: "easy" },
    });
    const onComplete = vi.fn();
    const Engine = ENGINE_COMPONENTS[game.engine] as ComponentType<EngineProps>;
    render(<Engine game={game} onInteraction={vi.fn()} onComplete={onComplete} />);

    let injectedError = false;
    for (let round = 0; round < 4; round += 1) {
      const heading = screen.getByText(/Melody \d+ of 4/).textContent || "";
      const noteCount = Number(heading.match(/· (\d+) notes/)?.[1]);
      expect(noteCount).toBeGreaterThan(0);
      // The melody is played once every 600ms, after a 500ms lead-in.
      // Longer later rounds need more than the fixed 2-second delay.
      await advance(500 + noteCount * 600 + 100);
      expect(screen.getByText(/Your turn/)).toBeInTheDocument();

      if (!injectedError) {
        fireEvent.click(screen.getByRole("button", { name: "bell 2" }));
        injectedError = true;
      }
      for (let note = 0; note < noteCount; note += 1) {
        fireEvent.click(screen.getByRole("button", { name: "bell 1" }));
      }
    }

    expect(onComplete).toHaveBeenCalledTimes(1);
    const metrics = onComplete.mock.calls[0][2];
    expect(onComplete.mock.calls[0][0]).toBe(92);
    expect(metrics).toEqual(expect.objectContaining({
      trials: 12,
      correctTrials: 11,
      errors: 1,
      accuracy: 92,
    }));
    expect(metrics.trace.trials).toHaveLength(12);
    expect(metrics.trace.trials.filter((trial: { correct: boolean }) => trial.correct)).toHaveLength(11);
    expect(metrics.trace.trials.filter((trial: { correct: boolean }) => !trial.correct)).toHaveLength(1);
  });
});

describe("Choice Request evidence", () => {
  it("records chosen communication strategies as exploratory participation, not mastery", async () => {
    const game = makeGame({
      engine: "choice-request",
      name: "Pick Your Favorite",
      category: "language",
      config: { theme: "favorite", rounds: 1 },
    });
    const onComplete = vi.fn();
    const Engine = ENGINE_COMPONENTS[game.engine] as ComponentType<EngineProps>;
    render(<Engine game={game} onInteraction={vi.fn()} onComplete={onComplete} />);

    fireEvent.click(screen.getByRole("button", { name: "Blue request" }));
    await advance(1500);

    expect(onComplete).toHaveBeenCalledTimes(1);
    expect(onComplete.mock.calls[0][0]).toBe(0);
    expect(onComplete.mock.calls[0][2]).toEqual(expect.objectContaining({
      completedSuccessfully: true,
      trials: 0,
      correctTrials: 0,
      errors: 0,
      accuracy: 0,
      attemptsBySkill: { communication: 1, requestsMade: 1 },
      observations: expect.arrayContaining([
        expect.stringMatching(/not scored for accuracy or mastery/i),
        expect.stringMatching(/does not establish spontaneous, independent, or generalized requesting/i),
      ]),
    }));
  });
});
