import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import SocialEngine from "@/components/game/engines/SocialEngine";
import { allGames } from "@/data/games";

const socialGame = allGames.find((game) => game.engine === "social");
if (!socialGame) throw new Error("Expected a social game in the catalog.");

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe("social engine clinical integrity", () => {
  it("uses autonomy-supportive scenarios and records exploration without scoring choices", async () => {
    vi.useFakeTimers();
    const onComplete = vi.fn();
    const game = {
      ...socialGame,
      difficulty: "medium" as const,
      config: { ...socialGame.config, supportLevel: "moderate" },
    };

    render(<SocialEngine game={game} onInteraction={vi.fn()} onComplete={onComplete} />);

    const progress = screen.getByText(/^1 of \d+$/);
    const total = Number(progress.textContent?.split(" of ")[1]);
    expect(total).toBeGreaterThan(0);
    expect(screen.getByRole("button", { name: /make my own plan/i })).toBeInTheDocument();

    for (let round = 0; round < total; round += 1) {
      fireEvent.click(screen.getAllByRole("button")[0]);
      expect(screen.queryByText(/great choice|good try|try a kinder choice/i)).toBeNull();
      await act(async () => {
        vi.advanceTimersByTime(2_000);
      });
    }

    expect(onComplete).toHaveBeenCalledTimes(1);
    const [score, socialScore, metrics] = onComplete.mock.calls[0];
    expect(score).toBe(0);
    expect(socialScore).toBeUndefined();
    expect(metrics).toMatchObject({
      completedSuccessfully: true,
      trials: 0,
      correctTrials: 0,
      errors: 0,
      accuracy: 0,
    });
    expect(metrics.observations.join(" ")).toMatch(/not scored for correctness/i);
  });
});
