import { fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import SocialStoryEngine from "@/components/game/engines/SocialStoryEngine";
import type { GameConfig } from "@/data/games";

vi.mock("@/lib/speech", () => ({ speak: vi.fn() }));
vi.mock("@/components/game/useGameAudio", () => ({
  useGameAudio: () => ({ playCelebrationSound: vi.fn(), playTapSound: vi.fn() }),
}));
vi.mock("@/components/game/Juice", () => ({
  BurstLayer: () => null,
  useBursts: () => ({ bursts: [], fireBurst: vi.fn() }),
}));

function makeGame(): GameConfig {
  return {
    id: "social-story-evidence-test",
    name: "Blob's Social Adventure",
    emoji: "🚒",
    category: "social",
    engine: "social-story",
    description: "Explore everyday play situations.",
    skills: ["social problem solving"],
    difficulty: "easy",
    estimatedMinutes: 3,
    supportsShared: true,
    supportsMultiplayer: false,
    config: {},
  };
}

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe("SocialStoryEngine", () => {
  it("lets a child reconsider an unsafe action and continue without scoring social ability", () => {
    const onComplete = vi.fn();
    render(
      <SocialStoryEngine
        game={makeGame()}
        onInteraction={vi.fn()}
        onComplete={onComplete}
      />,
    );

    fireEvent.click(screen.getByRole("button", { name: /Grab the toy away/i }));
    expect(screen.getByRole("status")).toHaveTextContent(/Sam holds the truck close/i);
    expect(screen.getByRole("status")).toHaveTextContent(/What happens next/i);
    expect(screen.getByRole("button", { name: "Continue story" })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Continue story" }));

    expect(screen.getByRole("heading", { name: "Waiting Patiently" })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /Push ahead in line/i }));
    expect(screen.getByRole("status")).toHaveTextContent(/The friends pause and make room again/i);
    fireEvent.click(screen.getByRole("button", { name: "Continue story" }));

    fireEvent.click(screen.getByRole("button", { name: /Ask for one more minute/i }));
    expect(screen.getByRole("status")).toHaveTextContent(/one last building step/i);
    fireEvent.click(screen.getByRole("button", { name: "Continue story" }));

    expect(onComplete).toHaveBeenCalledTimes(1);
    expect(onComplete.mock.calls[0][0]).toBe(0);
    const metrics = onComplete.mock.calls[0][2];
    expect(metrics).toEqual(expect.objectContaining({
      trials: 0,
      correctTrials: 0,
      errors: 0,
      accuracy: 0,
      completedSuccessfully: true,
    }));
    expect(metrics.trace.trials).toHaveLength(0);
    expect(metrics.trace.events).toEqual(expect.arrayContaining([
      expect.objectContaining({ type: "social_story_choice" }),
      expect.objectContaining({ type: "social_story_scene_continued" }),
    ]));
    expect(metrics.observations.join(" ")).toMatch(/does not score social ability/i);
  });
});
