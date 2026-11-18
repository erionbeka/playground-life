import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import PlaygroundEngine from "@/components/game/engines/PlaygroundEngine";
import { allGames } from "@/data/games";

function playgroundGame() {
  const game = allGames.find((candidate) => candidate.engine === "bench");
  if (!game) throw new Error("no catalog playground game");
  return { ...game, config: { ...game.config, theme: "bench" } };
}

afterEach(cleanup);

describe("guided playground activity", () => {
  it("lets the child advance a guided prompt without repeated taps or decoy penalties", () => {
    const onComplete = vi.fn();
    render(<PlaygroundEngine game={playgroundGame()} onInteraction={vi.fn()} onComplete={onComplete} />);

    expect(screen.getByRole("button", { name: "Next step" })).toBeEnabled();
    expect(screen.queryByText(/act it out|gentle retries|practiced/i)).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: "Next step" }));

    expect(screen.getByText("Step 2 of 4")).toBeInTheDocument();
    expect(onComplete).not.toHaveBeenCalled();
  });

  it("records guided progression as participation, not verified motor or social performance", () => {
    const onComplete = vi.fn();
    const onInteraction = vi.fn();
    render(<PlaygroundEngine game={playgroundGame()} onInteraction={onInteraction} onComplete={onComplete} />);

    for (let step = 0; step < 4; step += 1) {
      const label = step === 3 ? "Finish the game" : "Next step";
      fireEvent.click(screen.getByRole("button", { name: label }));
    }

    expect(onComplete).toHaveBeenCalledTimes(1);
    expect(onInteraction).toHaveBeenCalledTimes(4);
    const [score, socialScore, metrics] = onComplete.mock.calls[0];
    expect(score).toBe(0);
    expect(socialScore).toBeUndefined();
    expect(metrics).toMatchObject({
      completedSuccessfully: true,
      trials: 0,
      correctTrials: 0,
      errors: 0,
      accuracy: 0,
    });
    expect(metrics.attemptsBySkill).toBeUndefined();
    expect(metrics.observations.join(" ")).toMatch(/did not observe or verify/i);
    expect(metrics.observations.join(" ")).toMatch(/not scored for motor performance/i);
  });
});
