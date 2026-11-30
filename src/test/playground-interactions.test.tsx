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

describe("interactive playground adventure", () => {
  it("offers meaningful choices for every playground activity", () => {
    for (const engine of PLAYGROUND_ENGINES) {
      cleanup();
      const game = playgroundGame(engine);
      render(
        <PlaygroundEngine
          game={game}
          onInteraction={vi.fn()}
          onComplete={vi.fn()}
        />,
      );

      if (game.config.theme === "beach") {
        expect(screen.getByText("Make your own picture in the sand")).toBeInTheDocument();
        expect(screen.getByTestId("sandy-add-circle")).toBeInTheDocument();
        expect(screen.getByTestId("sandy-add-triangle")).toBeInTheDocument();
        expect(screen.queryByTestId("play-choice-option")).not.toBeInTheDocument();
      } else if (engine === "slide") {
        expect(screen.getByTestId("slide-fun-activity")).toBeInTheDocument();
        expect(screen.getByTestId("slide-ask-turn")).toBeInTheDocument();
        expect(screen.getByTestId("slide-wait-clear")).toBeInTheDocument();
        expect(screen.queryByTestId("play-choice-option")).not.toBeInTheDocument();
      } else if (engine === "bench") {
        expect(screen.getByTestId("bench-buddies-activity")).toBeInTheDocument();
        expect(screen.getByTestId("bench-invite")).toBeInTheDocument();
        expect(screen.getByTestId("bench-quiet")).toBeInTheDocument();
        expect(screen.queryByTestId("play-choice-option")).not.toBeInTheDocument();
      } else {
        expect(screen.getByText(/Scene 1 of \d/i)).toBeInTheDocument();
        expect(screen.getAllByTestId("play-choice-option").length).toBeGreaterThanOrEqual(3);
        expect(screen.queryByRole("button", { name: "Continue play" })).not.toBeInTheDocument();
      }
      expect(screen.queryByRole("button", { name: /act out:/i })).not.toBeInTheDocument();
    }
  });

  it("records cooperative bench-play choices as unscored participation", () => {
    const onComplete = vi.fn();
    const onInteraction = vi.fn();
    render(
      <PlaygroundEngine
        game={playgroundGame("bench")}
        onInteraction={onInteraction}
        onComplete={onComplete}
      />,
    );

    fireEvent.click(screen.getByTestId("bench-invite"));
    fireEvent.click(screen.getByTestId("bench-suggest"));
    fireEvent.click(screen.getByTestId("bench-add-idea"));
    fireEvent.click(screen.getByTestId("bench-finish"));

    expect(onComplete).toHaveBeenCalledTimes(1);
    const [score, socialScore, metrics] = onComplete.mock.calls[0];
    expect(score).toBe(0);
    expect(socialScore).toBeUndefined();
    expect(metrics).toMatchObject({ trials: 0, correctTrials: 0, errors: 0, accuracy: 0 });
    expect(metrics.observations.join(" ")).toMatch(/did not observe a real interaction/i);
    expect(onInteraction).toHaveBeenCalledTimes(4);
  });t { cleanup, fireEvent, render, screen } from "@testing-library/react";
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

describe("interactive playground adventure", () => {
  it("offers meaningful choices for every playground activity", () => {
    for (const engine of PLAYGROUND_ENGINES) {
      cleanup();
      const game = playgroundGame(engine);
      render(
        <PlaygroundEngine
          game={game}
          onInteraction={vi.fn()}
          onComplete={vi.fn()}
        />,
      );

      if (game.config.theme === "beach") {
        expect(screen.getByText("Make your own picture in the sand")).toBeInTheDocument();
        expect(screen.getByTestId("sandy-add-circle")).toBeInTheDocument();
        expect(screen.getByTestId("sandy-add-triangle")).toBeInTheDocument();
        expect(screen.queryByTestId("play-choice-option")).not.toBeInTheDocument();
      } else if (engine === "slide") {
        expect(screen.getByTestId("slide-fun-activity")).toBeInTheDocument();
        expect(screen.getByTestId("slide-ask-turn")).toBeInTheDocument();
        expect(screen.getByTestId("slide-wait-clear")).toBeInTheDocument();
        expect(screen.queryByTestId("play-choice-option")).not.toBeInTheDocument();
      } else {
        expect(screen.getByText(/Scene 1 of \d/i)).toBeInTheDocument();
        expect(screen.getAllByTestId("play-choice-option").length).toBeGreaterThanOrEqual(3);
        expect(screen.queryByRole("button", { name: "Continue play" })).not.toBeInTheDocument();
      }
      expect(screen.queryByRole("button", { name: /act out:/i })).not.toBeInTheDocument();
    }
  });

  it("records cooperative bench-play choices as unscored participation", () => {
    const onComplete = vi.fn();
    const onInteraction = vi.fn();
    render(
      <PlaygroundEngine
        game={playgroundGame("bench")}
        onInteraction={onInteraction}
        onComplete={onComplete}
      />,
    );

    fireEvent.click(screen.getByTestId("bench-invite"));
    fireEvent.click(screen.getByTestId("bench-suggest"));
    fireEvent.click(screen.getByTestId("bench-add-idea"));
    fireEvent.click(screen.getByTestId("bench-finish"));

    expect(onComplete).toHaveBeenCalledTimes(1);
    const [score, socialScore, metrics] = onComplete.mock.calls[0];
    expect(score).toBe(0);
    expect(socialScore).toBeUndefined();
    expect(metrics).toMatchObject({ trials: 0, correctTrials: 0, errors: 0, accuracy: 0 });
    expect(metrics.observations.join(" ")).toMatch(/did not observe a real interaction/i);
    expect(onInteraction).toHaveBeenCalledTimes(4);
  });
});
