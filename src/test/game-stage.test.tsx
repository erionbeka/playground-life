import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import GameStage from "@/components/game/GameStage";
import { updateSensory } from "@/lib/sensory";

beforeEach(() => {
  updateSensory({ calmMode: false });
});

afterEach(() => {
  cleanup();
  updateSensory({ calmMode: false });
});

describe("GameStage", () => {
  it("provides a named main play area around the game content", () => {
    render(
      <GameStage label="Sound Memory play area">
        <h2>Collect the sounds</h2>
      </GameStage>,
    );

    expect(screen.getByRole("main", { name: "Sound Memory play area" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Collect the sounds" })).toBeInTheDocument();
  });

  it("reflects calm mode without changing or hiding game content", () => {
    updateSensory({ calmMode: true });

    render(
      <GameStage label="Listen and choose play area">
        <button type="button">Choose the ball</button>
      </GameStage>,
    );

    const stage = screen.getByRole("main", { name: "Listen and choose play area" });
    expect(stage).toHaveAttribute("data-calm-mode", "true");
    expect(screen.getByRole("button", { name: "Choose the ball" })).toBeInTheDocument();
  });
});
