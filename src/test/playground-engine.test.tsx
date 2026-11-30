import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import PlaygroundEngine from "@/components/game/engines/PlaygroundEngine";
import { allGames } from "@/data/games";

function playgroundGame() {
  const game = allGames.find((candidate) => candidate.engine === "bench");
  if (!game) throw new Error("no catalog playground game");
  return { ...game, config: { ...game.config, theme: "bench" } };
}

function swingGame() {
  const game = allGames.find((candidate) => candidate.name === "Swing Together");
  if (!game) throw new Error("no Swing Together catalog game");
  return { ...game, config: { ...game.config, theme: "swings" } };
}

afterEach(cleanup);

describe("Bench Buddies playground activity", () => {
  it("uses the dedicated invitation and shared-play flow instead of legacy generic choices", () => {
    const onComplete = vi.fn();
    render(<PlaygroundEngine game={playgroundGame()} onInteraction={vi.fn()} onComplete={onComplete} />);

    expect(screen.getByTestId("bench-buddies-activity")).toBeInTheDocument();
    expect(screen.getByTestId("bench-invite")).toBeInTheDocument();
    expect(screen.queryByTestId("play-choice-option")).not.toBeInTheDocument();

    fireEvent.click(screen.getByTestId("bench-invite"));
    expect(screen.getByTestId("bench-accept")).toBeInTheDocument();
    fireEvent.click(screen.getByTestId("bench-accept"));
    expect(screen.getByRole("heading", { name: "Our shared activity: Look at a book" })).toBeInTheDocument();
    expect(onComplete).not.toHaveBeenCalled();
  });

  it("records child and modeled-friend turns as unscored participation", () => {
    const onComplete = vi.fn();
    const onInteraction = vi.fn();
    render(<PlaygroundEngine game={playgroundGame()} onInteraction={onInteraction} onComplete={onComplete} />);

    fireEvent.click(screen.getByTestId("bench-invite"));
    fireEvent.click(screen.getByTestId("bench-suggest"));
    fireEvent.click(screen.getByTestId("bench-add-idea"));

    expect(screen.getByTestId("bench-shared-activity")).toHaveTextContent("A sun");
    expect(screen.getByTestId("bench-shared-activity")).toHaveTextContent("A cloud");
    fireEvent.click(screen.getByTestId("bench-finish"));

    expect(onComplete).toHaveBeenCalledTimes(1);
    expect(onInteraction).toHaveBeenCalledTimes(4);
    const [score, socialScore, metrics] = onComplete.mock.calls[0];
    expect(score).toBe(0);
    expect(socialScore).toBeUndefined();
    expect(metrics).toMatchObject({ completedSuccessfully: true, trials: 0, correctTrials: 0, errors: 0, accuracy: 0 });
    expect(metrics.observations.join(" ")).toMatch(/did not observe a real interaction/i);
    expect(metrics.observations.join(" ")).toMatch(/not scored/i);
  });
});


describe("Swing Together playground activity", () => {
  it("uses a dedicated pace, rhythm, pause, and turn-choice routine", () => {
    const onComplete = vi.fn();
    const onInteraction = vi.fn();
    render(<PlaygroundEngine game={swingGame()} onInteraction={onInteraction} onComplete={onComplete} />);

    expect(screen.getByTestId("swing-together-activity")).toBeInTheDocument();
    expect(screen.queryByTestId("play-choice-option")).not.toBeInTheDocument();
    fireEvent.click(screen.getByTestId("swing-pace-steady"));
    fireEvent.click(screen.getByTestId("swing-ready"));
    fireEvent.click(screen.getByTestId("swing-count"));
    fireEvent.click(screen.getByTestId("swing-pause"));
    expect(screen.getByText("The swing is paused. You can choose what happens next.")).toBeInTheDocument();
    fireEvent.click(screen.getByTestId("swing-continue"));
    fireEvent.click(screen.getByTestId("swing-stop"));
    fireEvent.click(screen.getByTestId("swing-swap"));
    fireEvent.click(screen.getByTestId("swing-finish"));

    expect(onComplete).toHaveBeenCalledTimes(1);
    const [score, socialScore, metrics] = onComplete.mock.calls[0];
    expect(score).toBe(0);
    expect(socialScore).toBeUndefined();
    expect(metrics).toMatchObject({ completedSuccessfully: true, trials: 0, correctTrials: 0, errors: 0, accuracy: 0 });
    expect(metrics.observations.join(" ")).toMatch(/did not measure or observe physical swinging/i);
    expect(metrics.observations.join(" ")).toMatch(/not scored/i);
    expect(onInteraction).toHaveBeenCalledTimes(8);
  });

  it("allows the child to stop without swapping turns or completing the full routine", () => {
    const onComplete = vi.fn();
    render(<PlaygroundEngine game={swingGame()} onInteraction={vi.fn()} onComplete={onComplete} />);
    fireEvent.click(screen.getByTestId("swing-ready"));
    fireEvent.click(screen.getByTestId("swing-stop"));
    fireEvent.click(screen.getByTestId("swing-finish-now"));
    expect(onComplete).toHaveBeenCalledTimes(1);
    expect(onComplete.mock.calls[0][2].trials).toBe(0);
  });
});
