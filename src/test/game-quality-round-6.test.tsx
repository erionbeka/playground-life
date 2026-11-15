import { ComponentType } from "react";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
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
    category: "learning",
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
  it("uses recognizable theme artwork and records every target response as a trial", async () => {
    const game = makeGame("tapping", {
      theme: "butterflies",
      supportLevel: "moderate",
      assignedDifficulty: "easy",
    });
    const onComplete = vi.fn();
    const Engine = ENGINE_COMPONENTS.tapping as ComponentType<EngineProps>;
    render(<Engine game={game} onInteraction={vi.fn()} onComplete={onComplete} />);

    for (let hit = 0; hit < 10; hit += 1) {
      if (hit > 0) await advance(950);
      const target = screen.getByRole("button", { name: "butterflies target" });
      expect(target).toHaveTextContent("🦋");
      fireEvent.click(target);
    }

    expect(onComplete).toHaveBeenCalledTimes(1);
    expect(onComplete.mock.calls[0][0]).toBe(100);
    expect(onComplete.mock.calls[0][2]).toEqual(expect.objectContaining({
      trials: 10,
      correctTrials: 10,
      errors: 0,
      accuracy: 100,
      trace: expect.objectContaining({
        trials: expect.arrayContaining([
          expect.objectContaining({ correct: true, prompted: false }),
        ]),
      }),
    }));
    expect(onComplete.mock.calls[0][2].trace.trials).toHaveLength(10);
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
