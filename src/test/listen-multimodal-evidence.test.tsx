import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { allGames, GameConfig } from "@/data/games";
import { speak } from "@/lib/speech";
import ListenEngine from "@/components/game/engines/ListenEngine";

vi.mock("@/lib/speech", () => ({ speak: vi.fn() }));

describe("multimodal direction activity evidence", () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it("keeps audio optional and does not label a replay as a model prompt", async () => {
    const catalogGame = allGames.find((entry) => entry.engine === "listen" && entry.config.theme === "first words");
    expect(catalogGame).toBeDefined();
    const game = catalogGame as GameConfig;
    const onComplete = vi.fn();
    render(<ListenEngine game={game} onInteraction={vi.fn()} onComplete={onComplete} />);

    expect(speak).not.toHaveBeenCalled();
    fireEvent.click(screen.getByTestId("listen-hear-again"));
    expect(speak).toHaveBeenCalledTimes(1);

    for (let round = 0; round < 3; round += 1) {
      const optionGroup = screen.getByTestId("listen-options");
      const options = Array.from(optionGroup.querySelectorAll("button"));
      const directionText = screen.getByText(/Find the/i).textContent || "";
      const answer = directionText.includes("ball") ? "ball" : directionText.includes("dog") ? "dog" : "apple";
      fireEvent.click(screen.getByTestId(`listen-option-${answer}`));
      await act(async () => { vi.advanceTimersByTime(1500); });
    }

    expect(onComplete).toHaveBeenCalledTimes(1);
    const metrics = onComplete.mock.calls[0][2];
    expect(metrics).toEqual(expect.objectContaining({
      trials: 3,
      correctTrials: 3,
      errors: 0,
      attemptsBySkill: expect.objectContaining({ multimodalDirectionChoices: 3 }),
      trace: expect.objectContaining({
        events: expect.arrayContaining([
          expect.objectContaining({ type: "direction_shown" }),
          expect.objectContaining({ type: "child_requested_direction_audio" }),
        ]),
      }),
    }));
    expect(metrics.attemptsBySkill).not.toHaveProperty("listening");
    expect(metrics.trace.trials.every((trial: { prompted: boolean; promptLevel?: string }) =>
      trial.prompted === false && trial.promptLevel === "independent")).toBe(true);
  });
});
