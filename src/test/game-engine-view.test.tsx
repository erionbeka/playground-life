import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { activeGames, type GameConfig } from "@/data/games";
import GameEngineView, { ENGINE_COMPONENTS } from "@/components/game/GameEngineView";

describe("GameEngineView registry safety", () => {
  it("has a dedicated engine for every active catalog game", () => {
    for (const game of activeGames) {
      expect(ENGINE_COMPONENTS[game.engine], `${game.id} (${game.name}) uses unregistered engine "${game.engine}"`).toBeDefined();
    }
  });

  it("shows an accessible unavailable state instead of completing a fake generic activity", () => {
    const onComplete = vi.fn();
    const game = {
      id: "unknown-engine-regression",
      name: "Test activity",
      emoji: "🧩",
      category: "playground",
      engine: "not-a-real-engine",
      description: "This must never become a five-tap placeholder.",
      skills: [],
      difficulty: "easy",
      estimatedMinutes: 1,
      supportsShared: false,
      supportsMultiplayer: false,
      config: {},
    } as unknown as GameConfig;

    render(<GameEngineView game={game} onInteraction={vi.fn()} onComplete={onComplete} />);

    const unavailable = screen.getByRole("alert");
    expect(unavailable).toHaveAttribute("data-engine-key", "not-a-real-engine");
    expect(unavailable).toHaveTextContent("This game is temporarily unavailable");
    expect(unavailable).toHaveTextContent("Test activity");
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
    expect(onComplete).not.toHaveBeenCalled();
  });
});
