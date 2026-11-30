import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ApiAppProvider } from "@/context/ApiAppProvider";
import { LanguageProvider } from "@/context/LanguageContext";
import type { HomeworkAssignment } from "@/context/AppContext";
import { allGames } from "@/data/games";
import GamePlayer from "@/components/game/GamePlayer";
import { fakeApi, resetFakeApi } from "@/test/support/fakeApi";

vi.mock("@/lib/productionApi", async () => {
  const actual = await vi.importActual<typeof import("@/lib/productionApi")>("@/lib/productionApi");
  const { fakeApi } = await import("@/test/support/fakeApi");
  return { ...actual, productionApi: fakeApi };
});

const game = allGames.find((entry) => entry.engine === "matching") ?? allGames[0];

function assignmentFor(gameId: string): HomeworkAssignment {
  return {
    id: "aac-hw-1",
    childId: "child-aac",
    type: "homework",
    gameIds: [gameId],
    difficulty: "easy",
    mode: "single",
    notes: "aac bar test",
    dueDate: "2026-09-20",
    createdAt: "2026-09-13",
    status: "pending",
    completedGames: [],
    results: [],
    skillFocus: ["communication"],
    therapistApproval: "approved",
    approvedAt: "2026-09-13T09:00:00.000Z",
    approvedBy: "therapist-1",
  };
}

afterEach(() => {
  cleanup();
  resetFakeApi();
  localStorage.removeItem("playground-life-language");
  vi.restoreAllMocks();
});

describe("game player AAC bar", () => {
  it("keeps the communication bar available during play", () => {
    render(
      <ApiAppProvider>
        <GamePlayer gameId={game.id} assignment={assignmentFor(game.id)} onComplete={vi.fn()} />
      </ApiAppProvider>,
    );

    fireEvent.click(screen.getByText("Start"));

    expect(screen.getByRole("region", { name: "Communication bar" })).toBeInTheDocument();
    expect(screen.queryByText(/ABLLS:/)).not.toBeInTheDocument();
    expect(screen.queryByText(/AAC:/)).not.toBeInTheDocument();
    expect(screen.queryByRole("group", { name: "Answer another way" })).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Show communication bar" }));
    expect(screen.queryByText(/ABLLS:/)).not.toBeInTheDocument();
    expect(screen.queryByText(/AAC:/)).not.toBeInTheDocument();
    expect(screen.queryByRole("group", { name: "Answer another way" })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "I" }));
    expect(screen.getByTestId("aac-strip").textContent).toBe("I");
  });

  it("shows the AAC sentence strip in Albanian when the app language is Albanian", () => {
    localStorage.setItem("playground-life-language", "sq");
    render(
      <LanguageProvider>
        <ApiAppProvider>
          <GamePlayer gameId={game.id} assignment={assignmentFor(game.id)} onComplete={vi.fn()} />
        </ApiAppProvider>
      </LanguageProvider>,
    );

    fireEvent.click(screen.getByText("Fillo"));
    fireEvent.click(screen.getByRole("button", { name: "Shfaq shiritin e komunikimit" }));
    fireEvent.click(screen.getByRole("button", { name: "Unë" }));
    expect(screen.getByTestId("aac-strip")).toHaveTextContent("Unë");
    expect(screen.getByTestId("aac-strip")).not.toHaveTextContent("I");
  });

  it("logs AAC word usage to the child event stream", () => {
    render(
      <ApiAppProvider>
        <GamePlayer gameId={game.id} assignment={assignmentFor(game.id)} onComplete={vi.fn()} />
      </ApiAppProvider>,
    );

    fireEvent.click(screen.getByText("Start"));
    fireEvent.click(screen.getByRole("button", { name: "Show communication bar" }));
    fireEvent.click(screen.getByRole("button", { name: "more" }));

    const events = fakeApi.listChildEvents("child-aac", "aac_word");
    expect(events.length).toBe(1);
    expect(events[0].detail).toBe("more");
  });

  it("starts collapsed per game session without persisting a shared device preference", () => {
    const getItem = vi.spyOn(Storage.prototype, "getItem");
    const setItem = vi.spyOn(Storage.prototype, "setItem");

    const firstSession = render(
      <ApiAppProvider>
        <GamePlayer gameId={game.id} assignment={assignmentFor(game.id)} onComplete={vi.fn()} />
      </ApiAppProvider>,
    );

    fireEvent.click(screen.getByText("Start"));
    expect(screen.getByRole("button", { name: "Show communication bar" })).toHaveAttribute("aria-expanded", "false");
    expect(screen.queryByRole("button", { name: "I" })).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Show communication bar" }));
    expect(screen.getByRole("button", { name: "I" })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Hide communication bar" }));
    firstSession.unmount();

    render(
      <ApiAppProvider>
        <GamePlayer gameId={game.id} assignment={assignmentFor(game.id)} onComplete={vi.fn()} />
      </ApiAppProvider>,
    );
    fireEvent.click(screen.getByText("Start"));
    expect(screen.getByRole("button", { name: "Show communication bar" })).toHaveAttribute("aria-expanded", "false");
    expect(getItem.mock.calls.some(([key]) => key === "pp-aac-bar-collapsed")).toBe(false);
    expect(setItem.mock.calls.some(([key]) => key === "pp-aac-bar-collapsed")).toBe(false);
  });

  it("asks before exiting when the child has only used AAC", () => {
    const onComplete = vi.fn();
    render(
      <ApiAppProvider>
        <GamePlayer gameId={game.id} assignment={assignmentFor(game.id)} onComplete={onComplete} />
      </ApiAppProvider>,
    );

    fireEvent.click(screen.getByText("Start"));
    fireEvent.click(screen.getByRole("button", { name: "Show communication bar" }));
    fireEvent.click(screen.getByRole("button", { name: "more" }));
    fireEvent.click(screen.getByRole("button", { name: "Exit" }));

    expect(screen.getByRole("heading", { name: "Leave this game?" })).toBeInTheDocument();
    expect(onComplete).not.toHaveBeenCalled();
  });

  it("uses the normal exit path when opting out before the game starts", () => {
    const onComplete = vi.fn();
    render(
      <ApiAppProvider>
        <GamePlayer gameId={game.id} assignment={assignmentFor(game.id)} onComplete={onComplete} />
      </ApiAppProvider>,
    );

    fireEvent.click(screen.getByRole("button", { name: "Opt out" }));
    expect(onComplete).toHaveBeenCalledOnce();
  });
});
