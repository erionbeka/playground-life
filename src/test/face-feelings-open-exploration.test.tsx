import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import FaceBuilderEngine from "@/components/game/engines/FaceBuilderEngine";
import SituationFeelingsEngine from "@/components/game/engines/SituationFeelingsEngine";
import { LanguageProvider } from "@/context/LanguageContext";
import { allGames } from "@/data/games";

const faceGame = allGames.find((game) => game.engine === "face-builder");
const feelingsGame = allGames.find((game) => game.engine === "situation-feelings");
if (!faceGame || !feelingsGame) throw new Error("Expected Face Builder and Situation Feelings catalog entries.");

afterEach(() => {
  cleanup();
  localStorage.removeItem("playground-life-language");
});

describe("Face Builder and Situation Feelings — open exploration and evidence boundaries", () => {
  it("lets a child freely create and revise a face without emotion labels or scored trials", () => {
    const onComplete = vi.fn();
    render(<FaceBuilderEngine game={faceGame} onInteraction={vi.fn()} onComplete={onComplete} />);

    expect(screen.getByText(/there is no right or wrong face/i)).toBeInTheDocument();
    expect(screen.queryByText(/happy|sad|angry|surprised|scared|calm/i)).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Curved up" }));
    fireEvent.click(screen.getByRole("button", { name: "Zigzag" }));
    expect(screen.getByRole("button", { name: "Zigzag" })).toHaveAttribute("aria-pressed", "true");
    fireEvent.click(screen.getByRole("button", { name: "Finish face" }));

    expect(onComplete).toHaveBeenCalledTimes(1);
    const [score, socialScore, metrics] = onComplete.mock.calls[0];
    expect(score).toBe(0);
    expect(socialScore).toBeUndefined();
    expect(metrics).toMatchObject({ completedSuccessfully: true, trials: 0, correctTrials: 0, errors: 0, accuracy: 0 });
    expect(metrics.trace.trials).toHaveLength(0);
    expect(metrics.trace.events).toEqual(expect.arrayContaining([
      expect.objectContaining({ type: "face_mouth_selected" }),
      expect.objectContaining({ type: "face_mouth_revised" }),
      expect.objectContaining({ type: "face_creation_finished" }),
    ]));
    expect(metrics.observations.join(" ")).toMatch(/does not identify or measure an emotion/i);
  });

  it("localizes face-building choices and keeps an immediate stop available", () => {
    localStorage.setItem("playground-life-language", "sq");
    const onComplete = vi.fn();
    render(
      <LanguageProvider>
        <FaceBuilderEngine game={faceGame} onInteraction={vi.fn()} onComplete={onComplete} />
      </LanguageProvider>,
    );
    expect(screen.getByRole("button", { name: "E lakuar lart" })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Ndalu këtu" }));
    expect(onComplete).toHaveBeenCalledTimes(1);
    expect(onComplete.mock.calls[0][2].observations.join(" ")).toMatch(/stopping is a valid outcome/i);
  });

  it("accepts different possible feelings, revisions, and 'not sure' without a correct answer", () => {
    const onComplete = vi.fn();
    render(<SituationFeelingsEngine game={feelingsGame} onInteraction={vi.fn()} onComplete={onComplete} />);

    expect(screen.getByText(/different people can feel different things/i)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Not sure" })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Happy" }));
    fireEvent.click(screen.getByRole("button", { name: "Not sure" }));
    expect(screen.getByRole("button", { name: "Not sure" })).toHaveAttribute("aria-pressed", "true");
    fireEvent.click(screen.getByRole("button", { name: /next situation/i }));

    let safety = 0;
    while (!onComplete.mock.calls.length && safety < 8) {
      if (safety > 0) {
        fireEvent.click(screen.getByRole("button", { name: "Something else" }));
      }
      const advance = screen.getByRole("button", { name: /next situation|finish/i });
      fireEvent.click(advance);
      safety += 1;
    }
    expect(onComplete).toHaveBeenCalledTimes(1);

    expect(onComplete).toHaveBeenCalledTimes(1);
    const [score, socialScore, metrics] = onComplete.mock.calls[0];
    expect(score).toBe(0);
    expect(socialScore).toBeUndefined();
    expect(metrics).toMatchObject({ completedSuccessfully: true, trials: 0, correctTrials: 0, errors: 0, accuracy: 0 });
    expect(metrics.trace.trials).toHaveLength(0);
    expect(metrics.trace.events).toEqual(expect.arrayContaining([
      expect.objectContaining({ type: "situation_feeling_selected" }),
      expect.objectContaining({ type: "situation_feeling_revised" }),
      expect.objectContaining({ type: "situation_exploration_finished" }),
    ]));
    expect(metrics.observations.join(" ")).toMatch(/not observations of anyone's actual internal state/i);
    expect(metrics.observations.join(" ")).toMatch(/no correct answer/i);
  });

  it("localizes situation prompts, options, and stop control in Albanian", () => {
    localStorage.setItem("playground-life-language", "sq");
    render(
      <LanguageProvider>
        <SituationFeelingsEngine game={feelingsGame} onInteraction={vi.fn()} onComplete={vi.fn()} />
      </LanguageProvider>,
    );
    expect(screen.getByText("Si mund të ndihet dikush?")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Nuk jam i/e sigurt" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Ndalu këtu" })).toBeInTheDocument();
  });
});
