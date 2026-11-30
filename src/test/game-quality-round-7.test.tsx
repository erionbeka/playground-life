import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import BuildingEngine from "@/components/game/engines/BuildingEngine";
import CountingEngine from "@/components/game/engines/CountingEngine";
import { getBuildGridDimensions, getBuildLayout, getBuildTemplate } from "@/components/game/engines/buildingUtils";
import MatchingEngine from "@/components/game/engines/MatchingEngine";
import { COUNT_LABEL } from "@/components/game/engines/countingData";
import { activeGames, GameConfig } from "@/data/games";
import { LanguageProvider } from "@/context/LanguageContext";

const base: GameConfig = {
  id: "round-seven-game",
  name: "Build a House",
  emoji: "🏠",
  category: "building",
  engine: "building",
  description: "Build a scene",
  skills: ["visual-motor"],
  difficulty: "easy",
  estimatedMinutes: 3,
  supportsShared: false,
  supportsMultiplayer: false,
  config: { scene: "house" },
};

beforeEach(() => vi.useFakeTimers());
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe("Building spatial construction", () => {
  it("publishes distinct open-ended garden, city, and ocean construction activities", () => {
    const openActivities = activeGames.filter((game) => game.config.constructionMode === "open");
    expect(openActivities.map((game) => game.name)).toEqual([
      "Make a Garden",
      "Design a City",
      "Create an Ocean World",
    ]);
    for (const game of openActivities) {
      expect(game.config.objective).toEqual(expect.any(String));
      expect(game.config.pieceOptions).toEqual(expect.arrayContaining(["*"]));
      expect(game.description).not.toMatch(/right piece|correct arrangement|match the model/i);
    }
  });

  it("lets a child start an authored open-ended catalog activity", () => {
    const game = activeGames.find((item) => item.name === "Make a Garden")!;
    render(<BuildingEngine game={game} onInteraction={vi.fn()} onComplete={vi.fn()} />);
    expect(screen.getByText("Create a garden. Add plants, paths, water, or anything else you imagine.")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Select Tree" }));
    fireEvent.click(screen.getByTestId("building-slot-15"));
    expect(screen.getByTestId("building-slot-15")).toHaveTextContent("🌲");
    expect(screen.getByRole("button", { name: "Finish building" })).toBeInTheDocument();
  });

  it("places a selected piece into a chosen board position and records the action", () => {
    const onComplete = vi.fn();
    render(<BuildingEngine game={{ ...base, config: { template: ["/\\", "[]", "/\\"], pieceOptions: ["/\\", "[]", "o"] } }} onInteraction={vi.fn()} onComplete={onComplete} />);

    fireEvent.click(screen.getByRole("button", { name: "Select Roof peak" }));
    fireEvent.click(screen.getByTestId("building-slot-0"));
    expect(screen.getByTestId("building-slot-0")).toHaveTextContent("🏠");
    expect(screen.getByRole("status")).toHaveTextContent(/placed/i);
    expect(onComplete).not.toHaveBeenCalled();
  });

  it("does not fill a target slot with a mismatched piece and allows another try", () => {
    render(<BuildingEngine game={{ ...base, config: { template: ["/\\", "[]", "/\\"], pieceOptions: ["/\\", "[]", "o"] } }} onInteraction={vi.fn()} onComplete={vi.fn()} />);

    fireEvent.click(screen.getByRole("button", { name: "Select Round stone" }));
    fireEvent.click(screen.getByTestId("building-slot-0"));
    expect(screen.getByTestId("building-slot-0")).not.toHaveTextContent("⚪");
    expect(screen.getByRole("status")).toHaveTextContent(/does not match/i);
    fireEvent.click(screen.getByRole("button", { name: "Select Roof peak" }));
    fireEvent.click(screen.getByTestId("building-slot-0"));
    expect(screen.getByTestId("building-slot-0")).toHaveTextContent("🏠");
  });

  it("allows the child to undo the most recent placement", () => {
    render(<BuildingEngine game={{ ...base, config: { template: ["/\\", "[]", "/\\"], pieceOptions: ["/\\", "[]", "o"] } }} onInteraction={vi.fn()} onComplete={vi.fn()} />);

    fireEvent.click(screen.getByRole("button", { name: "Select Roof peak" }));
    fireEvent.click(screen.getByTestId("building-slot-0"));
    expect(screen.getByTestId("building-slot-0")).toHaveAttribute("aria-pressed", "true");

    fireEvent.click(screen.getByRole("button", { name: "Undo last placement" }));
    expect(screen.getByTestId("building-slot-0")).toHaveAttribute("aria-pressed", "false");
    expect(screen.getByTestId("building-slot-0")).toBeDisabled();

    fireEvent.click(screen.getByRole("button", { name: "Select Roof peak" }));
    fireEvent.click(screen.getByTestId("building-slot-0"));
    expect(screen.getByTestId("building-slot-0")).toHaveAttribute("aria-pressed", "true");
  });

  it("supports open-ended construction without target matching or automatic completion", () => {
    const game = { ...base, config: { constructionMode: "open" as const, template: ["/\\", "[]"], pieceOptions: ["/\\", "[]", "o"] } };
    const onComplete = vi.fn();
    render(<BuildingEngine game={game} onInteraction={vi.fn()} onComplete={onComplete} />);
    expect(screen.getByText("Choose any piece and place it wherever you like. There is no model or single correct arrangement.")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Select Round stone" }));
    fireEvent.click(screen.getByTestId("building-slot-0"));
    expect(screen.getByTestId("building-slot-0")).toHaveTextContent("⚪");
    expect(onComplete).not.toHaveBeenCalled();
    expect(screen.getByRole("button", { name: "Finish building" })).toBeInTheDocument();
  });

  it("lets a child move and remove any placed piece in open construction", () => {
    const game = activeGames.find((item) => item.name === "Make a Garden")!;
    const onComplete = vi.fn();
    render(<BuildingEngine game={game} onInteraction={vi.fn()} onComplete={onComplete} />);

    fireEvent.click(screen.getByRole("button", { name: "Select Tree" }));
    fireEvent.click(screen.getByTestId("building-slot-0"));
    fireEvent.click(screen.getByRole("button", { name: "Select placed Tree at row 1, column 1 to move or remove" }));
    fireEvent.click(screen.getByTestId("building-slot-5"));

    expect(screen.getByTestId("building-slot-0")).not.toHaveTextContent("🌲");
    expect(screen.getByTestId("building-slot-5")).toHaveTextContent("🌲");

    fireEvent.click(screen.getByRole("button", { name: "Select placed Tree at row 2, column 2 to move or remove" }));
    fireEvent.click(screen.getByRole("button", { name: "Remove selected piece" }));
    expect(screen.getByTestId("building-slot-5")).not.toHaveTextContent("🌲");
    expect(onComplete).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole("button", { name: "Select Plant" }));
    fireEvent.click(screen.getByTestId("building-slot-3"));
    fireEvent.click(screen.getByRole("button", { name: "Finish building" }));
    const events = onComplete.mock.calls[0][2].trace.events;
    expect(events).toEqual(expect.arrayContaining([
      expect.objectContaining({ type: "building_open_piece_moved" }),
      expect.objectContaining({ type: "building_open_piece_removed" }),
    ]));
  });

  it("lets a child undo open construction and finish explicitly with participation-only evidence", () => {
    const game = { ...base, config: { constructionMode: "open" as const, pieceOptions: ["/\\", "[]", "o"] } };
    const onComplete = vi.fn();
    render(<BuildingEngine game={game} onInteraction={vi.fn()} onComplete={onComplete} />);
    fireEvent.click(screen.getByRole("button", { name: "Select Wall block" }));
    fireEvent.click(screen.getByTestId("building-slot-0"));
    fireEvent.click(screen.getByRole("button", { name: "Undo last placement" }));
    expect(screen.getByTestId("building-slot-0")).not.toHaveTextContent("🧱");
    expect(screen.queryByRole("button", { name: "Finish building" })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Select Wall block" }));
    fireEvent.click(screen.getByTestId("building-slot-5"));
    fireEvent.click(screen.getByRole("button", { name: "Finish building" }));
    expect(onComplete).toHaveBeenCalledTimes(1);
    expect(onComplete.mock.calls[0][0]).toBe(0);
    expect(onComplete.mock.calls[0][2]).toEqual(expect.objectContaining({
      trials: 0, correctTrials: 0, errors: 0, accuracy: 0,
      observations: expect.arrayContaining([expect.stringContaining("No target model")]),
      trace: expect.objectContaining({ events: expect.any(Array) }),
    }));
  });

  it("renders layouts longer than six pieces with the helper's four-column geometry", () => {
    const template = ["/\\", "[]", "o", "||", "Y", "*", "^", "="];
    const game = { ...base, config: { template, pieceOptions: template } };
    const { getByTestId } = render(<BuildingEngine game={game} onInteraction={vi.fn()} onComplete={vi.fn()} />);

    expect(getByTestId("building-board").style.gridTemplateColumns).toMatch(/^repeat\(4, minmax\(0(?:px)?, 1fr\)\)$/);
    for (let index = 0; index < template.length; index += 1) {
      expect(getByTestId(`building-slot-${index}`)).toBeInTheDocument();
    }
  });

  it("derives board dimensions from the actual layout coordinates", () => {
    expect(getBuildGridDimensions(getBuildLayout(8))).toEqual({ rows: 2, columns: 4 });
  });

  it("completes only after every spatial target has a matching placement", () => {
    const game = { ...base, config: { template: ["/\\", "[]", "/\\"], pieceOptions: ["/\\", "[]", "o"] } };
    const onComplete = vi.fn();
    render(<BuildingEngine game={game} onInteraction={vi.fn()} onComplete={onComplete} />);

    const placements = [
      ["Select Roof peak", "building-slot-0"],
      ["Select Wall block", "building-slot-1"],
      ["Select Roof peak", "building-slot-2"],
    ] as const;
    for (const [piece, slot] of placements) {
      fireEvent.click(screen.getByRole("button", { name: piece }));
      fireEvent.click(screen.getByTestId(slot));
    }
    expect(onComplete).toHaveBeenCalledTimes(1);
    expect(onComplete.mock.calls[0][0]).toBe(100);
    expect(onComplete.mock.calls[0][2]).toEqual(expect.objectContaining({
      trace: expect.objectContaining({ events: expect.any(Array) }),
    }));
  });
});

describe("Matching reduced-board integrity", () => {
  it("keeps both cards of a pair when a smaller visible field is configured", async () => {
    vi.spyOn(Math, "random").mockReturnValue(0);
    const game: GameConfig = {
      ...base,
      id: "small-matching-board",
      name: "Find a Pair",
      engine: "matching",
      category: "matching",
      config: { theme: "animals", pairs: 4, variant: "flip", cardsVisible: 2 },
    };
    const onComplete = vi.fn();
    const { container } = render(
      <MatchingEngine game={game} onInteraction={vi.fn()} onComplete={onComplete} />,
    );
    const cards = Array.from(container.querySelectorAll("button"));
    expect(cards).toHaveLength(2);

    fireEvent.click(cards[0]);
    fireEvent.click(cards[1]);
    await act(async () => {
      vi.advanceTimersByTime(600);
    });

    expect(onComplete).toHaveBeenCalledTimes(1);
  });
});

describe("Counting picnic manipulatives",()=>{
 it("places items individually and waits for the child to continue each scene",()=>{const onComplete=vi.fn();const game:GameConfig={...base,id:"picnic-counting",name:"Count the picnic",category:"counting",engine:"counting",config:{theme:"apples",max:5}};render(<CountingEngine game={game} onInteraction={vi.fn()} onComplete={onComplete}/>);expect(screen.getByRole("group",{name:"0 of 2 apples"})).toBeInTheDocument();fireEvent.click(screen.getByRole("button",{name:"Add one apple"}));expect(screen.getAllByTestId("counting-item")).toHaveLength(1);fireEvent.click(screen.getByRole("button",{name:"Add one apple"}));expect(screen.getByRole("button",{name:"Continue to next part"})).toBeInTheDocument();expect(onComplete).not.toHaveBeenCalled();fireEvent.click(screen.getByRole("button",{name:"Continue to next part"}));expect(screen.getByText("Set out the picnic treats")).toBeInTheDocument();});
 it("keeps undo available at the target until the child continues",()=>{const game:GameConfig={...base,id:"picnic-undo-at-target",name:"Count the picnic",category:"counting",engine:"counting",config:{theme:"apples",max:5}};render(<CountingEngine game={game} onInteraction={vi.fn()} onComplete={vi.fn()}/>);fireEvent.click(screen.getByRole("button",{name:"Add one apple"}));fireEvent.click(screen.getByRole("button",{name:"Add one apple"}));const undo=screen.getByRole("button",{name:"Undo last apple"});expect(undo).toBeEnabled();fireEvent.click(undo);expect(screen.getByRole("group",{name:"1 of 2 apples"})).toBeInTheDocument();expect(screen.queryByRole("button",{name:"Continue to next part"})).not.toBeInTheDocument();fireEvent.click(screen.getByRole("button",{name:"Add one apple"}));expect(screen.getByRole("button",{name:"Continue to next part"})).toBeInTheDocument();});
 it("uses authored English and Albanian plural labels, including irregular English forms",()=>{expect(COUNT_LABEL.apples.enPlural).toBe("apples");expect(COUNT_LABEL.fish.enPlural).toBe("fish");expect(COUNT_LABEL.butterflies.enPlural).toBe("butterflies");expect(COUNT_LABEL.starfish.enPlural).toBe("starfish");expect(COUNT_LABEL.apples.sqPlural).toBe("mollë");expect(COUNT_LABEL.birds.sqPlural).toBe("zogj");});
 it("renders Albanian instructions and object controls",()=>{const game:GameConfig={...base,id:"picnic-counting-sq",name:"Përgatit piknikun",category:"counting",engine:"counting",config:{theme:"apples",max:5,locale:"sq"}};localStorage.setItem("playground-life-language", "sq");render(<LanguageProvider><CountingEngine game={game} onInteraction={vi.fn()} onComplete={vi.fn()}/></LanguageProvider>);expect(screen.getByText(/Përgatitim një piknik/i)).toBeInTheDocument();expect(screen.getByText(/Vendos 2 mollë/i)).toBeInTheDocument();expect(screen.getByRole("button",{name:"Shto një mollë"})).toBeInTheDocument();expect(screen.getByRole("button",{name:"Dëgjo udhëzimin"})).toBeInTheDocument();});
});
