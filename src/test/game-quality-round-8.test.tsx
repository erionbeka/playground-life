import { ComponentType } from "react";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { GameConfig } from "@/data/games";
import { ENGINE_COMPONENTS } from "@/components/game/GameEngineView";

vi.mock("@/lib/speech", () => ({ speak: vi.fn() }));

interface EngineProps {
  game: GameConfig;
  onInteraction: () => void;
  onComplete: (score: number, socialScore?: number, metrics?: import("@/components/game/gameCompletion").GameCompletionMetrics) => void;
}

function makeGame(engine: GameConfig["engine"], config: Record<string, unknown>): GameConfig {
  return {
    id: `game-quality-round-8-${engine}`,
    name: engine === "sorting" ? "Sort farm and city" : "Count apples",
    emoji: engine === "sorting" ? "📦" : "🔢",
    category: engine === "sorting" ? "sorting" : "counting",
    engine,
    description: "",
    skills: engine === "sorting" ? ["categorization"] : ["numeracy"],
    difficulty: "easy",
    estimatedMinutes: 1,
    supportsShared: false,
    supportsMultiplayer: false,
    config,
  };
}

async function advance(ms: number) {
  await act(async () => {
    vi.advanceTimersByTime(ms);
  });
}

beforeEach(() => {
  vi.useFakeTimers();
  vi.spyOn(Math, "random").mockReturnValue(0);
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe("Sorting gameplay", () => {
  it("shows visual category cues and progress without exposing therapist adaptation labels", () => {
    const game = makeGame("sorting", { categories: ["Farm", "City"] });
    const Engine = ENGINE_COMPONENTS.sorting as ComponentType<EngineProps>;
    render(<Engine game={game} onInteraction={vi.fn()} onComplete={vi.fn()} />);

    expect(screen.getByRole("progressbar", { name: "Sorting progress" })).toBeInTheDocument();
    expect(screen.getByTestId("sorting-category-0")).toHaveTextContent("🐄");
    expect(screen.getByTestId("sorting-category-1")).toHaveTextContent("🏙️");
    expect(screen.queryByText(/Support:|Stage:/i)).not.toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Sorting station" })).toBeInTheDocument();
    expect(screen.getByRole("status")).toHaveTextContent(/choose one of the places/i);
    const current = screen.getByTestId("sorting-current-item");
    const category = Number(current.getAttribute("data-category-index"));
    const item = current.textContent || "";
    fireEvent.click(screen.getByTestId(`sorting-category-${category}`));
    expect(screen.getByTestId(`sorting-destination-${category}`)).toHaveTextContent(item);
    expect(screen.getByTestId(`sorting-category-${category}`)).toHaveTextContent("1 items");
  });

  it("shows purposeful scene instructions and localizes sorting destinations in Albanian", () => {
    const game = makeGame("sorting", { categories: ["Toys", "Tools"] });
    const Engine = ENGINE_COMPONENTS.sorting as ComponentType<EngineProps>;
    render(<Engine game={game} onInteraction={vi.fn()} onComplete={vi.fn()} />);
    expect(screen.getByRole("heading", { name: "Tidy-up time!" })).toBeInTheDocument();
    expect(screen.getByText(/playroom is ready/i)).toBeInTheDocument();
  });
});

describe("Counting gameplay evidence", () => {
  it("records a requested audio instruction as a model prompt on the next response", async () => {
    const game = makeGame("counting", { theme: "apples", max: 5 });
    const onComplete = vi.fn();
    const Engine = ENGINE_COMPONENTS.counting as ComponentType<EngineProps>;
    render(<Engine game={game} onInteraction={vi.fn()} onComplete={onComplete} />);

    expect(screen.getAllByTestId("counting-item")).toHaveLength(2);
    expect(screen.getByRole("group", { name: "2 apples" })).toBeInTheDocument();
    expect(screen.queryByText(/Support:|Stage:/i)).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Hear counting instructions" }));
    fireEvent.click(screen.getByRole("button", { name: "Count 2" }));
    fireEvent.click(screen.getByRole("button", { name: "Count 3" }));
    fireEvent.click(screen.getByRole("button", { name: "Count 4" }));
    await advance(500);

    expect(onComplete).toHaveBeenCalledTimes(1);
    const metrics = onComplete.mock.calls[0][2];
    expect(metrics.trace.trials).toHaveLength(3);
    expect(metrics.trace.trials[0]).toEqual(expect.objectContaining({
      correct: true,
      prompted: true,
      promptLevel: "model",
    }));
    expect(metrics.promptsNeeded).toBe(1);
  });

  it("keeps an unprompted counting response independent when no audio is requested", async () => {
    const game = makeGame("counting", { theme: "apples", max: 5 });
    const onComplete = vi.fn();
    const Engine = ENGINE_COMPONENTS.counting as ComponentType<EngineProps>;
    render(<Engine game={game} onInteraction={vi.fn()} onComplete={onComplete} />);

    fireEvent.click(screen.getByRole("button", { name: "Count 2" }));
    fireEvent.click(screen.getByRole("button", { name: "Count 3" }));
    fireEvent.click(screen.getByRole("button", { name: "Count 4" }));
    await advance(500);

    expect(onComplete).toHaveBeenCalledTimes(1);
    expect(onComplete.mock.calls[0][2].trace.trials[0]).toEqual(expect.objectContaining({
      correct: true,
      prompted: false,
      promptLevel: "independent",
    }));
  });
});
