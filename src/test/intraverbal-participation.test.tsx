import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { allGames } from "@/data/games";
import { speak } from "@/lib/speech";
import IntraverbalEngine from "@/components/game/engines/IntraverbalEngine";

vi.mock("@/lib/speech", () => ({ speak: vi.fn() }));

describe("phrase exploration evidence", () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it("does not auto-speak or score visible phrase choices as spoken language", async () => {
    const game = allGames.find((entry) => entry.engine === "intraverbal");
    expect(game).toBeDefined();
    const onComplete = vi.fn();
    render(<IntraverbalEngine game={game!} onInteraction={vi.fn()} onComplete={onComplete} />);

    expect(speak).not.toHaveBeenCalled();
    fireEvent.click(screen.getByTestId("intraverbal-hear-again"));
    expect(speak).toHaveBeenCalledTimes(1);

    for (let round = 0; round < Math.min(4, Number(game!.config.rounds) || 4); round += 1) {
      const options = screen.getByTestId("intraverbal-options");
      const answer = options.getAttribute("data-correct-answer");
      expect(answer).toBeTruthy();
      fireEvent.click(screen.getByTestId(`intraverbal-option-${answer}`));
      await act(async () => { vi.advanceTimersByTime(1500); });
    }

    expect(onComplete).toHaveBeenCalledTimes(1);
    expect(onComplete.mock.calls[0][0]).toBe(0);
    expect(onComplete.mock.calls[0][2]).toEqual(expect.objectContaining({
      trials: 0,
      correctTrials: 0,
      errors: 0,
      accuracy: 0,
      trace: expect.objectContaining({
        trials: [],
        events: expect.arrayContaining([
          expect.objectContaining({ type: "phrase_prompt_shown" }),
          expect.objectContaining({ type: "child_requested_phrase_prompt_replay" }),
          expect.objectContaining({ type: "child_selected_phrase_completion" }),
        ]),
      }),
    }));
  });
});
