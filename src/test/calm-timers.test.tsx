import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { allGames } from "@/data/games";
import TappingEngine from "@/components/game/engines/TappingEngine";
import TracingEngine from "@/components/game/engines/TracingEngine";

type GameEntry = (typeof allGames)[number];

function tappingGame(): GameEntry {
  const game = allGames.find((entry) => entry.engine === "tapping" && entry.config.theme === "bubbles");
  if (!game) throw new Error("no bubbles tapping game found");
  return game;
}

function tracingGame(): GameEntry {
  const game = allGames.find((entry) => entry.engine === "tracing");
  if (!game) throw new Error("no tracing game found");
  return game;
}

function withHighSupport(game: GameEntry): GameEntry {
  return { ...game, config: { ...game.config, supportLevel: "high" } };
}

async function advance(ms: number) {
  await act(async () => {
    vi.advanceTimersByTime(ms);
  });
}

describe("child-paced tapping and tracing", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.spyOn(Math, "random").mockReturnValue(0);
  });

  afterEach(() => {
    cleanup();
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it("tapping keeps targets available and waits for the child to finish", async () => {
    const onComplete = vi.fn();
    render(<TappingEngine game={tappingGame()} onInteraction={vi.fn()} onComplete={onComplete} />);

    const field = screen.getByRole("region", { name: "Target field" });
    const targets = within(field).getAllByRole("button");
    expect(targets.length).toBeGreaterThan(0);
    expect(screen.queryByText(/⏱|countdown|time remaining|seconds left/i)).toBeNull();

    await advance(300_000);
    expect(onComplete).not.toHaveBeenCalled();
    expect(within(field).getAllByRole("button").length).toBe(targets.length);

    fireEvent.click(screen.getByRole("button", { name: "Finish activity" }));
    expect(onComplete).toHaveBeenCalledTimes(1);
    expect(onComplete.mock.calls[0][2]).toEqual(expect.objectContaining({ completedSuccessfully: true }));
  });

  it("tapping records a child-chosen stop without marking completion", () => {
    const onComplete = vi.fn();
    render(<TappingEngine game={tappingGame()} onInteraction={vi.fn()} onComplete={onComplete} />);

    fireEvent.click(screen.getByRole("button", { name: "Stop for now" }));
    expect(onComplete).toHaveBeenCalledTimes(1);
    expect(onComplete.mock.calls[0][2]).toEqual(expect.objectContaining({ completedSuccessfully: false }));
  });

  it("tracing has no countdown or timeout and waits for a child-chosen finish", async () => {
    const onComplete = vi.fn();
    render(<TracingEngine game={tracingGame()} onInteraction={vi.fn()} onComplete={onComplete} />);

    expect(screen.getByRole("group", { name: /path/i })).toBeInTheDocument();
    expect(screen.queryByText(/⏱|countdown|time remaining|seconds left/i)).toBeNull();
    await advance(300_000);
    expect(onComplete).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole("button", { name: "Finish" }));
    expect(onComplete).toHaveBeenCalledTimes(1);
    expect(onComplete.mock.calls[0][2]).toEqual(expect.objectContaining({ completedSuccessfully: true }));
  });

  it("tracing records a child-chosen stop without marking completion", () => {
    const onComplete = vi.fn();
    render(<TracingEngine game={tracingGame()} onInteraction={vi.fn()} onComplete={onComplete} />);

    fireEvent.click(screen.getByRole("button", { name: "Stop for now" }));
    expect(onComplete).toHaveBeenCalledTimes(1);
    expect(onComplete.mock.calls[0][2]).toEqual(expect.objectContaining({ completedSuccessfully: false }));
  });

  it("high support keeps the same child-controlled controls without countdown chips", () => {
    const tappingComplete = vi.fn();
    const tracingComplete = vi.fn();
    render(<TappingEngine game={withHighSupport(tappingGame())} onInteraction={vi.fn()} onComplete={tappingComplete} />);
    render(<TracingEngine game={withHighSupport(tracingGame())} onInteraction={vi.fn()} onComplete={tracingComplete} />);

    expect(screen.queryByText(/⏱|countdown|time remaining|seconds left/i)).toBeNull();
    expect(screen.getByRole("button", { name: "Finish activity" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Finish" })).toBeInTheDocument();
    expect(tappingComplete).not.toHaveBeenCalled();
    expect(tracingComplete).not.toHaveBeenCalled();
  });
});
