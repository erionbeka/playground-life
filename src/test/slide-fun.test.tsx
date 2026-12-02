import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { LanguageProvider } from "@/context/LanguageContext";
import SlideFunActivity from "@/components/game/engines/SlideFunActivity";
import { allGames } from "@/data/games";

vi.mock("@/lib/speech", () => ({ speak: vi.fn() }));

afterEach(() => {
  cleanup();
  localStorage.removeItem("playground-life-language");
});

function renderSlideFun(language: "en" | "sq" = "en", onComplete = vi.fn()) {
  localStorage.setItem("playground-life-language", language);
  const game = allGames.find((entry) => entry.name === "Slide Fun");
  if (!game) throw new Error("Slide Fun catalog entry is missing");
  const onInteraction = vi.fn();
  render(
    <LanguageProvider>
      <SlideFunActivity game={game} onInteraction={onInteraction} onComplete={onComplete} />
    </LanguageProvider>,
  );
  return { onComplete, onInteraction };
}

describe("Slide Fun turn-taking rehearsal", () => {
  it("models a playground turn with visible state changes and unscored participation evidence", () => {
    const { onComplete, onInteraction } = renderSlideFun();

    expect(screen.getByTestId("slide-friend-status")).toHaveTextContent("Friend is on the slide");
    expect(screen.getByTestId("slide-child-status")).toHaveTextContent("You are waiting");

    fireEvent.click(screen.getByTestId("slide-ask-turn"));
    fireEvent.click(screen.getByTestId("slide-watch-friend"));
    fireEvent.click(screen.getByTestId("slide-wait-clear"));

    expect(screen.getByTestId("slide-friend-status")).toHaveTextContent("Friend is at the bottom");
    expect(screen.getByTestId("slide-child-status")).toHaveTextContent("You are climbing");

    fireEvent.click(screen.getByTestId("slide-ask-help"));
    fireEvent.click(screen.getByTestId("slide-climb-step"));
    fireEvent.click(screen.getByTestId("slide-climb-step"));
    fireEvent.click(screen.getByTestId("slide-climb-step"));
    expect(screen.getByTestId("slide-child-status")).toHaveTextContent("You are climbing");
    fireEvent.click(screen.getByTestId("slide-reached-top"));
    expect(screen.getByTestId("slide-child-status")).toHaveTextContent("You are at the top");

    fireEvent.click(screen.getByTestId("slide-wait-top"));
    fireEvent.click(screen.getByTestId("slide-ready"));
    fireEvent.click(screen.getByTestId("slide-descend"));
    expect(screen.getByTestId("slide-child-status")).toHaveTextContent("You are at the bottom");

    fireEvent.click(screen.getByTestId("slide-invite-friend"));
    expect(onComplete).toHaveBeenCalledTimes(1);
    expect(onInteraction).toHaveBeenCalledTimes(12);
    const [score, socialScore, metrics] = onComplete.mock.calls[0];
    expect(score).toBe(0);
    expect(socialScore).toBeUndefined();
    expect(metrics).toMatchObject({ trials: 0, correctTrials: 0, errors: 0, accuracy: 0 });
    expect(metrics.observations.join(" ")).toMatch(/did not observe a real playground/i);
    expect(metrics.observations.join(" ")).toMatch(/not scored/i);
    expect(metrics.trace.events.map((event: { type: string }) => event.type)).toEqual(expect.arrayContaining([
      "slide_turn_requested",
      "slide_friend_watched",
      "slide_waited_for_clear",
      "slide_help_requested",
      "slide_climb_step",
      "slide_ready_selected",
      "slide_descended",
      "slide_friend_invited",
      "slide_play_finished",
    ]));
  });

  it("uses Albanian child-facing labels and accessible controls", () => {
    renderSlideFun("sq");

    expect(screen.getByText("Radha jote në rrëshqitëse")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Kërko të jesh i/e radhës" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Shikoje shokun fillimisht" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Prit derisa rrëshqitësja të lirohet" })).toBeInTheDocument();
  });

  it("allows a child to finish without inviting the modeled friend", () => {
    const { onComplete } = renderSlideFun();
    fireEvent.click(screen.getByTestId("slide-wait-clear"));
    fireEvent.click(screen.getByTestId("slide-climb-step"));
    fireEvent.click(screen.getByTestId("slide-climb-step"));
    fireEvent.click(screen.getByTestId("slide-climb-step"));
    fireEvent.click(screen.getByTestId("slide-reached-top"));
    fireEvent.click(screen.getByTestId("slide-ready"));
    fireEvent.click(screen.getByTestId("slide-descend"));
    fireEvent.click(screen.getByTestId("slide-finish"));

    expect(onComplete).toHaveBeenCalledTimes(1);
    expect(onComplete.mock.calls[0][2].observations.join(" ")).toMatch(/invited the modeled friend next: no/i);
  });
});
