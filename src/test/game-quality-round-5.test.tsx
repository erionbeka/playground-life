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

function makeGame(engine: GameConfig["engine"], config: Record<string, unknown>): GameConfig {
  return {
    id: `game-quality-round-5-${engine}`,
    name: "Test communication game",
    emoji: "💬",
    category: "language",
    engine,
    description: "",
    skills: ["communication"],
    difficulty: "easy",
    estimatedMinutes: 1,
    supportsShared: false,
    supportsMultiplayer: false,
    config,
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

describe("Listen & choose evidence", () => {
  it("counts incorrect choices and successful retries as separate attempts without calling a retry an adult prompt", async () => {
    const game = makeGame("listen", {
      rounds: 1,
      directions: [{
        say: "Touch the ball",
        steps: ["ball"],
        options: [
          { label: "ball", emoji: "⚽" },
          { label: "cup", emoji: "🥤" },
          { label: "shoe", emoji: "👟" },
        ],
      }],
    });
    const onComplete = vi.fn();
    const Engine = ENGINE_COMPONENTS.listen as ComponentType<EngineProps>;
    render(<Engine game={game} onInteraction={vi.fn()} onComplete={onComplete} />);

    const wrong = screen.getByTestId("listen-option-cup");
    fireEvent.click(wrong);
    fireEvent.click(screen.getByTestId("listen-hear-again"));
    fireEvent.click(screen.getByTestId("listen-option-ball"));
    await advance(800);

    expect(onComplete).toHaveBeenCalledTimes(1);
    const metrics = onComplete.mock.calls[0][2];
    expect(onComplete.mock.calls[0][0]).toBe(50);
    expect(metrics).toEqual(expect.objectContaining({
      trials: 2,
      correctTrials: 1,
      errors: 1,
      accuracy: 50,
      attemptsBySkill: { multimodalDirectionChoices: 2, directionSteps: 1, directions: 1 },
    }));
    expect(metrics.trace.trials).toHaveLength(2);
    expect(metrics.trace.trials[0]).toEqual(expect.objectContaining({ correct: false, prompted: false }));
    expect(metrics.trace.trials[1]).toEqual(expect.objectContaining({
      correct: true,
      prompted: false,
      promptLevel: "independent",
      choiceCount: 3,
      options: expect.arrayContaining(["ball", "cup", "shoe"]),
    }));
    expect(metrics.observations).toEqual(expect.arrayContaining([
      expect.stringMatching(/does not isolate auditory comprehension or listening ability/i),
      expect.stringMatching(/replaying a direction is not classified as a model prompt/i),
    ]));
  });
});

describe("Intraverbal evidence", () => {
  it("counts retries accurately and locks a completed phrase against duplicate taps", async () => {
    const game = makeGame("intraverbal", {
      rounds: 1,
      prompts: [{
        prompt: "A bird sits in a ___",
        answer: "tree",
        options: [
          { label: "tree", emoji: "🌳" },
          { label: "cup", emoji: "🥤" },
          { label: "shoe", emoji: "👟" },
        ],
      }],
    });
    const onComplete = vi.fn();
    const Engine = ENGINE_COMPONENTS.intraverbal as ComponentType<EngineProps>;
    render(<Engine game={game} onInteraction={vi.fn()} onComplete={onComplete} />);

    fireEvent.click(screen.getByTestId("intraverbal-option-cup"));
    const correct = screen.getByTestId("intraverbal-option-tree");
    fireEvent.click(correct);
    expect(correct).toBeDisabled();
    fireEvent.click(correct);
    await advance(1100);

    expect(onComplete).toHaveBeenCalledTimes(1);
    const metrics = onComplete.mock.calls[0][2];
    expect(onComplete.mock.calls[0][0]).toBe(0);
    expect(metrics).toEqual(expect.objectContaining({
      trials: 0,
      correctTrials: 0,
      errors: 0,
      accuracy: 0,
      attemptsBySkill: { phraseChoiceSelections: 1 },
    }));
    expect(metrics.trace.trials).toHaveLength(0);
    expect(metrics.trace.events).toEqual(expect.arrayContaining([
      expect.objectContaining({ type: "child_explored_phrase_option", value: "cup" }),
      expect.objectContaining({ type: "child_selected_phrase_completion", value: "tree" }),
      expect.objectContaining({ type: "activity_finished" }),
    ]));
    expect(metrics.observations).toEqual(expect.arrayContaining([
      expect.stringMatching(/did not capture or verify spoken language/i),
      expect.stringMatching(/no correctness, fluency, expressive-language, or mastery score/i),
    ]));
  });
});
