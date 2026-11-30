import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { activeGames } from "@/data/games";
import GameEngineView from "@/components/game/GameEngineView";
import { LanguageProvider } from "@/context/LanguageContext";

afterEach(() => {
  cleanup();
  localStorage.removeItem("playground-life-language");
});

function actionWordsGame() {
  const game = activeGames.find((entry) => entry.name === "Action Words: Move & Copy");
  if (!game) throw new Error("Action Words must be active after its dedicated implementation");
  return game;
}

describe("Action Words: Move & Copy", () => {
  it("offers caregiver modelling, child choice, replay, and honest unscored evidence", () => {
    const onComplete = vi.fn();
    const onInteraction = vi.fn();
    render(<GameEngineView game={actionWordsGame()} onInteraction={onInteraction} onComplete={onComplete} />);

    expect(screen.getByTestId("action-imitation-activity")).toBeInTheDocument();
    expect(screen.getAllByTestId(/^action-imitation-choice-/)).toHaveLength(6);
    expect(screen.getByText(/There is no rush/)).toBeInTheDocument();

    fireEvent.click(screen.getByTestId("action-imitation-choice-wave"));
    expect(screen.getByTestId("action-imitation-step")).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Wave hello" })).toBeInTheDocument();

    fireEvent.click(screen.getByTestId("action-imitation-adult-model"));
    expect(screen.getByTestId("action-imitation-adult-model")).toBeDisabled();
    fireEvent.click(screen.getByTestId("action-imitation-replay"));
    fireEvent.click(screen.getByTestId("action-imitation-tried"));

    expect(screen.getByTestId("action-imitation-picker")).toBeInTheDocument();
    fireEvent.click(screen.getByTestId("action-imitation-choice-clap"));
    fireEvent.click(screen.getByTestId("action-imitation-watch"));
    fireEvent.click(screen.getByTestId("action-imitation-finish"));

    expect(onComplete).toHaveBeenCalledTimes(1);
    const [score, socialScore, metrics] = onComplete.mock.calls[0];
    expect(score).toBe(0);
    expect(socialScore).toBeUndefined();
    expect(metrics).toMatchObject({
      completedSuccessfully: false,
      trials: 0,
      correctTrials: 0,
      errors: 0,
      accuracy: 0,
      masteryThreshold: 100,
    });
    expect(metrics.observations.join(" ")).toMatch(/child-selected 'I tried it'.*not verified imitation/i);
    expect(metrics.observations.join(" ")).toMatch(/does not observe physical movement/i);
    expect(metrics.trace.events.find((event: { type: string }) => event.type === "caregiver_model_confirmed")?.source).toBe("caregiver");
    expect(metrics.trace.events.find((event: { type: string }) => event.type === "child_chose_try")?.source).toBe("child");
    expect(metrics.trace.events.find((event: { type: string }) => event.type === "child_chose_watch")?.source).toBe("child");
    expect(onInteraction).toHaveBeenCalledTimes(5);
  });

  it("allows help, a different action, a break, and finishing without trying a movement", () => {
    const onComplete = vi.fn();
    render(<GameEngineView game={actionWordsGame()} onInteraction={vi.fn()} onComplete={onComplete} />);

    fireEvent.click(screen.getByTestId("action-imitation-choice-reach"));
    fireEvent.click(screen.getByTestId("action-imitation-help"));
    expect(screen.getByRole("status")).toHaveTextContent("A grown-up can help");

    fireEvent.click(screen.getByTestId("action-imitation-another"));
    expect(screen.getByTestId("action-imitation-picker")).toBeInTheDocument();

    fireEvent.click(screen.getByTestId("action-imitation-break-button"));
    expect(screen.getByTestId("action-imitation-break")).toBeInTheDocument();
    fireEvent.click(screen.getByTestId("action-imitation-resume"));
    fireEvent.click(screen.getByTestId("action-imitation-finish"));

    expect(onComplete).toHaveBeenCalledTimes(1);
    expect(onComplete.mock.calls[0][2].trials).toBe(0);
    expect(onComplete.mock.calls[0][2].trace.events.some((event: { type: string }) => event.type === "child_requested_break")).toBe(true);
  });

  it("renders Albanian movement choices and child-facing prompts", () => {
    localStorage.setItem("playground-life-language", "sq");
    render(
      <LanguageProvider>
        <GameEngineView game={actionWordsGame()} onInteraction={vi.fn()} onComplete={vi.fn()} />
      </LanguageProvider>
    );

    expect(screen.getByRole("heading", { name: "Aventurë me lëvizje" })).toBeInTheDocument();
    fireEvent.click(screen.getByTestId("action-imitation-choice-wave"));
    expect(screen.getByRole("heading", { name: "Përshëndet me dorë" })).toBeInTheDocument();
    expect(screen.getByText(/Mund të lëvizësh edhe vetëm gishtat/)).toBeInTheDocument();
    expect(screen.getByTestId("action-imitation-tried")).toHaveTextContent("E provova");
  });
});
