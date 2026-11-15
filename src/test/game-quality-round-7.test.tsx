import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import BuildingEngine, { getBuildTemplate } from "@/components/game/engines/BuildingEngine";
import MatchingEngine from "@/components/game/engines/MatchingEngine";
import { GameConfig } from "@/data/games";

const base: GameConfig = {
  id: "round-seven-game",
  name: "Build a House",
  emoji: "🏠",
  category: "building",
  engine: "building",
  description: "Build a scene",
  skills: ["visual-motor"],
  difficulty: "easy",
  estimatedMinutes: 3,
  supportsShared: false,
  supportsMultiplayer: false,
  config: { scene: "house" },
};

beforeEach(() => vi.useFakeTimers());
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe("Building gameplay feedback", () => {
  it("gives clear, accessible feedback after an incorrect piece and a correct placement", () => {
    const game = { ...base, config: { scene: "house" } };
    render(<BuildingEngine game={game} onInteraction={vi.fn()} onComplete={vi.fn()} />);

    fireEvent.click(screen.getByRole("button", { name: "piece /\\" }));
    expect(screen.getByRole("status")).toHaveTextContent(/try another one/i);

    fireEvent.click(screen.getByRole("button", { name: "piece []" }));
    expect(screen.getByRole("status")).toHaveTextContent(/nice placing/i);
  });

  it("completes the full build sequence", () => {
    const game = { ...base, config: { scene: "house" } };
    const onComplete = vi.fn();
    render(<BuildingEngine game={game} onInteraction={vi.fn()} onComplete={onComplete} />);

    for (const piece of getBuildTemplate(game.config)) {
      fireEvent.click(screen.getByRole("button", { name: `piece ${piece}` }));
    }

    expect(onComplete).toHaveBeenCalledTimes(1);
    expect(onComplete.mock.calls[0][0]).toBeGreaterThan(0);
  });
});

describe("Matching reduced-board integrity", () => {
  it("keeps both cards of a pair when a smaller visible field is configured", async () => {
    vi.spyOn(Math, "random").mockReturnValue(0);
    const game: GameConfig = {
      ...base,
      id: "small-matching-board",
      name: "Find a Pair",
      engine: "matching",
      category: "matching",
      config: { theme: "animals", pairs: 4, variant: "flip", cardsVisible: 2 },
    };
    const onComplete = vi.fn();
    const { container } = render(
      <MatchingEngine game={game} onInteraction={vi.fn()} onComplete={onComplete} />,
    );
    const cards = Array.from(container.querySelectorAll("button"));
    expect(cards).toHaveLength(2);

    fireEvent.click(cards[0]);
    fireEvent.click(cards[1]);
    await act(async () => {
      vi.advanceTimersByTime(600);
    });

    expect(onComplete).toHaveBeenCalledTimes(1);
  });
});
