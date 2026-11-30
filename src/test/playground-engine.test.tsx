import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import PlaygroundEngine from "@/components/game/engines/PlaygroundEngine";
import { allGames } from "@/data/games";
import { LanguageProvider } from "@/context/LanguageContext";

function playgroundGame() {
  const game = allGames.find((candidate) => candidate.engine === "bench");
  if (!game) throw new Error("no catalog playground game");
  return { ...game, config: { ...game.config, theme: "bench" } };
}

function seesawGame() {
  const game = allGames.find((candidate) => candidate.name === "See-Saw Balance");
  if (!game) throw new Error("no See-Saw Balance catalog game");
  return { ...game, config: { ...game.config, theme: "seesaw" } };
}

function swingGame() {
  const game = allGames.find((candidate) => candidate.name === "Swing Together");
  if (!game) throw new Error("no Swing Together catalog game");
  return { ...game, config: { ...game.config, theme: "swings" } };
}

afterEach(() => {\n  cleanup();\n  localStorage.removeItem("playground-life-language");\n});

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


describe("See-Saw Balance interactive activity", () => {
  it("models lever balance as the child places, moves, collaborates, and undoes", () => {
    const onComplete = vi.fn();
    const onInteraction = vi.fn();
    render(<PlaygroundEngine game={seesawGame()} onInteraction={onInteraction} onComplete={onComplete} />);

    expect(screen.getByTestId("seesaw-balance-activity")).toBeInTheDocument();
    expect(screen.queryByTestId("play-choice-option")).not.toBeInTheDocument();
    expect(screen.getByTestId("seesaw-balance-status")).toHaveTextContent("Place your character to start exploring.");

    fireEvent.click(screen.getByTestId("seesaw-place-middle"));
    expect(screen.getByTestId("seesaw-balance-status")).toHaveTextContent("The seesaw is level!");

    fireEvent.click(screen.getByTestId("seesaw-move-farther"));
    expect(screen.getByTestId("seesaw-balance-status")).toHaveTextContent("Your side is lower.");

    fireEvent.click(screen.getByTestId("seesaw-friend-decline"));
    expect(screen.getByTestId("seesaw-balance-status")).toHaveTextContent("Your side is lower.");

    fireEvent.click(screen.getByTestId("seesaw-friend-accept"));
    expect(screen.getByTestId("seesaw-balance-status")).toHaveTextContent("The seesaw is level!");

    fireEvent.click(screen.getByTestId("seesaw-move-closer"));
    expect(screen.getByTestId("seesaw-balance-status")).toHaveTextContent("Your friend's side is lower.");

    fireEvent.click(screen.getByTestId("seesaw-undo"));
    expect(screen.getByTestId("seesaw-balance-status")).toHaveTextContent("The seesaw is level!");

    fireEvent.click(screen.getByTestId("seesaw-finish"));
    expect(onComplete).toHaveBeenCalledTimes(1);
    const [score, socialScore, metrics] = onComplete.mock.calls[0];
    expect(score).toBe(0);
    expect(socialScore).toBeUndefined();
    expect(metrics).toMatchObject({ completedSuccessfully: true, trials: 0, correctTrials: 0, errors: 0, accuracy: 0 });
    expect(metrics.observations.join(" ")).toMatch(/balanced in simulation: yes/i);
    expect(metrics.observations.join(" ")).toMatch(/does not assess physical balance/i);
    expect(onInteraction).toHaveBeenCalledTimes(7);
  });

  it("uses character weight in the lever calculation and allows an early finish", () => {
    const onComplete = vi.fn();
    render(<PlaygroundEngine game={seesawGame()} onInteraction={vi.fn()} onComplete={onComplete} />);

    fireEvent.click(screen.getByTestId("seesaw-weight-heavy"));
    fireEvent.click(screen.getByTestId("seesaw-place-near"));
    expect(screen.getByTestId("seesaw-balance-status")).toHaveTextContent("The seesaw is level!");

    fireEvent.click(screen.getByTestId("seesaw-finish"));
    expect(onComplete).toHaveBeenCalledTimes(1);
    expect(onComplete.mock.calls[0][2].trials).toBe(0);
  });

  it("resets the arrangement and lets the child undo that reset", () => {
    const onComplete = vi.fn();
    render(<PlaygroundEngine game={seesawGame()} onInteraction={vi.fn()} onComplete={onComplete} />);

    fireEvent.click(screen.getByTestId("seesaw-place-far"));
    expect(screen.getByTestId("seesaw-balance-status")).toHaveTextContent("Your side is lower.");
    fireEvent.click(screen.getByTestId("seesaw-reset"));
    expect(screen.getByTestId("seesaw-balance-status")).toHaveTextContent("Place your character to start exploring.");
    fireEvent.click(screen.getByTestId("seesaw-undo"));
    expect(screen.getByTestId("seesaw-balance-status")).toHaveTextContent("Your side is lower.");

    fireEvent.click(screen.getByTestId("seesaw-finish"));
    expect(onComplete).toHaveBeenCalledTimes(1);
  });

  it("renders the dedicated controls in Albanian", () => {
    localStorage.setItem("playground-life-language", "sq");
    const onComplete = vi.fn();
    render(
      <LanguageProvider>
        <PlaygroundEngine game={seesawGame()} onInteraction={vi.fn()} onComplete={onComplete} />
      </LanguageProvider>
    );

    expect(screen.getByRole("heading", { name: "Luhatësja në ekuilibër" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Afër boshtit/ })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Në gjysmë të dërrasës/ })).toBeInTheDocument();
  });

  it("can finish before placing a character without inventing a performance result", () => {
    const onComplete = vi.fn();
    render(<PlaygroundEngine game={seesawGame()} onInteraction={vi.fn()} onComplete={onComplete} />);

    fireEvent.click(screen.getByTestId("seesaw-finish"));
    expect(onComplete).toHaveBeenCalledTimes(1);
    expect(onComplete.mock.calls[0][2].observations.join(" ")).toMatch(/character placed: no/i);
    expect(onComplete.mock.calls[0][2].accuracy).toBe(0);
  });
});
