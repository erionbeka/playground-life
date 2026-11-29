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

describe("interactive playground adventure", () => {
  it("lets the child choose an idea, reconsider, and control the pace", () => {
    const onComplete = vi.fn();
    render(<PlaygroundEngine game={playgroundGame()} onInteraction={vi.fn()} onComplete={onComplete} />);

    expect(screen.getByText("Sit beside a friend")).toBeInTheDocument();
    fireEvent.click(screen.getAllByTestId("play-choice-option")[0]);
    expect(screen.getByRole("button", { name: "Explore another idea" })).toBeInTheDocument();
    expect(onComplete).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole("button", { name: "Explore another idea" }));
    fireEvent.click(screen.getAllByTestId("play-choice-option")[1]);
    fireEvent.click(screen.getByRole("button", { name: "Continue play" }));

    expect(screen.getByText("Scene 2 of 4")).toBeInTheDocument();
    expect(screen.getByText("Say hello kindly")).toBeInTheDocument();
    expect(onComplete).not.toHaveBeenCalled();
  });

  it("records selected ideas as participation, not verified motor or social performance", () => {
    const onComplete = vi.fn();
    const onInteraction = vi.fn();
    render(<PlaygroundEngine game={playgroundGame()} onInteraction={onInteraction} onComplete={onComplete} />);

    for (let step = 0; step < 4; step += 1) {
      fireEvent.click(screen.getAllByTestId("play-choice-option")[0]);
      fireEvent.click(screen.getByRole("button", {
        name: step === 3 ? "Finish play idea" : "Continue play",
      }));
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
    expect(metrics.observations.join(" ")).toMatch(/did not observe or verify/i);
    expect(metrics.observations.join(" ")).toMatch(/not scored for motor performance/i);
  });
});
