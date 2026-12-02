import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import SocialEngine from "@/components/game/engines/SocialEngine";
import { LanguageProvider } from "@/context/LanguageContext";
import { allGames } from "@/data/games";

const socialGame = allGames.find((game) => game.engine === "social");
if (!socialGame) throw new Error("Expected a social game in the catalog.");

afterEach(cleanup);

describe("social engine clinical integrity", () => {
  it("localizes its interface labels in Albanian", () => {
    localStorage.setItem("playground-life-language", "sq");
    render(
      <LanguageProvider>
        <SocialEngine game={socialGame} onInteraction={vi.fn()} onComplete={vi.fn()} />
      </LanguageProvider>,
    );
    expect(screen.getByText("Tregimi ynë")).toBeInTheDocument();
    expect(screen.getByText("Çfarë mund të ndodhë më pas?")).toBeInTheDocument();
    localStorage.removeItem("playground-life-language");
  });

  it("supports child-led exploration, optional ideas, and deliberate story pacing without scoring", () => {
    const onComplete = vi.fn();
    const game = {
      ...socialGame,
      difficulty: "medium" as const,
      config: { ...socialGame.config, supportLevel: "moderate" },
    };

    render(<SocialEngine game={game} onInteraction={vi.fn()} onComplete={onComplete} />);

    const progress = screen.getByRole("progressbar", { name: "Story progress" });
    const total = Number(progress.getAttribute("aria-valuemax"));
    expect(total).toBeGreaterThan(0);
    expect(screen.getByRole("button", { name: /make my own plan/i })).toBeInTheDocument();
    expect(screen.getByText(/There can be more than one good way/i)).toBeInTheDocument();

    for (let round = 0; round < total; round += 1) {
      fireEvent.click(screen.getAllByTestId("social-choice-option")[0]);
      expect(onComplete).not.toHaveBeenCalled();
      expect(screen.queryByText(/great choice|good try|try a kinder choice/i)).toBeNull();
      expect(screen.getByRole("button", { name: "Explore another idea" })).toBeInTheDocument();
      fireEvent.click(screen.getByRole("button", { name: "Explore another idea" }));
      fireEvent.click(screen.getByRole("button", { name: /make my own plan/i }));
      fireEvent.click(screen.getByRole("button", {
        name: round + 1 === total ? "Finish our story" : "Continue story",
      }));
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
    expect(metrics.attemptsBySkill).toBeUndefined();
    expect(metrics.observations.join(" ")).toMatch(/not scored for correctness/i);
    expect(metrics.trace.events.some((event: { type: string }) => event.type === "social_choice_revised")).toBe(true);
    expect(metrics.observations.join(" ")).toMatch(/my own plan/i);
  });
});
