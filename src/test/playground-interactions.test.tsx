import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import PlaygroundEngine from "@/components/game/engines/PlaygroundEngine";
import { allGames } from "@/data/games";

const PLAYGROUND_ENGINES = ["sandbox", "slide", "bench"] as const;

function playgroundGame(engine: (typeof PLAYGROUND_ENGINES)[number]) {
  const game = allGames.find((candidate) => candidate.engine === engine);
  if (!game) throw new Error(`no catalog game for playground engine "${engine}"`);
  return game;
}

afterEach(cleanup);

describe("guided playground activity", () => {
  it("offers one child-led next step for each playground activity", () => {
    for (const engine of PLAYGROUND_ENGINES) {
      cleanup();
      render(
        <PlaygroundEngine
          game={playgroundGame(engine)}
          onInteraction={vi.fn()}
          onComplete={vi.fn()}
        />,
      );

      expect(screen.getByText(/step 1 of \\d/i)).toBeInTheDocument();
      expect(screen.getByRole("button", { name: "Next step" })).toBeEnabled();
      expect(screen.queryByRole("button", { name: /act out:/i })).not.toBeInTheDocument();
      expect(screen.queryByText(/gentle retries|practiced \\d/i)).not.toBeInTheDocument();
    }
  });

  it("records guided progression as participation, not verified performance", () => {
    const onComplete = vi.fn();
    const onInteraction = vi.fn();
    render(
      <PlaygroundEngine
        game={playgroundGame("bench")}
        onInteraction={onInteraction}
        onComplete={onComplete}
      />,
    );

    for (let step = 0; step < 4; step += 1) {
      fireEvent.click(screen.getByRole("button", {
        name: step === 3 ? "Finish the game" : "Next step",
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
    expect(metrics.attemptsBySkill).toBeUndefined();
    expect(metrics.observations.join(" ")).toMatch(/did not observe or verify/i);
    expect(metrics.observations.join(" ")).toMatch(/not scored for motor performance/i);
  });
});
