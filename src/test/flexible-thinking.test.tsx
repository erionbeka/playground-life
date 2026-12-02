import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { allGames, GameConfig } from "@/data/games";
import FlexibleThinkingEngine from "@/components/game/engines/FlexibleThinkingEngine";
import { LanguageProvider } from "@/context/LanguageContext";

const flexibleGames = allGames.filter((game) => game.engine === "flexible");

const ENTITLED_LABELS = ["Give it some space", "Ask an adult", "Say no thank you", "Take a break", "Use my AAC to ask", "Use a gesture"];

async function advance(ms: number) {
  await act(async () => {
    vi.advanceTimersByTime(ms);
  });
}

function renderFlexibleGame(game: GameConfig, onComplete = vi.fn()) {
  const utils = render(<FlexibleThinkingEngine game={game} onInteraction={vi.fn()} onComplete={onComplete} />);
  return { ...utils, onComplete };
}

async function finishByClickingAnyOption(game: GameConfig) {
  const onComplete = vi.fn();
  renderFlexibleGame(game, onComplete);
  let safety = 0;
  while (!onComplete.mock.calls.length && safety < 14) {
    const choice = screen.getAllByRole("button").find((button) => button.hasAttribute("aria-pressed"));
    if (!choice) break;
    fireEvent.click(choice);
    const continueButton = screen.queryByRole("button", { name: /^(continue|finish activity)$/i });
    if (continueButton && !(continueButton as HTMLButtonElement).disabled) fireEvent.click(continueButton);
    await advance(300);
    safety += 1;
  }
  return onComplete;
}

describe("flexible thinking engine", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.spyOn(Math, "random").mockReturnValue(0);
  });

  afterEach(() => {
    cleanup();
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it("has the five planned catalog entries and a scenario behind each", () => {
    const names = flexibleGames.map((game) => game.name);
    expect(names).toEqual(
      expect.arrayContaining([
        "Plan B Practice",
        "Change of Plans",
        "A New Way To Do It",
        "When Things Change",
        "Try A Different Way",
      ]),
    );
    expect(flexibleGames.length).toBe(5);
    for (const game of flexibleGames) {
      expect(String(game.config.theme)).toBeTruthy();
    }
  });

  it("launches and completes every catalog flexible game with any choice", async () => {
    expect(flexibleGames.length).toBeGreaterThan(0);
    for (const game of flexibleGames) {
      const onComplete = await finishByClickingAnyOption(game);
      expect(onComplete).toHaveBeenCalledTimes(1);
      cleanup();
    }
  });

  it("only offers entitled alternatives inside a changed-plan scenario", () => {
    const game = flexibleGames[0];
    renderFlexibleGame(game);

    expect(screen.getByText(/plan was/i)).toBeTruthy();
    const optionButtons = screen.getAllByRole("button").filter((button) => button.hasAttribute("aria-pressed"));
    expect(optionButtons).toHaveLength(4);
    for (const button of optionButtons) {
      const label = (button.getAttribute("aria-label") || "").toLowerCase();
      expect(ENTITLED_LABELS.map((item) => item.toLowerCase())).toContain(label);
    }
  });

  it("has no single forced answer and never calls an option wrong", async () => {
    const game = flexibleGames[0];
    renderFlexibleGame(game);

    const firstButtons = screen.getAllByRole("button");
    const firstNames = firstButtons.map((button) => button.textContent || button.getAttribute("aria-label") || "");
    fireEvent.click(firstButtons[0]);
    await advance(300);

    const secondButtons = screen.getAllByRole("button");
    expect(secondButtons.length).toBeGreaterThan(0);
    const secondNames = secondButtons.map((button) => button.textContent || button.getAttribute("aria-label") || "");
    expect(secondNames.length).toBeGreaterThanOrEqual(firstNames.length - 1);

    expect(screen.queryByText(/correct|incorrect|wrong|mistake|right answer/i)).toBeNull();
  });

  it("offers a safe 'I need to stop' exit that completes the session", async () => {
    const game = flexibleGames[0];
    const onComplete = vi.fn();
    renderFlexibleGame(game, onComplete);

    fireEvent.click(screen.getByRole("button", { name: /stop/i }));
    await advance(300);
    expect(onComplete).toHaveBeenCalledTimes(1);
  });

  it("lets a child revise a choice before continuing and records no scored trials", () => {
    const game = flexibleGames[0];
    const onComplete = vi.fn();
    renderFlexibleGame(game, onComplete);

    const firstChoice = screen.getByRole("button", { name: "Ask an adult" });
    fireEvent.click(firstChoice);
    expect(firstChoice).toHaveAttribute("aria-pressed", "true");

    const revisedChoice = screen.getByRole("button", { name: "Give it some space" });
    fireEvent.click(revisedChoice);
    expect(revisedChoice).toHaveAttribute("aria-pressed", "true");
    expect(firstChoice).toHaveAttribute("aria-pressed", "false");
    expect(onComplete).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole("button", { name: "Continue" }));
    expect(screen.getByText(/scissors/i)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Use a gesture" }));
    fireEvent.click(screen.getByRole("button", { name: "Finish activity" }));

    expect(onComplete).toHaveBeenCalledTimes(1);
    expect(onComplete.mock.calls[0][2]).toEqual(expect.objectContaining({
      trials: 0, correctTrials: 0, errors: 0, accuracy: 0,
      trace: expect.objectContaining({
        trials: [],
        events: expect.arrayContaining([
          expect.objectContaining({ type: "flexible_choice_revised" }),
          expect.objectContaining({ type: "flexible_scenario_choice_finalized" }),
        ]),
      }),
    }));
  });

  it("renders core child-facing controls in Albanian", () => {
    const previousLanguage = localStorage.getItem("playground-life-language");
    localStorage.setItem("playground-life-language", "sq");
    try {
      const game = flexibleGames[0];
      render(
        <LanguageProvider>
          <FlexibleThinkingEngine game={game} onInteraction={vi.fn()} onComplete={vi.fn()} />
        </LanguageProvider>,
      );
      expect(screen.getByText("Kur planet ndryshojnë")).toBeInTheDocument();
      expect(screen.getByRole("button", { name: "Lëri pak hapësirë" })).toBeInTheDocument();
      expect(screen.getByRole("button", { name: "Ndalu për tani" })).toBeInTheDocument();
    } finally {
      if (previousLanguage === null) localStorage.removeItem("playground-life-language");
      else localStorage.setItem("playground-life-language", previousLanguage);
    }
  });

  it("never times out on its own and keeps options available", async () => {
    const game = flexibleGames[0];
    const onComplete = vi.fn();
    renderFlexibleGame(game, onComplete);

    expect(screen.queryByText(/⏱/)).toBeNull();
    expect(screen.queryByText(/seconds? left/i)).toBeNull();

    await advance(31000);
    expect(onComplete).not.toHaveBeenCalled();
    expect(screen.getAllByRole("button").length).toBeGreaterThan(0);
  });
});