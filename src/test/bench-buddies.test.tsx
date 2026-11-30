import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { LanguageProvider } from "@/context/LanguageContext";
import BenchBuddiesActivity from "@/components/game/engines/BenchBuddiesActivity";
import { allGames } from "@/data/games";

vi.mock("@/lib/speech", () => ({ speak: vi.fn() }));

afterEach(() => {
  cleanup();
  localStorage.removeItem("playground-life-language");
});

function renderBench(language: "en" | "sq" = "en", onComplete = vi.fn()) {
  localStorage.setItem("playground-life-language", language);
  const game = allGames.find((entry) => entry.name === "Bench Buddies");
  if (!game) throw new Error("Bench Buddies catalog entry is missing");
  const onInteraction = vi.fn();
  render(
    <LanguageProvider>
      <BenchBuddiesActivity game={game} onInteraction={onInteraction} onComplete={onComplete} />
    </LanguageProvider>,
  );
  return { onComplete, onInteraction };
}

describe("Bench Buddies cooperative-play rehearsal", () => {
  it("models an invitation, shared activity negotiation, reciprocal turns, and unscored evidence", () => {
    const { onComplete, onInteraction } = renderBench();

    fireEvent.click(screen.getByTestId("bench-invite"));
    expect(screen.getByTestId("bench-accept")).toBeInTheDocument();
    fireEvent.click(screen.getByTestId("bench-accept"));
    expect(screen.getByRole("heading", { name: "Our shared activity: Look at a book" })).toBeInTheDocument();

    fireEvent.click(screen.getByTestId("bench-add-idea"));
    expect(screen.getByTestId("bench-shared-activity")).toHaveTextContent("Find an animal");
    expect(screen.getByTestId("bench-shared-activity")).toHaveTextContent("Find a funny character");
    fireEvent.click(screen.getByTestId("bench-add-idea"));
    fireEvent.click(screen.getByTestId("bench-finish"));

    expect(onComplete).toHaveBeenCalledTimes(1);
    expect(onInteraction).toHaveBeenCalledTimes(5);
    const [score, socialScore, metrics] = onComplete.mock.calls[0];
    expect(score).toBe(0);
    expect(socialScore).toBeUndefined();
    expect(metrics).toMatchObject({ trials: 0, correctTrials: 0, errors: 0, accuracy: 0 });
    expect(metrics.observations.join(" ")).toMatch(/did not observe a real interaction/i);
    expect(metrics.observations.join(" ")).toMatch(/not scored/i);
    expect(metrics.trace.events.map((event: { type: string }) => event.type)).toEqual(expect.arrayContaining([
      "bench_friend_invited",
      "bench_activity_selected",
      "bench_child_idea_added",
      "bench_friend_idea_added",
      "bench_buddies_finished",
    ]));
  });

  it("supports quiet co-presence, personal space, and a break without requiring conversation", () => {
    const { onComplete } = renderBench();
    fireEvent.click(screen.getByTestId("bench-quiet"));
    expect(screen.getByText(/You chose to sit quietly together/i)).toBeInTheDocument();
    fireEvent.click(screen.getByTestId("bench-finish-quiet"));
    expect(onComplete).toHaveBeenCalledTimes(1);
    expect(onComplete.mock.calls[0][2].observations.join(" ")).toMatch(/Quiet co-presence selected: yes/i);

    cleanup();
    const second = renderBench();
    fireEvent.click(screen.getByTestId("bench-space"));
    expect(second.onComplete).toHaveBeenCalledTimes(1);
    expect(second.onComplete.mock.calls[0][2].trace.events.map((event: { type: string }) => event.type)).toContain("bench_personal_space_requested");
  });

  it("uses Albanian child-facing labels and accessible controls", () => {
    renderBench("sq");
    expect(screen.getByRole("heading", { level: 2, name: "Shokë në stol" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Ftoje shokun të luani" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Rrini qetë bashkë" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Dua pak hapësirë" })).toBeInTheDocument();
  });
});
