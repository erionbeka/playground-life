import { ComponentType } from "react";
import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { GameConfig } from "@/data/games";
import { ENGINE_COMPONENTS } from "@/components/game/GameEngineView";
import type { GameCompletionMetrics } from "@/components/game/gameCompletion";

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
    id: `game-quality-round-6-${engine}`,
    name: "Test activity",
    emoji: "🎮",
    category: "memory",
    engine,
    description: "",
    skills: ["visual attention"],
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

describe("Tapping gameplay and evidence", () => {
  it("keeps recognizable targets available and records participation without performance scoring", async () => {
    const game = makeGame("tapping", {
      theme: "butterflies",
      supportLevel: "moderate",
      assignedDifficulty: "easy",
      targetCount: 6,
    });
    const onComplete = vi.fn();
    const Engine = ENGINE_COMPONENTS.tapping as ComponentType<EngineProps>;
    render(<Engine game={game} onInteraction={vi.fn()} onComplete={onComplete} />);

    const field = screen.getByRole("region", { name: "Target field" });
    for (let index = 1; index <= 6; index += 1) {
      const target = within(field).getByRole("button", { name: `butterflies ${index}, choose` });
      expect(target).toHaveTextContent("🦋");
      fireEvent.click(target);
    }

    // Exploring every target does not automatically complete or score the activity.
    expect(onComplete).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Finish activity" }));

    expect(onComplete).toHaveBeenCalledTimes(1);
    expect(onComplete.mock.calls[0][0]).toBe(0);
    expect(onComplete.mock.calls[0][2]).toEqual(expect.objectContaining({
      trials: 0,
      correctTrials: 0,
      errors: 0,
      accuracy: 0,
      observations: expect.arrayContaining([
        expect.stringContaining("selected 6 of 6"),
        expect.stringContaining("no target expired"),
      ]),
    }));
  });
});

describe("Recognition prompt provenance", () => {
  it("records target selections with visible star cues as visually prompted", () => {
    const game = makeGame("recognition", {
      theme: "learn animals",
      items: ["🐶", "🚗", "🐱"],
      correctItems: ["🐶", "🐱"],
      assignedDifficulty: "easy",
      supportLevel: "moderate",
    });
    const onComplete = vi.fn();
    const Engine = ENGINE_COMPONENTS.recognition as ComponentType<EngineProps>;
    render(<Engine game={game} onInteraction={vi.fn()} onComplete={onComplete} />);

    expect(screen.getByRole("button", { name: "🐶" })).toHaveTextContent("★");
    fireEvent.click(screen.getByRole("button", { name: "🐶" }));
    fireEvent.click(screen.getByRole("button", { name: "🚗" }));
    fireEvent.click(screen.getByRole("button", { name: "🐱" }));

    expect(onComplete).toHaveBeenCalledTimes(1);
    const metrics = onComplete.mock.calls[0][2];
    expect(metrics).toEqual(expect.objectContaining({
      trials: 3,
      correctTrials: 2,
      errors: 1,
      accuracy: 67,
      promptsNeeded: 2,
      trace: expect.objectContaining({
        trials: [
          expect.objectContaining({ correct: true, prompted: true, promptLevel: "visual" }),
          expect.objectContaining({ correct: false, prompted: false, promptLevel: "independent" }),
          expect.objectContaining({ correct: true, prompted: true, promptLevel: "visual" }),
        ],
      }),
    }));
  });
});
