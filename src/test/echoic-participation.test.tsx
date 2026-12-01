import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { allGames } from "@/data/games";
import { LanguageProvider } from "@/context/LanguageContext";
import EchoicEngine from "@/components/game/engines/EchoicEngine";

vi.mock("@/lib/speech", () => ({ speak: vi.fn() }));

const game = allGames.find((entry) => entry.engine === "echoic")!;

function renderEchoic(onComplete = vi.fn()) {
  return render(
    <LanguageProvider>
      <EchoicEngine game={game} onInteraction={vi.fn()} onComplete={onComplete} />
    </LanguageProvider>
  );
}

describe("Echoic sound exploration", () => {
  beforeEach(() => {
    localStorage.clear();
  });

  afterEach(() => {
    cleanup();
    vi.clearAllMocks();
  });

  it("keeps child responses optional and records participation without scored imitation trials", () => {
    const onComplete = vi.fn();
    renderEchoic(onComplete);

    fireEvent.click(screen.getByTestId("echoic-choice-0"));
    expect(screen.getByTestId("echoic-selected-sound")).toBeInTheDocument();
    fireEvent.click(screen.getByTestId("echoic-tried"));
    expect(screen.getByTestId("echoic-sound-picker")).toBeInTheDocument();
    expect(onComplete).not.toHaveBeenCalled();

    fireEvent.click(screen.getByTestId("echoic-choice-1"));
    fireEvent.click(screen.getByTestId("echoic-listen-only"));
    fireEvent.click(screen.getByTestId("echoic-finish"));

    expect(onComplete).toHaveBeenCalledTimes(1);
    const metrics = onComplete.mock.calls[0][2];
    expect(metrics).toMatchObject({
      completedSuccessfully: true,
      trials: 0,
      correctTrials: 0,
      errors: 0,
      accuracy: 0,
    });
    expect(metrics.observations.join(" ")).toContain("not observed speech");
    expect(metrics.trace.events.map((event: { type: string }) => event.type)).toEqual(
      expect.arrayContaining(["child_selected_sound", "child_self_reported_try", "child_chose_listen_only", "activity_finished"])
    );
  });

  it("records caregiver reports separately from child responses", () => {
    const onComplete = vi.fn();
    renderEchoic(onComplete);

    fireEvent.click(screen.getByTestId("echoic-choice-0"));
    fireEvent.click(screen.getByTestId("echoic-adult-model"));
    fireEvent.click(screen.getByTestId("echoic-adult-heard"));
    fireEvent.click(screen.getByTestId("echoic-finish"));

    const metrics = onComplete.mock.calls[0][2];
    expect(metrics.attemptsBySkill.caregiver_models_reported).toBe(1);
    expect(metrics.attemptsBySkill.caregiver_heard_attempts_reported).toBe(1);
    expect(metrics.attemptsBySkill.child_self_reported_try).toBe(0);
    expect(metrics.trace.events.map((event: { type: string }) => event.type)).toEqual(
      expect.arrayContaining(["caregiver_confirmed_sound_model", "caregiver_reported_hearing_attempt"])
    );
  });

  it("renders Albanian child-facing copy and accessible controls", () => {
    localStorage.setItem("playground-life-language", "sq");
    renderEchoic();

    expect(screen.getByRole("heading", { name: "Eksploro tingujt" })).toBeInTheDocument();
    fireEvent.click(screen.getByTestId("echoic-choice-0"));
    expect(screen.getByRole("button", { name: "E provova" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Dëgjoje tingullin përsëri" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "I rrituri: Dëgjova një përpjekje për tingullin" })).toBeInTheDocument();
  });
});
