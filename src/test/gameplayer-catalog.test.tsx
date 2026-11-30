import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ApiAppProvider } from "@/context/ApiAppProvider";
import type { HomeworkAssignment } from "@/context/AppContext";
import GamePlayer from "@/components/game/GamePlayer";
import { registerCustomGames } from "@/lib/customCatalog";
import { authoredGameToGameConfig, PublishedGame } from "@/lib/gameAuthoring";
import { resetFakeApi } from "@/test/support/fakeApi";
import { activeGames, allGames } from "@/data/games";

vi.mock("@/lib/productionApi", async () => {
  const actual = await vi.importActual<typeof import("@/lib/productionApi")>("@/lib/productionApi");
  const { fakeApi } = await import("@/test/support/fakeApi");
  return { ...actual, productionApi: fakeApi };
});

const CUSTOM_ID = "gameplayer-custom-1";

function makePublished(overrides: Partial<PublishedGame> = {}): PublishedGame {
  return {
    id: CUSTOM_ID,
    title: "Dino Pairs",
    description: "Find the matching dinosaur cards.",
    emoji: "🦕",
    difficulty: "easy",
    learningGoal: "Match two cards that are the same.",
    successCriteria: ["Finds all pairs"],
    skills: ["attention"],
    supportsShared: true,
    engine: "matching",
    config: { pairList: ["🦕", "🐲"] },
    status: "approved",
    createdAt: "2026-10-09T00:00:00Z",
    ...overrides,
  };
}

function assignmentFor(gameId: string): HomeworkAssignment {
  return {
    id: "catalog-hw-1",
    childId: "child-1",
    type: "homework",
    gameIds: [gameId],
    difficulty: "easy",
    mode: "single",
    notes: "catalog render test",
    dueDate: "2026-09-20",
    createdAt: "2026-09-13",
    status: "pending",
    completedGames: [],
    results: [],
    skillFocus: ["attention"],
    therapistApproval: "approved",
    approvedAt: "2026-09-13T09:00:00.000Z",
    approvedBy: "therapist-1",
  };
}

beforeEach(() => {
  window.localStorage.clear();
  registerCustomGames([]);
  resetFakeApi();
});

afterEach(() => {
  cleanup();
  window.localStorage.clear();
  registerCustomGames([]);
  vi.restoreAllMocks();
});

describe("built-in game catalog quality", () => {
  it("keeps tester-identified placeholder and duplicate activities out of the active catalog", () => {
    const archivedNames: Record<string, string> = {
      "game-068": "Asking for Help",
      "game-069": "Taking Turns",
      "game-070": "Saying Please",
      "game-071": "Saying Sorry",
      "game-072": "Compliments",
      "game-073": "Listening",
      "game-074": "Eye Contact",
      "game-075": "Personal Space",
      "game-076": "Joining Play",
      "game-077": "Expressing Feelings",
      "game-078": "Waiting Patiently",
      "game-079": "Reading Body Language",
      "game-080": "Cooperative Problem Solving",
      "game-081": "Build a House",
      "game-089": "Build a Kitchen",
      "game-090": "Build a Classroom",
      "game-091": "Build a Hospital",
      "game-092": "Build a Fire Station",
      "game-095": "Build a Rectangle",
      "game-096": "Build a Diamond",
      "game-097": "Pattern Block Flower",
      "game-098": "Build a Block Bridge",
      "game-101": "Block Tower",
      "game-103": "Stair Step Builder",
      "game-104": "Shape Mirror Bridge",
      "game-143": "Surprised Face",
      "game-144": "Calm Breathing",
      "game-145": "Feeling Thermometer",
      "game-147": "Mood Match",
      "game-148": "Feeling Stories",
      "game-149": "Emotion Detective",
      "game-150": "Calm Down Corner",
      "game-151": "First Words",
      "game-152": "Action Words",
      "game-153": "Describing Words",
      "game-154": "Question Starters",
      "game-159": "Picture Naming",
      "game-160": "Category Names",
      "game-185": "Waiting For Turn",
      "game-186": "Sharing Toys",
      "game-191": "Vehicle Puzzle",
      "game-228": "Plan B Practice",
      "game-229": "Change of Plans",
      "game-230": "A New Way To Do It",
      "game-231": "When Things Change",
      "game-232": "Try A Different Way",
      "game-238": "Group Instruction: Follow Along",
      "game-240": "AAC: Symbol Selection",
      "game-241": "AAC: Scanning Choice",
      "game-242": "AAC: Commenting",
    };

    for (const [id, expectedName] of Object.entries(archivedNames)) {
      const game = allGames.find((entry) => entry.id === id);
      expect(game?.name, id).toBe(expectedName);
      expect(game?.archived, id).toBe(true);
      expect(activeGames.some((entry) => entry.id === id), id).toBe(false);
    }
  });

  it("does not infer age suitability or response-mode availability from difficulty", () => {
    for (const game of activeGames) {
      expect(game.ageRange, game.id).toBeUndefined();
      expect(game.config, game.id).not.toHaveProperty("ageRange");
      expect(game.config, game.id).not.toHaveProperty("developmentalStage");
      expect(game.config, game.id).not.toHaveProperty("responseModes");
    }
  });

  it("archives the action imitation activity until its engine actually supports imitation", () => {
    const activity = allGames.find((game) => game.id === "game-239");
    expect(activity?.name).toBe("Action Words: Move & Copy");
    expect(activity?.engine).toBe("tapping");
    expect(activity?.archived).toBe(true);
    expect(activity?.archiveReason).toContain("does not present action-word choices or record real-world imitation");
    expect(activeGames.some((game) => game.id === "game-239")).toBe(false);
  });

  it("archives duplicate sorting and shadow games without hiding Count Penguins", () => {
    expect(allGames.find((game) => game.id === "game-204")?.name).toBe("Sort Sky Land Water");
    expect(allGames.find((game) => game.id === "game-204")?.archived).not.toBe(true);
    expect(allGames.find((game) => game.id === "game-205")?.name).toBe("Sort Fruits Veggies Sweets");
    expect(allGames.find((game) => game.id === "game-205")?.archived).toBe(true);
    expect(allGames.find((game) => game.id === "game-206")?.name).toBe("Froebel Shadow Forms");
    expect(allGames.find((game) => game.id === "game-206")?.archived).toBe(true);
    expect(allGames.find((game) => game.id === "game-207")?.name).toBe("Count Penguins");
    expect(allGames.find((game) => game.id === "game-207")?.archived).not.toBe(true);
  });
});

describe("GamePlayer custom catalog", () => {
  it("plays a registered custom game using its authored content", () => {
    const custom = authoredGameToGameConfig(makePublished());
    registerCustomGames([custom]);

    render(
      <ApiAppProvider>
        <GamePlayer gameId={custom.id} assignment={assignmentFor(custom.id)} onComplete={vi.fn()} />
      </ApiAppProvider>,
    );

    expect(screen.getByText("Dino Pairs")).toBeInTheDocument();
    expect(screen.getByText("Find the matching dinosaur cards.")).toBeInTheDocument();

    fireEvent.click(screen.getByText("Start"));

    expect(screen.getAllByLabelText("🦕 card").length).toBeGreaterThan(0);
    expect(screen.getAllByLabelText("🐲 card").length).toBeGreaterThan(0);
  });

  it("re-renders when the catalog changes after mount", async () => {
    registerCustomGames([authoredGameToGameConfig(makePublished({ id: CUSTOM_ID, title: "Dino Pairs" }))]);

    render(
      <ApiAppProvider>
        <GamePlayer gameId={CUSTOM_ID} assignment={assignmentFor(CUSTOM_ID)} onComplete={vi.fn()} />
      </ApiAppProvider>,
    );

    expect(screen.getByText("Dino Pairs")).toBeInTheDocument();

    await act(async () => {
      registerCustomGames([
        authoredGameToGameConfig(makePublished({ id: CUSTOM_ID, title: "Rainbow Pairs" })),
      ]);
    });

    await waitFor(() => expect(screen.getByText("Rainbow Pairs")).toBeInTheDocument());
    expect(screen.queryByText("Dino Pairs")).toBeNull();
  });
});
