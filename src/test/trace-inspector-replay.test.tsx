import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import TraceInspector from "@/components/therapist/TraceInspector";
import type { SessionTrace } from "@/lib/gameAnalytics";

vi.mock("@/context/LanguageContext", () => ({
  useLanguage: () => ({ lang: "en" }),
}));

describe("event-only session replay", () => {
  it("shows a recorded activity board when no scored trials exist", () => {
    const trace: SessionTrace = {
      gameId: "counting-game",
      startedAt: 1000,
      endedAt: 2500,
      trials: [],
      events: [
        {
          at: 0,
          type: "replay_counting_board_initialized",
          data: { count: 3, emoji: "⭐", itemName: "star", options: [2, 3, 4] },
        },
        {
          at: 800,
          type: "replay_counting_choice",
          data: { choice: 3 },
        },
      ],
      provenance: { engine: "counting", contentVersion: "1.0.0", activityId: "counting-game" },
    };

    render(<TraceInspector trace={trace} />);

    expect(screen.getByText("This session has no scored trials. Its recorded activity snapshot is shown below.")).toBeInTheDocument();
    expect(screen.getByText("Game view")).toBeInTheDocument();
    expect(screen.getByText("3")).toBeInTheDocument();
  });

  it("keeps the explanation when an older trace has no replay snapshot", () => {
    const trace: SessionTrace = {
      gameId: "legacy-game",
      startedAt: 1000,
      endedAt: 2500,
      trials: [],
      events: [],
    };

    render(<TraceInspector trace={trace} />);

    expect(screen.getByText("This session recorded exploration only — no scored trials or replay snapshot were captured.")).toBeInTheDocument();
  });
});
