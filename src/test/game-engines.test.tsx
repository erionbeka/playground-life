import { ComponentType } from "react";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { allGames, GameConfig } from "@/data/games";
import { shuffleItems } from "@/lib/shuffle";
import { ENGINE_COMPONENTS } from "@/components/game/GameEngineView";
import { getBuildTemplate } from "@/components/game/engines/buildingUtils";
import { TRACE_PATHS } from "@/components/game/engines/TracingEngine";
import { speak } from "@/lib/speech";
import { LanguageProvider } from "@/context/LanguageContext";
import OddOneOutEngine from "@/components/game/engines/OddOneOutEngine";

vi.mock("@/lib/speech", () => ({ speak: vi.fn() }));

interface GameEngineProps {
  game: GameConfig;
  onInteraction: () => void;
  onComplete: (score: number) => void;
}

const engineComponents: Record<string, ComponentType<GameEngineProps>> = ENGINE_COMPONENTS;

const recognitionTargets: Record<string, string[]> = {
  "red things": ["🍎", "🚗", "🍓", "🌹"],
  "blue things": ["🫐", "🐟", "🔵"],
  "round objects": ["⚽", "🟡", "🍪"],
  "square objects": ["🟦", "⬜", "📦"],
  "learn animals": ["🐶", "🐱", "🐸", "🐰"],
  "learn emotions": ["😊", "😮", "😢", "😡"],
  "learn colors": ["🔴", "🔵", "🟢"],
  "learn shapes": ["🔺", "🟦", "⭐"],
  default: ["⭐"],
};

const sortingItemMap: Record<string, string[]> = {
  farm: ["🐄", "🐑", "🐓", "🚜"],
  city: ["🏙️", "🚕", "🚦", "🏢"],
};

function normalizeCategory(value: string) {
  return value.toLowerCase().replace(/\s+/g, "-");
}

async function advance(ms: number) {
  await act(async () => {
    vi.advanceTimersByTime(ms);
  });
}

function renderGame(game: GameConfig, onComplete = vi.fn()) {
  const Engine = engineComponents[game.engine];
  const utils = render(<Engine game={game} onInteraction={vi.fn()} onComplete={onComplete} />);
  return { ...utils, onComplete };
}

async function playGame(game: GameConfig, onComplete: ReturnType<typeof vi.fn>, container: HTMLElement) {
  switch (game.engine) {
    case "sandbox":
    case "bench": {
      if (game.engine === "bench") {
        fireEvent.click(screen.getByTestId("bench-invite"));
        fireEvent.click(screen.getByTestId("bench-accept"));
        fireEvent.click(screen.getByTestId("bench-add-idea"));
        fireEvent.click(screen.getByTestId("bench-finish"));
        break;
      }
      if (game.config.theme === "seesaw") {
        fireEvent.click(screen.getByTestId("seesaw-place-middle"));
        fireEvent.click(screen.getByTestId("seesaw-finish"));
        break;
      }
      if (game.config.theme === "swings") {
        fireEvent.click(screen.getByTestId("swing-pace-slow"));
        fireEvent.click(screen.getByTestId("swing-ready"));
        fireEvent.click(screen.getByTestId("swing-stop"));
        fireEvent.click(screen.getByTestId("swing-finish-now"));
        break;
      }
      if (game.config.theme === "beach") {
        fireEvent.click(screen.getByTestId("sandy-add-circle"));
        fireEvent.click(screen.getByTestId("sandy-finish"));
        break;
      }
      let safety = 0;
      while (!onComplete.mock.calls.length && safety < 12) {
        const choice = container.querySelector('[data-testid="play-choice-option"]') as HTMLButtonElement | null;
        if (!choice) break;
        fireEvent.click(choice);
        const continueButton = screen.queryByRole("button", { name: /continue play|finish play idea/i });
        if (continueButton) fireEvent.click(continueButton);
        safety += 1;
      }
      break;
    }
    case "slide": {
      fireEvent.click(screen.getByTestId("slide-wait-clear"));
      fireEvent.click(screen.getByTestId("slide-climb-step"));
      fireEvent.click(screen.getByTestId("slide-climb-step"));
      fireEvent.click(screen.getByTestId("slide-climb-step"));
      fireEvent.click(screen.getByTestId("slide-reached-top"));
      fireEvent.click(screen.getByTestId("slide-ready"));
      fireEvent.click(screen.getByTestId("slide-descend"));
      fireEvent.click(screen.getByTestId("slide-finish"));
      break;
    }
    case "building": {
      if (game.config.constructionMode === "open") {
        const firstPiece = screen.getAllByRole("button").find((button) => /^Select /.test(button.getAttribute("aria-label") || button.textContent || ""));
        if (!firstPiece) throw new Error("open construction piece tray missing");
        fireEvent.click(firstPiece);
        fireEvent.click(screen.getByTestId("building-slot-0"));
        fireEvent.click(screen.getByRole("button", { name: /finish building/i }));
        break;
      }
      const template = getBuildTemplate(game.config as { scene?: string; template?: string[] });
      const pieceLabels: Record<string, string> = {
        "[]": "Wall block", "/\\": "Roof peak", "\\/": "Angled block", "||": "Support pillar",
        o: "Round stone", Y: "Tree", "*": "Star topper", "^": "Castle spire", "=": "Window",
        "<>": "Gem", "+": "Door", A: "Books", "~": "Wave", "><>": "Fish", X: "Tile",
        T: "Plant", "->": "Vehicle",
      };
      for (let slotIndex = 0; slotIndex < template.length; slotIndex += 1) {
        const piece = template[slotIndex];
        const label = pieceLabels[piece] || piece;
        fireEvent.click(screen.getByRole("button", { name: `Select ${label}` }));
        fireEvent.click(screen.getByTestId(`building-slot-${slotIndex}`));
      }
      break;
    }
    case "matching": {
      if (String(game.config.matchStyle || game.config.variant) === "category") {
        let safety = 0;
        while (!onComplete.mock.calls.length && safety < 200) {
          const card = screen.queryByRole("button", { name: /card$/i });
          if (card) fireEvent.click(card);
          const bins = screen.queryAllByRole("button", { name: /category$/i });
          for (const bin of bins) {
            if (onComplete.mock.calls.length) break;
            fireEvent.click(bin);
            await advance(20);
          }
          await advance(50);
          safety += 1;
        }
        break;
      }
      let safety = 0;
      while (!onComplete.mock.calls.length && safety < 200) {
        const groups = new Map<string, HTMLButtonElement[]>();
        const buttons = Array.from(container.querySelectorAll("button")) as HTMLButtonElement[];
        for (const button of buttons) {
          if (button.disabled) continue;
          const label = button.getAttribute("data-pair-id") || button.getAttribute("aria-label") || button.textContent || "";
          groups.set(label, [...(groups.get(label) || []), button]);
        }
        let progressed = false;
        for (const group of groups.values()) {
          if (onComplete.mock.calls.length) break;
          if (group.length >= 2) {
            fireEvent.click(group[0]);
            fireEvent.click(group[1]);
            progressed = true;
            await advance(600);
          }
        }
        if (!progressed) await advance(600);
        safety += 1;
      }
      break;
    }
    case "sequence": {
      const firstStep = screen.queryAllByTestId("sequence-available-item")[0];
      if (firstStep) fireEvent.click(firstStep);
      const finish = screen.queryByRole("button", { name: /finish sequence/i });
      if (finish) fireEvent.click(finish);
      break;
    }
    case "sorting": {
      if (game.config.sortingMode === "open") {
        let safety = 0;
        while (container.querySelector("[data-testid=sorting-current-item]") && safety < 40) {
          fireEvent.click(container.querySelector("[data-testid=sorting-category-0]")!);
          safety += 1;
        }
        const finish = screen.queryByRole("button", { name: /finish collections/i });
        if (finish) fireEvent.click(finish);
        break;
      }
      let safety = 0;
      while (!onComplete.mock.calls.length && safety < 40) {
        const item = container.querySelector('[data-testid="sorting-current-item"]');
        if (!item) break;
        const categoryIndex = Number(item.getAttribute("data-category-index"));
        const category = container.querySelector(`[data-testid="sorting-category-${categoryIndex}"]`);
        if (!category) break;
        fireEvent.click(category);
        safety += 1;
      }
      break;
    }
    case "tapping": {
      fireEvent.click(screen.getByRole("button", { name: /finish activity/i }));
      break;
    }
    case "action-imitation": {
      fireEvent.click(screen.getByTestId("action-imitation-choice-wave"));
      fireEvent.click(screen.getByTestId("action-imitation-adult-model"));
      fireEvent.click(screen.getByTestId("action-imitation-tried"));
      fireEvent.click(screen.getByTestId("action-imitation-finish"));
      break;
    }
    case "face-builder": {
      fireEvent.click(screen.getByRole("button", { name: /finish face/i }));
      break;
    }
    case "situation-feelings": {
      let safety = 0;
      while (!onComplete.mock.calls.length && safety < 8) {
        const choice = screen.queryByRole("button", { name: "Happy" });
        if (choice) fireEvent.click(choice);
        const advance = screen.queryByRole("button", { name: /next situation|finish/i });
        if (!advance) break;
        fireEvent.click(advance);
        safety += 1;
      }
      break;
    }
    case "social": {
      let safety = 0;
      while (!onComplete.mock.calls.length && safety < 8) {
        const choice = container.querySelector('[data-testid="social-choice-option"]') as HTMLButtonElement | null;
        if (!choice) break;
        fireEvent.click(choice);
        const continueButton = screen.queryByRole("button", { name: /continue story|finish our story/i });
        if (continueButton) fireEvent.click(continueButton);
        safety += 1;
      }
      break;
    }
    case "recognition": {
      for (const button of screen.getAllByRole("button")) {
        if (onComplete.mock.calls.length) break;
        fireEvent.click(button);
      }
      break;
    }
    case "counting": {
      let safety = 0;
      while (!onComplete.mock.calls.length && safety < 30) {
        const add = screen.queryByRole("button", { name: /Add one/i });
        if (add && !add.hasAttribute("disabled")) fireEvent.click(add);
        const next = screen.queryByRole("button", { name: /Continue to next part|Finish picnic/i });
        if (next) fireEvent.click(next);
        safety += 1;
      }
      break;
    }
    case "sound-memory": {
      let safety = 0;
      while (!onComplete.mock.calls.length && safety < 80) {
        const bell = screen.queryByRole("button", { name: "Bell 1" });
        if (bell && !(bell as HTMLButtonElement).disabled) fireEvent.click(bell);
        else await advance(2500);
        safety += 1;
      }
      break;
    }
    case "memory": {
      await advance(2500);
      fireEvent.click(screen.getByRole("button", { name: /hide pictures now/i }));
      let safety = 0;
      while (!onComplete.mock.calls.length && safety < 8) {
        const choices = screen.queryAllByRole("button", { name: /^choose /i }).filter((button) => !(button as HTMLButtonElement).disabled);
        if (!choices.length) break;
        fireEvent.click(choices[0]);
        safety += 1;
      }
      break;
    }
    case "choice-request": {
      let safety = 0;
      while (!onComplete.mock.calls.length && safety < 16) {
        const buttons = screen.queryAllByRole("button");
        if (buttons.length === 0) break;
        fireEvent.click(buttons[buttons.length - 1]);
        await advance(2000);
        safety += 1;
      }
      break;
    }
    case "regulation":
    case "flexible": {
      let safety = 0;
      while (!onComplete.mock.calls.length && safety < 24) {
        const buttons = screen.queryAllByRole("button");
        if (buttons.length === 0) break;
        fireEvent.click(buttons[buttons.length - 1]);
        await advance(400);
        safety += 1;
      }
      break;
    }
    case "tracing": {
      const field = container.querySelector('[data-tracing-field="true"]') as HTMLElement | null;
      if (!field) throw new Error("tracing field missing");
      Object.defineProperty(field, "getBoundingClientRect", {
        configurable: true,
        value: () => ({ left: 0, top: 0, width: 400, height: 400, right: 400, bottom: 400, x: 0, y: 0, toJSON: () => ({}) }),
      });
      const theme = String(game.config.theme || "trace lines").toLowerCase();
      const path = TRACE_PATHS[theme] || TRACE_PATHS["trace lines"];
      for (const [x, y] of path.points) {
        fireEvent.pointerDown(field, { clientX: x * 4, clientY: y * 4 });
        await advance(20);
      }
      fireEvent.click(screen.getByRole("button", { name: /^finish$/i }));
      await advance(100);
      break;
    }
    case "listen": {
      let safety = 0;
      while (!onComplete.mock.calls.length && safety < 40) {
        for (const button of Array.from(container.querySelectorAll('[data-testid^="listen-option-"]'))) {
          fireEvent.click(button);
          await advance(900);
          if (onComplete.mock.calls.length) break;
        }
        safety += 1;
      }
      break;
    }
    case "intraverbal": {
      let safety = 0;
      while (!onComplete.mock.calls.length && safety < 40) {
        for (const button of Array.from(container.querySelectorAll('[data-testid^="intraverbal-option-"]'))) {
          fireEvent.click(button);
          await advance(1200);
          if (onComplete.mock.calls.length) break;
        }
        safety += 1;
      }
      break;
    }
    case "sentence-builder":
    case "comment": {
      const prefix = game.engine === "sentence-builder" ? "sentence-option-" : `${game.engine}-option-`;
      let safety = 0;
      while (!onComplete.mock.calls.length && safety < 40) {
        const options = container.querySelector('[data-testid="sentence-options"], [data-testid="intraverbal-options"]');
        const answer = options?.getAttribute("data-correct-answer");
        const button = answer
          ? Array.from(container.querySelectorAll('[data-testid^="sentence-option-"], [data-testid^="intraverbal-option-"]')).find(
              (entry) => entry.getAttribute("data-testid") === `${prefix}${answer}`,
            )
          : container.querySelector(`[data-testid^="${prefix}"]`);
        if (button) fireEvent.click(button);
        await advance(1800);
        safety += 1;
      }
      break;
    }
    case "echoic": {
      fireEvent.click(screen.getByTestId("echoic-choice-0"));
      fireEvent.click(screen.getByTestId("echoic-listen-only"));
      fireEvent.click(screen.getByTestId("echoic-finish"));
      break;
    }
    case "pattern-next": {
      for (let round = 0; round < 3; round += 1) {
        const choice = screen.getAllByRole("button", { name: /^Choose / })[0];
        fireEvent.click(choice);
        const next = screen.queryByRole("button", { name: round === 2 ? "Finish activity" : "Continue" });
        if (next) fireEvent.click(next);
      }
      break;
    }
    case "odd-one-out": {
      let safety=0;
      while(!onComplete.mock.calls.length && safety<8){
        const choice=screen.queryAllByTestId("odd-one-out-option")[0];
        if(!choice) break;
        fireEvent.click(choice);
        const next=screen.queryByRole("button",{name:/continue|finish activity/i});
        if(next) fireEvent.click(next);
        safety+=1;
      }
      break;
    }
    case "magic-toys": {
      let safety = 0;
      while (!onComplete.mock.calls.length && safety < 60) {
        const buttons = screen.queryAllByRole("button");
        if (buttons.length === 0) {
          await advance(200);
          safety += 1;
          continue;
        }
        for (const button of buttons) {
          if (onComplete.mock.calls.length) break;
          fireEvent.click(button);
          await advance(150);
        }
        await advance(500);
        safety += 1;
      }
      break;
    }
    default:
      throw new Error(`Unhandled engine ${game.engine}`);
  }
}

beforeEach(() => {
  vi.clearAllMocks();
  vi.useFakeTimers();
  vi.spyOn(Math, "random").mockReturnValue(0);
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe("game engine smoke coverage", () => {
  it("lets the child explore and revise any picture without scoring", () => {
    const game: GameConfig = { id:"odd-open", name:"Odd One Out", emoji:"🔍", category:"thinking", engine:"odd-one-out", description:"", skills:["exploration"], difficulty:"easy", estimatedMinutes:1, supportsShared:false, supportsMultiplayer:false, config:{theme:"animals"} };
    const onComplete=vi.fn();
    const {container}=renderGame(game,onComplete);
    const options=container.querySelectorAll('[data-testid="odd-one-out-option"]');
    expect(options).toHaveLength(4);
    fireEvent.click(options[0]); fireEvent.click(options[1]);
    expect(options[1]).toHaveAttribute("aria-pressed","true");
    expect(screen.getByRole("status")).toHaveTextContent(/choice is saved/i);
    expect(onComplete).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button",{name:"Continue"}));
    expect(screen.getByText(/Round 2 of 4/i)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button",{name:"Stop for now"}));
    expect(onComplete).toHaveBeenCalledTimes(1);
    expect(onComplete.mock.calls[0][0]).toBe(0);
    expect(onComplete.mock.calls[0][2]).toEqual(expect.objectContaining({trials:0,correctTrials:0,errors:0,accuracy:0}));
  });

  it("supports Albanian controls and finishing all picture groups", () => {
    const previousLanguage = localStorage.getItem("playground-life-language");
    localStorage.setItem("playground-life-language", "sq");
    try {
      const game: GameConfig = { id:"odd-open-sq", name:"Odd One Out", emoji:"🔍", category:"thinking", engine:"odd-one-out", description:"", skills:["exploration"], difficulty:"easy", estimatedMinutes:1, supportsShared:false, supportsMultiplayer:false, config:{theme:"animals"} };
      const onComplete=vi.fn();
      render(<LanguageProvider><OddOneOutEngine game={game} onInteraction={vi.fn()} onComplete={onComplete}/></LanguageProvider>);
      expect(screen.getByText("Gjej të ndryshmen")).toBeInTheDocument();
      expect(screen.getByRole("button",{name:"Ndalu për tani"})).toBeInTheDocument();
      for(let round=0;round<4;round+=1){
        fireEvent.click(screen.getAllByTestId("odd-one-out-option")[0]);
        fireEvent.click(screen.getByRole("button",{name:round===3 ? "Përfundo lojën" : "Vazhdo"}));
      }
      expect(onComplete).toHaveBeenCalledTimes(1);
      expect(onComplete.mock.calls[0][2]).toEqual(expect.objectContaining({trials:0,accuracy:0}));
    } finally {
      if (previousLanguage === null) localStorage.removeItem("playground-life-language");
      else localStorage.setItem("playground-life-language", previousLanguage);
    }
  });

  it("keeps What's Missing child-paced, revisable, and unscored", async () => {
    const game: GameConfig = {
      id: "whats-missing-evidence",
      name: "What's Missing?",
      emoji: "🔍",
      category: "memory",
      engine: "whats-missing",
      description: "",
      skills: ["visual exploration"],
      difficulty: "easy",
      estimatedMinutes: 1,
      supportsShared: false,
      supportsMultiplayer: false,
      config: { theme: "animals", rounds: 2 },
    };
    const onComplete = vi.fn();
    renderGame(game, onComplete);

    expect(screen.getByRole("button", { name: "Hide pictures" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /choice/ })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Hide pictures" }));

    const choices = screen.getAllByRole("button", { name: /^Choose / });
    fireEvent.click(choices[0]);
    fireEvent.click(choices[1]);
    expect(choices[1]).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByRole("button", { name: "Show pictures again" })).toBeInTheDocument();
    expect(onComplete).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole("button", { name: "Continue" }));
    expect(screen.getByRole("button", { name: "Hide pictures" })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Hide pictures" }));
    fireEvent.click(screen.getAllByRole("button", { name: /^Choose / })[0]);
    fireEvent.click(screen.getByRole("button", { name: "Finish activity" }));

    expect(onComplete).toHaveBeenCalledTimes(1);
    expect(onComplete.mock.calls[0][0]).toBe(0);
    expect(onComplete.mock.calls[0][2]).toEqual(expect.objectContaining({
      trials: 0,
      correctTrials: 0,
      errors: 0,
      accuracy: 0,
      observations: expect.arrayContaining([
        expect.stringContaining("explored 2 of 2"),
        expect.stringContaining("visual-memory"),
      ]),
    }));
  });

  it("allows stopping What's Missing during the preview without completing a round", () => {
    const game: GameConfig = {
      id: "whats-missing-stop",
      name: "What's Missing?",
      emoji: "🔍",
      category: "memory",
      engine: "whats-missing",
      description: "",
      skills: [],
      difficulty: "easy",
      estimatedMinutes: 1,
      supportsShared: false,
      supportsMultiplayer: false,
      config: { theme: "animals" },
    };
    const onComplete = vi.fn();
    renderGame(game, onComplete);
    fireEvent.click(screen.getByRole("button", { name: "Stop for now" }));
    expect(onComplete).toHaveBeenCalledTimes(1);
    expect(onComplete.mock.calls[0][2]).toEqual(expect.objectContaining({
      completedSuccessfully: false,
      trials: 0,
      accuracy: 0,
      observations: expect.arrayContaining([expect.stringContaining("chose to stop")]),
    }));
  });

  it("offers child-requested Sound Memory replay after a mismatch and allows stopping", async () => {
    const game: GameConfig = {
      id: "sound-memory-replay",
      name: "Rainbow Sound Memory",
      emoji: "🔔",
      category: "memory",
      engine: "sound-memory",
      description: "",
      skills: ["auditory memory"],
      difficulty: "easy",
      estimatedMinutes: 1,
      supportsShared: false,
      supportsMultiplayer: false,
      config: { theme: "rainbow", startLevel: "easy" },
    };
    const onComplete = vi.fn();
    renderGame(game, onComplete);

    await advance(2000);
    expect(screen.getByText(/Your turn/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Bell 2" }));
    expect(screen.getByRole("status")).toHaveTextContent(/different tune/i);
    expect(onComplete).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole("button", { name: "Play melody again" }));
    expect(screen.getByText(/Listen to the tune/i)).toBeInTheDocument();
    await advance(2000);
    expect(screen.getByText(/Your turn/i)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Stop for now" }));
    expect(onComplete).toHaveBeenCalledTimes(1);
    expect(onComplete.mock.calls[0][2]).toEqual(expect.objectContaining({ trials: 0, accuracy: 0, errors: 0, completedSuccessfully: false }));
  });

  it("allows a child to stop Memory during the preview without creating a score", () => {
    const game: GameConfig = {
      id: "memory-stop-preview",
      name: "Object Memory",
      emoji: "🧠",
      category: "memory",
      engine: "memory",
      description: "",
      skills: ["visual recall"],
      difficulty: "easy",
      estimatedMinutes: 1,
      supportsShared: false,
      supportsMultiplayer: false,
      config: { theme: "objects" },
    };
    const onComplete = vi.fn();
    renderGame(game, onComplete);
    fireEvent.click(screen.getByRole("button", { name: "Stop for now" }));
    expect(onComplete).toHaveBeenCalledTimes(1);
    expect(onComplete.mock.calls[0][2]).toEqual(expect.objectContaining({
      completedSuccessfully: false,
      trials: 0,
      correctTrials: 0,
      errors: 0,
      accuracy: 0,
    }));
  });

  it("keeps memory choices stable, allows a retry, and records the actual attempts", async () => {
    const game: GameConfig = {
      id: "memory-retry",
      name: "Animal Memory Cards",
      emoji: "🧠",
      category: "memory",
      engine: "memory",
      description: "",
      skills: ["visual memory"],
      difficulty: "medium",
      estimatedMinutes: 1,
      supportsShared: false,
      supportsMultiplayer: false,
      config: { theme: "animals", items: 4 },
    };
    const onComplete = vi.fn();
    renderGame(game, onComplete);
    fireEvent.click(screen.getByRole("button", { name: "Hide pictures now" }));
    fireEvent.click(screen.getByRole("button", { name: "Show pictures again" }));
    expect(screen.getByText("Remember these items")).toBeInTheDocument();
    await advance(2000);
    fireEvent.click(screen.getByRole("button", { name: "Hide pictures now" }));

    const firstOptions = screen.getAllByRole("button", { name: /^choose /i }).map((button) => button.getAttribute("aria-label"));
    const wrong = screen.getAllByRole("button", { name: /^choose /i }).find((button) => button.getAttribute("aria-label") !== "Choose rabbit");
    expect(wrong).toBeDefined();
    fireEvent.click(wrong!);

    expect(onComplete).not.toHaveBeenCalled();
    expect(screen.getByRole("status")).toHaveTextContent(/try another picture/i);
    expect(wrong).toBeDisabled();
    expect(screen.getAllByRole("button", { name: /^choose /i }).map((button) => button.getAttribute("aria-label"))).toEqual(firstOptions);

    fireEvent.click(screen.getByRole("button", { name: "Choose rabbit" }));
    expect(onComplete).toHaveBeenCalledTimes(1);
    expect(onComplete.mock.calls[0][1]).toBeUndefined();
    expect(onComplete.mock.calls[0][2]).toEqual(expect.objectContaining({
      completedSuccessfully: true,
      trials: 0,
      correctTrials: 0,
      errors: 0,
      accuracy: 0,
      observations: expect.arrayContaining([expect.stringContaining("not a measure of memory ability")]),
      trace: expect.objectContaining({
        trials: [],
        events: expect.arrayContaining([
          expect.objectContaining({ type: "replay_memory_choice" }),
        ]),
      }),
    }));
  });

  for (const game of allGames) {
    it(`completes ${game.id} ${game.name}`, async () => {
      const { container, onComplete } = renderGame(game);
      await playGame(game, onComplete, container);
      expect(onComplete).toHaveBeenCalled();
      const metrics = onComplete.mock.calls[0][2];
      expect(metrics, `${game.id} (${game.name}) must return completion metrics`).toEqual(
        expect.objectContaining({
          completedSuccessfully: expect.any(Boolean),
          trials: expect.any(Number),
          correctTrials: expect.any(Number),
          errors: expect.any(Number),
          accuracy: expect.any(Number),
          trace: expect.objectContaining({
            gameId: game.id,
            events: expect.any(Array),
          }),
        }),
      );
      if (game.engine === "social") {
        expect(onComplete.mock.calls[0][0]).toBe(0);
        expect(onComplete.mock.calls[0][1]).toBeUndefined();
        expect(onComplete.mock.calls[0][2]).toEqual(expect.objectContaining({
          trials: 0,
          correctTrials: 0,
          errors: 0,
          accuracy: 0,
        }));
      } else {
        expect(onComplete.mock.calls[0][1]).toBeUndefined();
      }
    });
  }
});

describe("regressions", () => {
  it("supports one-at-a-time picnic placement, undo, and honest participation evidence", () => {
    const game: GameConfig = { id:"counting-apples-placement",name:"Count Apples",emoji:"🍎",category:"counting",engine:"counting",description:"",skills:["counting"],difficulty:"easy",estimatedMinutes:1,supportsShared:false,supportsMultiplayer:false,config:{theme:"apples",max:5} };
    const onComplete=vi.fn(); vi.mocked(speak).mockClear(); renderGame(game,onComplete);
    expect(screen.getByRole("group",{name:"0 of 2 apples"})).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button",{name:"Hear counting instructions"}));
    expect(speak).toHaveBeenCalledWith("Add 2 apples for our picnic.");
    fireEvent.click(screen.getByRole("button",{name:"Add one apple"}));
    fireEvent.click(screen.getByRole("button",{name:"Undo last apple"}));
    expect(screen.queryAllByTestId("counting-item")).toHaveLength(0);
    fireEvent.click(screen.getByRole("button",{name:"Add one apple"}));
    fireEvent.click(screen.getByRole("button",{name:"Add one apple"}));
    fireEvent.click(screen.getByRole("button",{name:"Continue to next part"}));
    for(const [count,next] of [[3,"Continue to next part"],[4,"Finish picnic"]] as const){
      for(let i=0;i<count;i++)fireEvent.click(screen.getByRole("button",{name:"Add one apple"}));
      fireEvent.click(screen.getByRole("button",{name:next}));
    }
    expect(onComplete).toHaveBeenCalledTimes(1);
    expect(onComplete.mock.calls[0][0]).toBe(0);
    expect(onComplete.mock.calls[0][2]).toEqual(expect.objectContaining({trials:0,correctTrials:0,errors:0,accuracy:0,trace:expect.objectContaining({events:expect.arrayContaining([expect.objectContaining({type:"counting_picnic_item_added"}),expect.objectContaining({type:"counting_picnic_item_removed"}),expect.objectContaining({type:"counting_picnic_scene_continued"})])})}));
  });

  it("uses a real picture symbol for themed counting sets beyond the original twelve", () => {
    const game: GameConfig = {
      id: "counting-penguins-visual",
      name: "Count Penguins",
      emoji: "🐧",
      category: "counting",
      engine: "counting",
      description: "",
      skills: ["counting"],
      difficulty: "easy",
      estimatedMinutes: 1,
      supportsShared: false,
      supportsMultiplayer: false,
      config: { theme: "penguins", max: 6 },
    };
    renderGame(game);
    expect(screen.getByRole("group", { name: "0 of 2 penguins" })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Add one penguin" }));
    expect(screen.getAllByTestId("counting-item")).toHaveLength(1);
    expect(screen.getByTestId("counting-item").textContent).toBe("🐧");
  });
  it("lets a child choose when to leave the slide steps and stop mid-play without a score", () => {
    const game: GameConfig = { id: "slide-fun-child-paced", name: "Slide Fun", emoji: "🛝", category: "playground", engine: "slide", description: "", skills: [], difficulty: "easy", estimatedMinutes: 1, supportsShared: false, supportsMultiplayer: false, config: { theme: "slide" } };
    const onComplete = vi.fn();
    renderGame(game, onComplete);
    fireEvent.click(screen.getByTestId("slide-wait-clear"));
    fireEvent.click(screen.getByTestId("slide-climb-step"));
    expect(screen.getByTestId("slide-child-status")).toHaveTextContent("You are climbing");
    expect(screen.getByTestId("slide-reached-top")).toBeEnabled();
    fireEvent.click(screen.getByTestId("slide-reached-top"));
    expect(screen.getByTestId("slide-child-status")).toHaveTextContent("You are at the top");
    fireEvent.click(screen.getByTestId("slide-stop"));
    expect(onComplete).toHaveBeenCalledTimes(1);
    expect(onComplete.mock.calls[0][0]).toBe(0);
    expect(onComplete.mock.calls[0][2]).toEqual(expect.objectContaining({
      completedSuccessfully: false, trials: 0, correctTrials: 0, errors: 0, accuracy: 0,
      trace: expect.objectContaining({ trials: [], events: expect.arrayContaining([expect.objectContaining({ type: "slide_reached_top" }), expect.objectContaining({ type: "slide_play_stopped" })]) }),
      observations: expect.arrayContaining([expect.stringContaining("chose to stop"), expect.stringContaining("did not observe a real playground")]),
    }));
  });

  it("allows stopping Slide Fun directly from the queue in Albanian", () => {
    localStorage.setItem("playground-life-language", "sq");
    const game: GameConfig = { id: "slide-fun-stop-sq", name: "Slide Fun", emoji: "🛝", category: "playground", engine: "slide", description: "", skills: [], difficulty: "easy", estimatedMinutes: 1, supportsShared: false, supportsMultiplayer: false, config: { theme: "slide" } };
    const onComplete = vi.fn();
    render(<LanguageProvider><>{(() => { const Engine = engineComponents.slide; return <Engine game={game} onInteraction={vi.fn()} onComplete={onComplete} />; })()}</></LanguageProvider>);
    localStorage.removeItem("playground-life-language");
    expect(screen.getByRole("button", { name: "Ndalu për tani" })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Ndalu për tani" }));
    expect(onComplete).toHaveBeenCalledTimes(1);
    expect(onComplete.mock.calls[0][2]).toEqual(expect.objectContaining({ completedSuccessfully: false, trials: 0, accuracy: 0 }));
  });
  it("routes Swing Together to its dedicated pace, pause, and stop routine", () => {
    const game: GameConfig = {
      id: "playground-swing-animation",
      name: "Swing Together",
      emoji: "🎠",
      category: "playground",
      engine: "sandbox",
      description: "",
      skills: [],
      difficulty: "easy",
      estimatedMinutes: 1,
      supportsShared: false,
      supportsMultiplayer: false,
      config: { theme: "swings" },
    };
    renderGame(game);

    expect(screen.getByTestId("swing-together-activity")).toBeInTheDocument();
    expect(screen.getByTestId("swing-pace-slow")).toBeInTheDocument();
    fireEvent.click(screen.getByTestId("swing-ready"));
    expect(screen.getByTestId("swing-count")).toBeInTheDocument();
    expect(screen.getByTestId("swing-pause")).toBeInTheDocument();
    fireEvent.click(screen.getByTestId("swing-stop"));
    expect(screen.getByTestId("swing-finish-now")).toBeInTheDocument();
  });

  it("routes See-Saw Balance to a working lever model with unscored evidence", () => {
    const game: GameConfig = {
      id: "playground-seesaw-animation",
      name: "See-Saw Balance",
      emoji: "⚖️",
      category: "playground",
      engine: "sandbox",
      description: "",
      skills: [],
      difficulty: "easy",
      estimatedMinutes: 1,
      supportsShared: false,
      supportsMultiplayer: false,
      config: { theme: "seesaw" },
    };
    const { onComplete } = renderGame(game);

    expect(screen.getByTestId("seesaw-balance-activity")).toBeInTheDocument();
    expect(screen.queryByTestId("play-choice-option")).not.toBeInTheDocument();
    fireEvent.click(screen.getByTestId("seesaw-weight-heavy"));
    fireEvent.click(screen.getByTestId("seesaw-place-near"));
    expect(screen.getByTestId("seesaw-balance-status")).toHaveTextContent("The seesaw is level!");
    fireEvent.click(screen.getByTestId("seesaw-move-farther"));
    expect(screen.getByTestId("seesaw-balance-status")).toHaveTextContent("Your side is lower.");
    fireEvent.click(screen.getByTestId("seesaw-finish"));

    expect(onComplete).toHaveBeenCalledTimes(1);
    expect(onComplete.mock.calls[0][2].trials).toBe(0);
    expect(onComplete.mock.calls[0][2].observations.join(" ")).toMatch(/does not assess physical balance/i);
  });
  it("offers real picture choices for Pick Your Favorite", () => {
    const game: GameConfig = {
      id: "choice-favorite-options",
      name: "Pick Your Favorite",
      emoji: "⭐",
      category: "language",
      engine: "choice-request",
      description: "",
      skills: [],
      difficulty: "easy",
      estimatedMinutes: 1,
      supportsShared: false,
      supportsMultiplayer: false,
      config: { theme: "favorite", rounds: 1 },
    };
    renderGame(game);

    expect(screen.getByText("Which color do you choose?")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Blue request" })).toHaveTextContent("🔵");
    expect(screen.getByRole("button", { name: "Red request" })).toHaveTextContent("🔴");
    expect(screen.getByRole("button", { name: "Yellow request" })).toHaveTextContent("🟡");
    expect(screen.getByText("Grow your message")).toBeInTheDocument();
  });

  it("uses the requested symbol rather than a generic playing-card emoji", () => {
    const game: GameConfig = {
      id: "choice-help-visual",
      name: "Ask For Help",
      emoji: "🆘",
      category: "language",
      engine: "choice-request",
      description: "",
      skills: [],
      difficulty: "medium",
      estimatedMinutes: 1,
      supportsShared: false,
      supportsMultiplayer: false,
      config: { theme: "help", rounds: 1 },
    };
    renderGame(game);

    expect(screen.getByRole("button", { name: "Tap the help card request" })).toHaveTextContent("🆘");
    expect(screen.queryByText("🃏")).toBeNull();
  });
  it("shows visual symbols and consent-aware choices in greeting scenarios", () => {
    const game: GameConfig = {
      id: "social-greetings-visual",
      name: "Greetings",
      emoji: "🤝",
      category: "social",
      engine: "social",
      description: "",
      skills: [],
      difficulty: "easy",
      estimatedMinutes: 1,
      supportsShared: false,
      supportsMultiplayer: false,
      config: { theme: "greetings" },
    };
    renderGame(game);

    expect(screen.getByRole("button", { name: /Wave and say hi/ })).toHaveTextContent("👋");
    expect(screen.queryByRole("button", { name: /hug|eye contact/i })).toBeNull();
    expect(screen.getByRole("button", { name: /Let them start the hello/i })).toBeInTheDocument();
  });

  it("offers a neutral or declining comment choice instead of only positive comments", () => {
    const game: GameConfig = {
      id: "comment-balanced-options",
      name: "Conversation Starter",
      emoji: "💬",
      category: "language",
      engine: "comment",
      description: "",
      skills: [],
      difficulty: "medium",
      estimatedMinutes: 1,
      supportsShared: false,
      supportsMultiplayer: false,
      config: { theme: "conversation", rounds: 1 },
    };
    renderGame(game);

    expect(screen.getByRole("button", { name: "Comment What is on it?" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Comment not for me" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Comment yummy" })).toBeInTheDocument();
  });

  it("uses four distinct steps for daily-living routines rather than repeating items", async () => {
    const dailyRoutines = allGames.filter((game) => game.category === "daily-living");
    expect(dailyRoutines.length).toBeGreaterThan(0);
    expect(dailyRoutines.every((game) => game.config.steps === 4)).toBe(true);

    const settingTable = dailyRoutines.find((game) => game.name === "Setting the Table");
    expect(settingTable).toBeDefined();
    renderGame(settingTable!);
    expect(screen.getAllByTestId("sequence-available-item")).toHaveLength(4);
    expect(screen.getByText("Choose a step")).toBeInTheDocument();
    expect(screen.queryByText(/Step 1 of 4/i)).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Finish sequence/i })).toBeEnabled();
  });

  it("reads each direction once and only repeats it when the sound button is pressed", async () => {
    vi.mocked(speak).mockClear();
    const game: GameConfig = {
      id: "listen-no-auto-repeat",
      name: "Following Directions",
      emoji: "👂",
      category: "language",
      engine: "listen",
      description: "",
      skills: [],
      difficulty: "medium",
      estimatedMinutes: 1,
      supportsShared: false,
      supportsMultiplayer: false,
      config: {
        rounds: 1,
        directions: [{
          say: "Touch the cup, then the apple",
          steps: ["cup", "apple"],
          options: [
            { label: "cup", emoji: "🥤" },
            { label: "apple", emoji: "🍎" },
            { label: "book", emoji: "📘" },
          ],
        }],
      },
    };
    const onComplete = vi.fn();
    renderGame(game, onComplete);

    expect(speak).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Choose book" }));
    expect(speak).not.toHaveBeenCalled();
    expect(screen.getByText(/Not quite\. Try again, or use the sound button/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Choose cup" }));
    await advance(700);
    expect(screen.getByText("Step 2 of 2")).toBeInTheDocument();
    expect(speak).not.toHaveBeenCalled();

    fireEvent.click(screen.getByTestId("listen-hear-again"));
    expect(speak).toHaveBeenCalledTimes(1);
    fireEvent.click(screen.getByRole("button", { name: "Choose apple" }));
    await advance(700);
    expect(onComplete).toHaveBeenCalledTimes(1);
    const metrics = onComplete.mock.calls[0][2];
    expect(onComplete.mock.calls[0][1]).toBeUndefined();
    expect(metrics.promptsNeeded).toBeUndefined();
    expect(metrics.trace.trials.every((trial: { prompted: boolean; promptLevel?: string }) =>
      trial.prompted === false && trial.promptLevel === "independent")).toBe(true);
    expect(metrics.trace.events.some((event: { type: string }) => event.type === "child_requested_direction_audio")).toBe(true);
    expect(metrics.observations).toEqual(expect.arrayContaining([
      expect.stringMatching(/does not isolate auditory comprehension/i),
    ]));
  });

  it("recognition games complete after finding only the intended answers", () => {
    const game: GameConfig = {
      id: "recognition-round",
      name: "Round Objects",
      emoji: "o",
      category: "colors-shapes",
      engine: "recognition",
      description: "",
      skills: [],
      difficulty: "easy",
      estimatedMinutes: 1,
      supportsShared: false,
      supportsMultiplayer: false,
      config: { theme: "round objects" },
    };

    const onComplete = vi.fn();
    renderGame(game, onComplete);

    for (const token of recognitionTargets["round objects"]) {
      fireEvent.click(screen.getByRole("button", { name: token }));
    }

    expect(onComplete.mock.calls[0][0]).toBe(100);
    expect(onComplete.mock.calls[0][2]).toEqual(expect.objectContaining({
      trials: 3,
      correctTrials: 3,
      errors: 0,
      accuracy: 100,
    }));
  });

  it("counts every repeated matching target in recognition activities", () => {
    const game: GameConfig = {
      id: "triangle-hunt-repeated-targets",
      name: "Triangle Hunt",
      emoji: "🔺",
      category: "colors-shapes",
      engine: "recognition",
      description: "",
      skills: ["shape recognition"],
      difficulty: "easy",
      estimatedMinutes: 1,
      supportsShared: false,
      supportsMultiplayer: false,
      config: { theme: "triangle hunt" },
    };
    const onComplete = vi.fn();
    renderGame(game, onComplete);

    fireEvent.click(screen.getByRole("button", { name: "Square" }));
    for (const triangle of screen.getAllByRole("button", { name: "Triangle" })) {
      fireEvent.click(triangle);
    }

    expect(onComplete).toHaveBeenCalledTimes(1);
    expect(onComplete.mock.calls[0][0]).toBe(75);
    expect(onComplete.mock.calls[0][2]).toEqual(expect.objectContaining({
      trials: 4,
      correctTrials: 3,
      errors: 1,
      accuracy: 75,
    }));
  });

  it("sorting keeps a stable deck order while the player advances", () => {
    const game: GameConfig = {
      id: "sorting-stable",
      name: "Sort Farm vs City",
      emoji: "o",
      category: "sorting",
      engine: "sorting",
      description: "",
      skills: [],
      difficulty: "easy",
      estimatedMinutes: 1,
      supportsShared: false,
      supportsMultiplayer: false,
      config: { categories: ["Farm", "City"] },
    };

    const expected = new Set(["farm", "city"].flatMap((category) => sortingItemMap[category]));
    const actual = new Set<string>();
    const onComplete = vi.fn();
    renderGame(game, onComplete);

    for (let index = 0; index < expected.size; index += 1) {
      const current = screen.getByTestId("sorting-current-item");
      actual.add(current.textContent || "");
      const correctCategory = Number(current.getAttribute("data-category-index"));
      fireEvent.click(screen.getByTestId(`sorting-category-${correctCategory}`));
    }

    expect(actual).toEqual(expected);
    expect(onComplete).toHaveBeenCalled();
  });


  it("records tapping as unscored participation and lets the child stop at any time", () => {
    const game: GameConfig = {
      id: "tap-child-paced", name: "Tap Bubbles", emoji: "🫧", category: "motor-skills",
      engine: "tapping", description: "", skills: [], difficulty: "easy", estimatedMinutes: 1,
      supportsShared: false, supportsMultiplayer: false, config: { theme: "bubbles" },
    };
    const onComplete = vi.fn();
    renderGame(game, onComplete);
    fireEvent.click(screen.getByRole("button", { name: /bubbles 1, choose/i }));
    expect(onComplete).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: /stop for now/i }));
    expect(onComplete).toHaveBeenCalledWith(0, undefined, expect.objectContaining({
      completedSuccessfully: false, trials: 0, correctTrials: 0, errors: 0, accuracy: 0,
      trace: expect.objectContaining({ trials: [], events: expect.arrayContaining([expect.objectContaining({ type: "tapping_target_selected" })]) }),
    }));
  });


  it("renders tapping and tracing child controls in Albanian", () => {
    const previousLanguage = localStorage.getItem("playground-life-language");
    localStorage.setItem("playground-life-language", "sq");
    try {
      const TapEngine = engineComponents.tapping;
      const tapGame: GameConfig = {
        id: "tap-albanian", name: "Tap Bubbles", emoji: "🫧", category: "tapping",
        engine: "tapping", description: "", skills: [], difficulty: "easy", estimatedMinutes: 1,
        supportsShared: false, supportsMultiplayer: false, config: { theme: "bubbles" },
      };
      const tap = render(
        <LanguageProvider>
          <TapEngine game={tapGame} onInteraction={vi.fn()} onComplete={vi.fn()} />
        </LanguageProvider>,
      );
      expect(screen.getByText("Zgjidh kur të jesh gati")).toBeInTheDocument();
      expect(screen.getByRole("button", { name: /Përfundo lojën/i })).toBeInTheDocument();
      tap.unmount();

      const TraceEngine = engineComponents.tracing;
      const traceGame: GameConfig = {
        id: "trace-albanian", name: "Trace Lines", emoji: "✏️", category: "motor",
        engine: "tracing", description: "", skills: [], difficulty: "easy", estimatedMinutes: 1,
        supportsShared: false, supportsMultiplayer: false, config: { theme: "trace lines" },
      };
      render(
        <LanguageProvider>
          <TraceEngine game={traceGame} onInteraction={vi.fn()} onComplete={vi.fn()} />
        </LanguageProvider>,
      );
      expect(screen.getByText("Eksploro rrugën në mënyrën tënde")).toBeInTheDocument();
      expect(screen.getByRole("button", { name: /Eksploro pikën 1/i })).toBeInTheDocument();
      expect(screen.getByRole("button", { name: "Përfundo" })).toBeInTheDocument();
    } finally {
      if (previousLanguage === null) localStorage.removeItem("playground-life-language");
      else localStorage.setItem("playground-life-language", previousLanguage);
    }
  });

  it("tracing offers keyboard-accessible checkpoints and unscored child-led completion", () => {
    const game: GameConfig = {
      id: "trace-accessible", name: "Trace Lines", emoji: "✏️", category: "motor-skills",
      engine: "tracing", description: "", skills: [], difficulty: "easy", estimatedMinutes: 1,
      supportsShared: false, supportsMultiplayer: false, config: { theme: "trace lines" },
    };
    const onComplete = vi.fn();
    renderGame(game, onComplete);
    fireEvent.click(screen.getByRole("button", { name: /explore checkpoint 1/i }));
    fireEvent.click(screen.getByRole("button", { name: /^finish$/i }));
    expect(onComplete).toHaveBeenCalledWith(0, undefined, expect.objectContaining({
      completedSuccessfully: true, trials: 0, correctTrials: 0, errors: 0, accuracy: 0,
      trace: expect.objectContaining({ trials: [], events: expect.arrayContaining([expect.objectContaining({ type: "tracing_checkpoint_explored" })]) }),
    }));
  });

  it("tapping games keep visible targets available without a countdown", async () => {
    const game: GameConfig = {
      id: "tap-bubbles",
      name: "Tap Bubbles",
      emoji: "👆",
      category: "motor-skills",
      engine: "tapping",
      description: "",
      skills: [],
      difficulty: "easy",
      estimatedMinutes: 1,
      supportsShared: false,
      supportsMultiplayer: false,
      config: { theme: "bubbles", speed: "medium" },
    };

    renderGame(game);

    await advance(50);

    expect(screen.getAllByRole("button", { name: /bubbles \d+, choose/i }).length).toBeGreaterThan(0);
  });


  it("records sorting retries and reports observed accuracy to therapist review", () => {
    const game: GameConfig = {
      id: "sorting-evidence",
      name: "Sort Farm vs City",
      emoji: "📦",
      category: "sorting",
      engine: "sorting",
      description: "",
      skills: ["categorization"],
      difficulty: "easy",
      estimatedMinutes: 1,
      supportsShared: false,
      supportsMultiplayer: false,
      config: { categories: ["Farm", "City"] },
    };
    const onComplete = vi.fn();
    renderGame(game, onComplete);

    const first = screen.getByTestId("sorting-current-item");
    const firstCorrect = Number(first.getAttribute("data-category-index"));
    fireEvent.click(screen.getByTestId(`sorting-category-${firstCorrect === 0 ? 1 : 0}`));
    expect(onComplete).not.toHaveBeenCalled();
    expect(screen.getByRole("status")).toHaveTextContent(/not quite/i);
    fireEvent.click(screen.getByTestId(`sorting-category-${firstCorrect}`));

    let safety = 0;
    while (!onComplete.mock.calls.length && safety < 10) {
      const current = screen.getByTestId("sorting-current-item");
      const correctCategory = Number(current.getAttribute("data-category-index"));
      fireEvent.click(screen.getByTestId(`sorting-category-${correctCategory}`));
      safety += 1;
    }

    expect(onComplete).toHaveBeenCalledTimes(1);
    expect(onComplete.mock.calls[0][1]).toBeUndefined();
    expect(onComplete.mock.calls[0][2]).toEqual(expect.objectContaining({
      trials: 9,
      correctTrials: 8,
      errors: 1,
      accuracy: 89,
      trace: expect.objectContaining({
        trials: expect.arrayContaining([
          expect.objectContaining({ correct: false, prompted: false }),
          expect.objectContaining({ correct: true, prompted: false }),
        ]),
      }),
    }));
  });

  it("lets the child make flexible playroom collections without correctness scoring", () => {
    const game = allGames.find((entry) => entry.name === "Make Your Own Playroom Collections");
    expect(game).toBeDefined();
    const onComplete = vi.fn();
    renderGame(game!, onComplete);

    expect(screen.getByText("Make your own collections")).toBeInTheDocument();
    const firstEmoji = screen.getByTestId("sorting-current-item").textContent || "";
    const sourceCategory = Number(screen.getByTestId("sorting-current-item").getAttribute("data-category-index"));
    const alternateCategory = sourceCategory === 0 ? 1 : 0;
    fireEvent.click(screen.getByTestId(`sorting-category-${alternateCategory}`));
    expect(screen.getByTestId(`sorting-destination-${alternateCategory}`)).toHaveTextContent(firstEmoji);
    expect(screen.getByRole("button", { name: "Undo last placement" })).toBeEnabled();

    const placedItem = screen.getByRole("button", { name: "Placed item 1" });
    expect(placedItem).toHaveAttribute("aria-pressed", "false");
    fireEvent.click(placedItem);
    expect(screen.getByRole("button", { name: "Placed item 1" })).toHaveAttribute("aria-pressed", "true");
    fireEvent.click(screen.getByTestId(`sorting-category-${sourceCategory}`));
    expect(screen.getByTestId(`sorting-destination-${sourceCategory}`)).toHaveTextContent(firstEmoji);
    expect(screen.getByTestId(`sorting-destination-${alternateCategory}`)).not.toHaveTextContent(firstEmoji);

    fireEvent.click(screen.getByRole("button", { name: "Undo last placement" }));
    expect(screen.getByTestId("sorting-current-item")).toHaveTextContent(firstEmoji);
    fireEvent.click(screen.getByTestId(`sorting-category-${alternateCategory}`));
    fireEvent.click(screen.getByRole("button", { name: "Finish collections" }));

    expect(onComplete).toHaveBeenCalledTimes(1);
    expect(onComplete.mock.calls[0][0]).toBe(0);
    expect(onComplete.mock.calls[0][2]).toEqual(expect.objectContaining({
      trials: 0, correctTrials: 0, errors: 0, accuracy: 0,
      observations: expect.arrayContaining([expect.stringContaining("no category correctness")]),
      trace: expect.objectContaining({ events: expect.any(Array) }),
    }));
  });

  it("sorting does not advance or award success for an incorrect category", () => {
    const game: GameConfig = {
      id: "sorting-correction",
      name: "Sort Farm vs City",
      emoji: "o",
      category: "sorting",
      engine: "sorting",
      description: "",
      skills: [],
      difficulty: "easy",
      estimatedMinutes: 1,
      supportsShared: false,
      supportsMultiplayer: false,
      config: { categories: ["Farm", "City"] },
    };
    const onComplete = vi.fn();
    renderGame(game, onComplete);

    const current = screen.getByTestId("sorting-current-item");
    const correctCategory = Number(current.getAttribute("data-category-index"));
    const wrongCategory = correctCategory === 0 ? 1 : 0;
    const initialItem = current.textContent;

    fireEvent.click(screen.getByTestId(`sorting-category-${wrongCategory}`));

    expect(screen.getByTestId("sorting-current-item")).toHaveTextContent(initialItem || "");
    expect(screen.getByRole("status")).toHaveTextContent(/not quite/i);
    expect(onComplete).not.toHaveBeenCalled();

    fireEvent.click(screen.getByTestId(`sorting-category-${correctCategory}`));
    expect(screen.getByTestId("sorting-current-item").textContent).not.toBe(initialItem);
  });

  it("keeps What Comes Next child-led, revisable, and unscored", () => {
    const game: GameConfig = {
      id: "pattern-next-child-led",
      name: "What Comes Next?",
      emoji: "🔮",
      category: "colors-shapes",
      engine: "pattern-next",
      description: "",
      skills: ["pattern exploration"],
      difficulty: "easy",
      estimatedMinutes: 1,
      supportsShared: false,
      supportsMultiplayer: false,
      config: { theme: "colors" },
    };
    const onComplete = vi.fn();
    renderGame(game, onComplete);

    const choices = screen.getAllByRole("button", { name: /^Choose / });
    fireEvent.click(choices[0]);
    fireEvent.click(choices[1]);
    expect(choices[1]).toHaveAttribute("aria-pressed", "true");
    expect(onComplete).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Continue" }));

    fireEvent.click(screen.getAllByRole("button", { name: /^Choose / })[0]);
    fireEvent.click(screen.getByRole("button", { name: "Continue" }));
    fireEvent.click(screen.getAllByRole("button", { name: /^Choose / })[0]);
    fireEvent.click(screen.getByRole("button", { name: "Finish activity" }));

    expect(onComplete).toHaveBeenCalledTimes(1);
    expect(onComplete.mock.calls[0][0]).toBe(0);
    expect(onComplete.mock.calls[0][2]).toEqual(expect.objectContaining({
      trials: 0,
      correctTrials: 0,
      errors: 0,
      accuracy: 0,
      observations: expect.arrayContaining([
        expect.stringContaining("explored 3 of 3"),
        expect.stringContaining("no prediction"),
      ]),
    }));
  });

  it("localizes What Comes Next controls in Albanian", () => {
    localStorage.setItem("playground-life-language", "sq");
    const game: GameConfig = {
      id: "pattern-next-albanian",
      name: "What Comes Next?",
      emoji: "🔮",
      category: "colors-shapes",
      engine: "pattern-next",
      description: "",
      skills: [],
      difficulty: "easy",
      estimatedMinutes: 1,
      supportsShared: false,
      supportsMultiplayer: false,
      config: { theme: "colors" },
    };
    render(<LanguageProvider><>{(() => { const Engine = engineComponents["pattern-next"]; return <Engine game={game} onInteraction={vi.fn()} onComplete={vi.fn()} />; })()}</></LanguageProvider>);
    localStorage.removeItem("playground-life-language");
    expect(screen.getByText("Çfarë vjen më pas?")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Dëgjo modelin" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Ndalu për tani" })).toBeInTheDocument();
  });

  it("allows stopping What Comes Next without finalizing a pattern", () => {
    const game: GameConfig = {
      id: "pattern-next-stop",
      name: "What Comes Next?",
      emoji: "🔮",
      category: "colors-shapes",
      engine: "pattern-next",
      description: "",
      skills: [],
      difficulty: "easy",
      estimatedMinutes: 1,
      supportsShared: false,
      supportsMultiplayer: false,
      config: { theme: "colors" },
    };
    const onComplete = vi.fn();
    renderGame(game, onComplete);
    fireEvent.click(screen.getByRole("button", { name: "Stop for now" }));
    expect(onComplete).toHaveBeenCalledTimes(1);
    expect(onComplete.mock.calls[0][2]).toEqual(expect.objectContaining({
      completedSuccessfully: false,
      trials: 0,
      accuracy: 0,
      observations: expect.arrayContaining([expect.stringContaining("chose to stop")]),
    }));
  });

  it("records an optional Echoic sound replay without inventing a scored response", async () => {
    const game: GameConfig = {
      id: "echoic-replay",
      name: "Sound Explorer",
      emoji: "👄",
      category: "language",
      engine: "echoic",
      description: "",
      skills: ["speech-sound exploration"],
      difficulty: "easy",
      estimatedMinutes: 1,
      supportsShared: false,
      supportsMultiplayer: false,
      config: { models: [{ label: "ba", say: "ba", emoji: "🫧" }] },
    };
    const onComplete = vi.fn();
    renderGame(game, onComplete);

    fireEvent.click(screen.getByTestId("echoic-choice-0"));
    await advance(600);
    fireEvent.click(screen.getByTestId("echoic-hear-model"));
    await advance(600);
    fireEvent.click(screen.getByTestId("echoic-tried"));
    fireEvent.click(screen.getByTestId("echoic-finish"));

    const metrics = onComplete.mock.calls[0][2];
    expect(onComplete).toHaveBeenCalledTimes(1);
    expect(onComplete.mock.calls[0][0]).toBe(0);
    expect(onComplete.mock.calls[0][1]).toBeUndefined();
    expect(metrics).toMatchObject({ trials: 0, correctTrials: 0, errors: 0, accuracy: 0 });
    expect(metrics.trace.events.map((event: { type: string }) => event.type)).toEqual(
      expect.arrayContaining(["child_selected_sound", "child_requested_sound_replay", "child_self_reported_try", "activity_finished"])
    );
    expect(metrics.trace.trials).toHaveLength(0);
  });

  it("records phrase selections as participation events without language-scoring trials", async () => {
    const game: GameConfig = {
      id: "intraverbal-latency",
      name: "Question Starters",
      emoji: "💬",
      category: "language",
      engine: "intraverbal",
      description: "",
      skills: ["language"],
      difficulty: "easy",
      estimatedMinutes: 1,
      supportsShared: false,
      supportsMultiplayer: false,
      config: {
        theme: "question starters",
        rounds: 1,
        prompts: [{
          prompt: "___ is your name?",
          answer: "What",
          options: [
            { label: "What", emoji: "❓" },
            { label: "Where", emoji: "📍" },
            { label: "Who", emoji: "👤" },
          ],
        }],
      },
    };
    const onComplete = vi.fn();
    renderGame(game, onComplete);

    expect(speak).not.toHaveBeenCalled();
    fireEvent.click(screen.getByTestId("intraverbal-hear-again"));
    expect(speak).toHaveBeenCalledTimes(1);
    fireEvent.click(screen.getByRole("button", { name: "Choose What" }));
    await advance(1000);

    expect(onComplete).toHaveBeenCalledTimes(1);
    expect(onComplete.mock.calls[0][0]).toBe(0);
    expect(onComplete.mock.calls[0][1]).toBeUndefined();
    const metrics = onComplete.mock.calls[0][2];
    expect(metrics.trials).toBe(0);
    expect(metrics.correctTrials).toBe(0);
    expect(metrics.errors).toBe(0);
    expect(metrics.trace.trials).toHaveLength(0);
    expect(metrics.trace.events.map((event: { type: string }) => event.type)).toEqual(
      expect.arrayContaining(["phrase_prompt_shown", "child_requested_phrase_prompt_replay", "child_selected_phrase_completion", "activity_finished"]),
    );
  });

  it("loads question-word prompts for the Question Starters catalog game", () => {
    const game = allGames.find((entry) => entry.name === "Question Starters");
    expect(game).toBeDefined();
    renderGame(game!);

    expect(screen.getByText("___ is your name?")).toBeInTheDocument();
    expect(screen.getByTestId("intraverbal-options")).toHaveAttribute("data-correct-answer", "What");
    expect(screen.getByRole("button", { name: "Choose What" })).toBeInTheDocument();
  });

  it("loads rhyme-completion prompts for the Rhyming Fun catalog game", () => {
    const game = allGames.find((entry) => entry.name === "Rhyming Fun");
    expect(game).toBeDefined();
    renderGame(game!);

    expect(screen.getByText("The cat sat on the ___")).toBeInTheDocument();
    expect(screen.getByTestId("intraverbal-options")).toHaveAttribute("data-correct-answer", "mat");
    expect(screen.getByRole("button", { name: "Choose mat" })).toBeInTheDocument();
  });

  it("ignores malformed authored intraverbal prompts instead of presenting an impossible answer", () => {
    const game: GameConfig = {
      id: "invalid-intraverbal-prompt",
      name: "Question Starters",
      emoji: "💬",
      category: "language",
      engine: "intraverbal",
      description: "",
      skills: ["language"],
      difficulty: "easy",
      estimatedMinutes: 1,
      supportsShared: false,
      supportsMultiplayer: false,
      config: {
        theme: "question starters",
        prompts: [{ prompt: "___ is your name?", answer: "What", options: [{ label: "Where", emoji: "📍" }, { label: "Who", emoji: "👤" }] }],
      },
    };
    renderGame(game);

    expect(screen.getByTestId("intraverbal-options")).toHaveAttribute("data-correct-answer", "What");
    expect(screen.getByRole("button", { name: "Choose What" })).toBeInTheDocument();
  });

  it("keeps semantic story-order steps distinct when the catalog requests five items", () => {
    const game = allGames.find((entry) => entry.name === "Story Order Sequence");
    expect(game).toBeDefined();
    renderGame(game!);

    const symbols = screen.getAllByTestId("sequence-symbol").map((node) => node.getAttribute("data-sequence-symbol"));
    expect(symbols).toEqual(["Start", "Problem", "Try", "Solution", "Finish"]);
    expect(new Set(symbols).size).toBe(symbols.length);
  });

  it("localizes memory instructions, item labels, support details, and feedback in Albanian", async () => {
    const previousLanguage = localStorage.getItem("playground-life-language");
    localStorage.setItem("playground-life-language", "sq");
    try {
      const game: GameConfig = {
        id: "memory-albanian-localization",
        name: "Object Memory",
        emoji: "🧠",
        category: "memory",
        engine: "memory",
        description: "",
        skills: ["memory"],
        difficulty: "medium",
        estimatedMinutes: 1,
        supportsShared: false,
        supportsMultiplayer: false,
        config: { theme: "objects" },
      };
      const Engine = engineComponents.memory;
      render(
        <LanguageProvider>
          <Engine game={game} onInteraction={vi.fn()} onComplete={vi.fn()} />
        </LanguageProvider>,
      );

      expect(screen.getByText("Mbaji mend këto figura")).toBeInTheDocument();
      expect(screen.getByText("Mbështetja: i mesëm · Faza: ndërtim")).toBeInTheDocument();
      expect(screen.getByLabelText("arush pelushi")).toBeInTheDocument();
      expect(screen.getByLabelText("libër")).toBeInTheDocument();

      await advance(1800);
      fireEvent.click(screen.getByRole("button", { name: "Fshihi figurat" }));
      expect(screen.getByText("Cila figurë ishte në pozicionin 3?")).toBeInTheDocument();
      expect(screen.getByText("Zgjidh figurën që mban mend.")).toBeInTheDocument();

      const wrongOption = screen.getByRole("button", { name: "Zgjidh arush pelushi" });
      fireEvent.click(wrongOption);
      expect(screen.getByRole("status")).toHaveTextContent("Jo tamam. Mund të provosh një figurë tjetër.");
      expect(wrongOption).toBeDisabled();
    } finally {
      if (previousLanguage === null) localStorage.removeItem("playground-life-language");
      else localStorage.setItem("playground-life-language", previousLanguage);
    }
  });

  it("localizes sequence-building instructions, step labels, and controls in Albanian", () => {
    const previousLanguage = localStorage.getItem("playground-life-language");
    localStorage.setItem("playground-life-language", "sq");
    try {
      const game = allGames.find((entry) => entry.name === "Seasons Sequence");
      expect(game).toBeDefined();
      const Engine = engineComponents.sequence;
      render(
        <LanguageProvider>
          <Engine game={game!} onInteraction={vi.fn()} onComplete={vi.fn()} />
        </LanguageProvider>,
      );

      expect(screen.getByText("Krijo një sekuencë")).toBeInTheDocument();
      expect(screen.getByText("Zgjidh hapat dhe vendosi sipas një renditjeje që ka kuptim për ty.")).toBeInTheDocument();
      expect(screen.getByText("Pranverë")).toBeInTheDocument();
      expect(screen.getByText("Verë")).toBeInTheDocument();
      expect(screen.getByText("Vjeshtë")).toBeInTheDocument();
      expect(screen.getByText("Dimër")).toBeInTheDocument();
      expect(screen.getByRole("button", { name: "Përfundo sekuencën" })).toBeInTheDocument();
      expect(screen.getByRole("button", { name: "Ndalu për tani" })).toBeInTheDocument();
    } finally {
      if (previousLanguage === null) localStorage.removeItem("playground-life-language");
      else localStorage.setItem("playground-life-language", previousLanguage);
    }
  });

  it("lets a child add, reorder, remove, and finish a sequence without scoring it", () => {
    const game = allGames.find((entry) => entry.name === "Seasons Sequence");
    expect(game).toBeDefined();
    const onComplete = vi.fn();
    renderGame(game!, onComplete);

    fireEvent.click(screen.getByRole("button", { name: /Add Spring to your sequence/i }));
    fireEvent.click(screen.getByRole("button", { name: /Add Winter to your sequence/i }));
    expect(screen.getAllByTestId("sequence-arranged-step")).toHaveLength(2);
    fireEvent.click(screen.getByRole("button", { name: /Move Winter earlier/i }));
    const arranged = screen.getAllByTestId("sequence-arranged-step").map((node) => node.getAttribute("data-sequence-symbol"));
    expect(arranged).toEqual(["Winter", "Spring"]);
    fireEvent.click(screen.getByRole("button", { name: /Remove Spring/i }));
    fireEvent.click(screen.getByRole("button", { name: /Finish sequence/i }));

    expect(onComplete).toHaveBeenCalledTimes(1);
    expect(onComplete.mock.calls[0][0]).toBe(0);
    expect(onComplete.mock.calls[0][2]).toEqual(expect.objectContaining({
      completedSuccessfully: true,
      trials: 0,
      correctTrials: 0,
      errors: 0,
      accuracy: 0,
      observations: expect.arrayContaining([
        expect.stringContaining("child-created arrangement"),
        expect.stringContaining("no canonical answer"),
      ]),
      trace: expect.objectContaining({
        trials: [],
        events: expect.arrayContaining([
          expect.objectContaining({ type: "sequence_step_added" }),
          expect.objectContaining({ type: "sequence_step_reordered" }),
          expect.objectContaining({ type: "sequence_step_removed" }),
          expect.objectContaining({ type: "sequence_child_finished" }),
        ]),
      }),
    }));
  });

  it("keeps stopping available before any sequence steps are chosen", () => {
    const game = allGames.find((entry) => entry.name === "Seasons Sequence");
    expect(game).toBeDefined();
    const onComplete = vi.fn();
    renderGame(game!, onComplete);
    fireEvent.click(screen.getByRole("button", { name: /Stop for now/i }));

    expect(onComplete).toHaveBeenCalledWith(0, undefined, expect.objectContaining({
      completedSuccessfully: false,
      trials: 0,
      correctTrials: 0,
      errors: 0,
      accuracy: 0,
      trace: expect.objectContaining({
        trials: [],
        events: expect.arrayContaining([
          expect.objectContaining({ type: "sequence_child_stopped" }),
        ]),
      }),
    }));
  });

  it("falls back to a valid sequence length when catalog configuration is malformed", () => {
    const game: GameConfig = {
      id: "sequence-invalid-length",
      name: "Color Sequence",
      emoji: "🎨",
      category: "sequences",
      engine: "sequence",
      description: "",
      skills: ["sequencing"],
      difficulty: "easy",
      estimatedMinutes: 1,
      supportsShared: false,
      supportsMultiplayer: false,
      config: { theme: "colors", length: "not-a-number" },
    };
    renderGame(game);

    expect(screen.getAllByTestId("sequence-symbol")).toHaveLength(4);
  });

  it("uses the four real seasons instead of repeating spring as a fifth item", () => {
    const game = allGames.find((entry) => entry.name === "Seasons Sequence");
    expect(game).toBeDefined();
    renderGame(game!);

    const symbols = screen.getAllByTestId("sequence-symbol").map((node) => node.getAttribute("data-sequence-symbol"));
    expect(symbols).toEqual(["Spring", "Summer", "Fall", "Winter"]);
    expect(new Set(symbols).size).toBe(symbols.length);
  });

  it("records category-matching errors and successful placements for therapist review", async () => {
    const source = allGames.find((entry) => entry.name === "Category Match: Farm & City");
    expect(source).toBeDefined();
    const game: GameConfig = { ...source!, config: { ...source!.config, cardsVisible: 5 } };
    const onComplete = vi.fn();
    renderGame(game, onComplete);

    fireEvent.click(screen.getByRole("button", { name: "Cow card" }));
    fireEvent.click(screen.getByRole("button", { name: "City category" }));
    expect(onComplete).not.toHaveBeenCalled();
    await advance(350);
    fireEvent.click(screen.getByRole("button", { name: "Farm category" }));
    await advance(650);

    for (const [label, category] of [
      ["Pig", "Farm"],
      ["Tractor", "Farm"],
      ["Bus", "City"],
      ["Train", "City"],
    ]) {
      fireEvent.click(screen.getByRole("button", { name: `${label} card` }));
      fireEvent.click(screen.getByRole("button", { name: `${category} category` }));
      await advance(650);
    }

    expect(onComplete).toHaveBeenCalledTimes(1);
    expect(onComplete.mock.calls[0][0]).toBe(83);
    expect(onComplete.mock.calls[0][1]).toBeUndefined();
    expect(onComplete.mock.calls[0][2]).toEqual(expect.objectContaining({
      trials: 6,
      correctTrials: 5,
      errors: 1,
      accuracy: 83,
      promptsNeeded: undefined,
      trace: expect.objectContaining({
        trials: expect.arrayContaining([
          expect.objectContaining({ correct: false, prompted: false }),
          expect.objectContaining({ correct: true, prompted: false }),
        ]),
      }),
    }));
  });

  it("shows picture symbols beside labels in category-matching cards", () => {
    const source = allGames.find((entry) => entry.name === "Category Match: Farm & City");
    expect(source).toBeDefined();
    const game: GameConfig = {
      ...source!,
      config: { ...source!.config, cardsVisible: 5 },
    };
    renderGame(game);

    expect(screen.getByRole("button", { name: "Cow card" })).toHaveTextContent("🐄");
    expect(screen.getByRole("button", { name: "Pig card" })).toHaveTextContent("🐖");
    expect(screen.getByRole("button", { name: "Tractor card" })).toHaveTextContent("🚜");
    expect(screen.getByRole("button", { name: "Bus card" })).toHaveTextContent("🚌");
    expect(screen.getByRole("button", { name: "Train card" })).toHaveTextContent("🚂");
  });

  it("sentence builder retries incorrect symbols and records only the authored answer as correct", () => {
    const game: GameConfig = {
      id: "sentence-correction",
      name: "Sentence Builder",
      emoji: "o",
      category: "language",
      engine: "sentence-builder",
      description: "",
      skills: [],
      difficulty: "easy",
      estimatedMinutes: 1,
      supportsShared: false,
      supportsMultiplayer: false,
      config: {
        rounds: 1,
        frames: [{
          lead: "I want",
          trail: "please",
          answer: "an apple",
          options: [
            { label: "an apple", emoji: "🍎" },
            { label: "a ball", emoji: "⚽" },
          ],
        }],
      },
    };
    const onComplete = vi.fn();
    renderGame(game, onComplete);

    fireEvent.click(screen.getByTestId("sentence-option-a ball"));
    expect(screen.getByTestId("sentence-strip")).toHaveTextContent("choose a word");
    expect(screen.getByText(/try another picture/i)).toBeInTheDocument();
    expect(onComplete).not.toHaveBeenCalled();

    fireEvent.click(screen.getByTestId("sentence-option-an apple"));
    expect(onComplete).not.toHaveBeenCalled();
    act(() => vi.advanceTimersByTime(1500));
    expect(onComplete).toHaveBeenCalledWith(
       50,
      undefined,
      expect.objectContaining({
        errors: 1,
        correctTrials: 1,
        trials: 2,
        trace: expect.objectContaining({
          trials: expect.arrayContaining([
            expect.objectContaining({ correct: false, prompted: false }),
            expect.objectContaining({ correct: true, prompted: true }),
          ]),
        }),
      }),
    );
  });


  it("shows picture symbols with labels for daily-living sequence steps", () => {
    const game: GameConfig = {
      id: "sequence-table",
      name: "Setting the Table",
      emoji: "🍽️",
      category: "sequences",
      engine: "sequence",
      description: "",
      skills: [],
      difficulty: "easy",
      estimatedMinutes: 1,
      supportsShared: false,
      supportsMultiplayer: false,
      config: { theme: "setting the table", length: 4 },
    };
    const { container } = renderGame(game);

    for (const [label, emoji] of [
      ["Plate", "🍽️"],
      ["Cup", "🥤"],
      ["Fork", "🍴"],
      ["Napkin", "🧻"],
    ]) {
      const labelNode = screen.getByText(label);
      expect(labelNode.parentElement?.textContent).toContain(emoji);
    }
    expect(container.textContent).toContain("Plate");
  });

  it("renders shadow-matching targets as silhouettes distinct from reference shapes", () => {
    const game = allGames.find((entry) => entry.name === "Froebel Shadow Forms");
    expect(game).toBeDefined();
    const { container } = renderGame(game!);

    const references = container.querySelectorAll('button[data-card-role="reference"]');
    const shadows = container.querySelectorAll('button[data-card-role="shadow"]');
    expect(references).toHaveLength(4);
    expect(shadows).toHaveLength(4);
    expect(references[0].querySelector('span[aria-hidden="true"]')).not.toHaveClass("brightness-0");
    expect(shadows[0].querySelector('span[aria-hidden="true"]')).toHaveClass("brightness-0", "opacity-40");
  });

  it("keeps the correct listening symbol available in a reduced high-support choice field", async () => {
    const game: GameConfig = {
      id: "listen-high-support-target",
      name: "Listen Target",
      emoji: "👂",
      category: "language",
      engine: "listen",
      description: "",
      skills: [],
      difficulty: "easy",
      estimatedMinutes: 1,
      supportsShared: false,
      supportsMultiplayer: false,
      config: {
        supportLevel: "high",
        rounds: 1,
        directions: [{
          say: "Touch the cup",
          steps: ["cup"],
          options: [
            { label: "ball", emoji: "⚽" },
            { label: "shoe", emoji: "👟" },
            { label: "cup", emoji: "🥤" },
          ],
        }],
      },
    };
    const onComplete = vi.fn();
    renderGame(game, onComplete);

    expect(screen.getByTestId("listen-options").querySelectorAll("button")).toHaveLength(2);
    fireEvent.click(screen.getByRole("button", { name: "Choose cup" }));
    await advance(1100);

    expect(onComplete).toHaveBeenCalledWith(
      100,
      undefined,
      expect.objectContaining({ trials: 1, correctTrials: 1, errors: 0 }),
    );
  });

  it("records flexible-thinking choices as unscored participation and preserves stop as a valid outcome", () => {
    const game: GameConfig = {
      id: "flexible-early-stop-evidence",
      name: "When Plans Change",
      emoji: "🔀",
      category: "social",
      engine: "flexible",
      description: "",
      skills: [],
      difficulty: "easy",
      estimatedMinutes: 1,
      supportsShared: true,
      supportsMultiplayer: false,
      config: { theme: "plan-b", scenarioCount: 2, supportLevel: "high" },
    };
    const onComplete = vi.fn();
    renderGame(game, onComplete);

    fireEvent.click(screen.getByRole("button", { name: "Give it some space" }));
    fireEvent.click(screen.getByRole("button", { name: "Stop for now" }));

    expect(onComplete).toHaveBeenCalledWith(
      0,
      undefined,
      expect.objectContaining({
        completedSuccessfully: false,
        trials: 0,
        correctTrials: 0,
        errors: 0,
        accuracy: 0,
        observations: expect.arrayContaining([
          expect.stringContaining("explored 0 of 2 changed-plan scenarios"),
          expect.stringContaining("No flexibility, coping, or self-advocacy ability was scored"),
        ]),
        trace: expect.objectContaining({
          trials: [],
          events: expect.arrayContaining([
            expect.objectContaining({ type: "flexible_choice_selected" }),
            expect.objectContaining({ type: "child_requested_stop" }),
          ]),
        }),
      }),
    );
  });

  it("building shape games require selecting pieces and placing them in spatial positions", () => {
    const game: GameConfig = {
      id: "shape-build",
      name: "Build a Triangle",
      emoji: "[]",
      category: "building",
      engine: "building",
      description: "",
      skills: [],
      difficulty: "easy",
      estimatedMinutes: 1,
      supportsShared: true,
      supportsMultiplayer: false,
      config: { template: ["/\\", "[]", "/\\"], pieceOptions: ["/\\", "[]", "o"] },
    };

    const onComplete = vi.fn();
    renderGame(game, onComplete);

    fireEvent.click(screen.getByRole("button", { name: "Select Roof peak" }));
    fireEvent.click(screen.getByTestId("building-slot-0"));
    expect(onComplete).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Select Wall block" }));
    fireEvent.click(screen.getByTestId("building-slot-1"));
    fireEvent.click(screen.getByRole("button", { name: "Select Roof peak" }));
    fireEvent.click(screen.getByTestId("building-slot-2"));

    expect(onComplete).toHaveBeenCalledTimes(1);
    expect(onComplete.mock.calls[0][2]).toEqual(expect.objectContaining({
      trace: expect.objectContaining({ events: expect.any(Array) }),
    }));
  });

  it("lets children move an earlier item between open playroom collections, even after the last item", () => {
    const game = allGames.find((entry) => entry.name === "Make Your Own Playroom Collections");
    expect(game).toBeDefined();
    const onComplete = vi.fn();
    const { container } = renderGame(game!, onComplete);

    fireEvent.click(container.querySelector('[data-testid="sorting-category-0"]')!);
    const placedItem = screen.getByTestId("sorting-placed-item-0");
    const emoji = placedItem.textContent || "";

    let safety = 0;
    while (container.querySelector('[data-testid="sorting-current-item"]') && safety < 20) {
      fireEvent.click(container.querySelector('[data-testid="sorting-category-0"]')!);
      safety += 1;
    }
    expect(screen.getByTestId("sorting-open-finished-state")).toBeInTheDocument();

    fireEvent.click(screen.getByTestId("sorting-placed-item-0"));
    expect(screen.getByTestId("sorting-placed-item-0")).toHaveAttribute("aria-pressed", "true");
    fireEvent.click(screen.getByTestId("sorting-finished-category-1"));

    expect(container.querySelector('[data-testid="sorting-finished-destination-0"]')).not.toHaveTextContent(emoji);
    expect(container.querySelector('[data-testid="sorting-finished-destination-1"]')).toHaveTextContent(emoji);
    expect(onComplete).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole("button", { name: /finish collections/i }));
    expect(onComplete).toHaveBeenCalledWith(0, undefined, expect.objectContaining({
      trials: 0,
      correctTrials: 0,
      errors: 0,
      trace: expect.objectContaining({
        events: expect.arrayContaining([
          expect.objectContaining({ type: "sorting_open_item_moved" }),
        ]),
      }),
    }));
  });


  it("lets children place, move, and remove shapes in an open sand canvas without scoring", () => {
    const game = allGames.find((entry) => entry.name === "Sandy Shapes");
    expect(game).toBeDefined();
    const onComplete = vi.fn();
    renderGame(game!, onComplete);
    fireEvent.click(screen.getByTestId("sandy-add-circle"));
    fireEvent.click(screen.getByTestId("sandy-add-star"));
    expect(screen.getByTestId("sandy-cell-0")).toHaveTextContent("🟡");
    expect(screen.getByTestId("sandy-cell-1")).toHaveTextContent("⭐");
    fireEvent.click(screen.getByTestId("sandy-cell-0"));
    expect(screen.getByTestId("sandy-cell-0")).toHaveAttribute("aria-pressed", "true");
    fireEvent.click(screen.getByTestId("sandy-cell-5"));
    expect(screen.getByTestId("sandy-cell-0")).toHaveTextContent("＋");
    expect(screen.getByTestId("sandy-cell-5")).toHaveTextContent("🟡");
    fireEvent.click(screen.getByTestId("sandy-cell-1"));
    fireEvent.click(screen.getByTestId("sandy-remove-selected"));
    expect(screen.getByTestId("sandy-cell-1")).toHaveTextContent("＋");
    fireEvent.click(screen.getByTestId("sandy-finish"));
    expect(onComplete).toHaveBeenCalledWith(0, undefined, expect.objectContaining({
      trials: 0, correctTrials: 0, errors: 0, accuracy: 0,
      observations: expect.arrayContaining([expect.stringContaining("open sand picture"), expect.stringContaining("Not scored")]),
      trace: expect.objectContaining({ trials: [], events: expect.arrayContaining([
        expect.objectContaining({ type: "sandbox_shape_placed" }),
        expect.objectContaining({ type: "sandbox_shape_moved" }),
        expect.objectContaining({ type: "sandbox_shape_removed" }),
      ]) }),
    }));
  });

  it("allows finishing a sand picture without placing a shape", () => {
    const game = allGames.find((entry) => entry.name === "Sandy Shapes");
    expect(game).toBeDefined();
    const onComplete = vi.fn();
    renderGame(game!, onComplete);
    fireEvent.click(screen.getByTestId("sandy-finish"));
    expect(onComplete).toHaveBeenCalledWith(0, undefined, expect.objectContaining({
      trials: 0, correctTrials: 0, errors: 0, accuracy: 0,
      trace: expect.objectContaining({ events: expect.arrayContaining([
        expect.objectContaining({ type: "sandbox_picture_finished" }),
      ]) }),
    }));
  });
});
