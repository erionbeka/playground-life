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
        "[]": "Wall block", "/\\": "Roof peak", "\\\\": "Angled block", "||": "Support pillar",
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
      while (!onComplete.mock.calls.length && safety < 40) {
        let progressed = false;
        const cards = screen.queryAllByRole("button", { name: /card$/i });
        const bins = screen.queryAllByRole("button", { name: /category$/i });
        for (const card of cards) {
          fireEvent.click(card);
          const bin = bins[0];
          if (bin) {
            fireEvent.click(bin);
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
      const length = Number(game.config.length || game.config.steps || 4);
      let buttons = screen.queryAllByRole("button");
      let safety = 0;
      while (buttons.length === 0 && safety < 12) {
        await advance(700);
        buttons = screen.queryAllByRole("button");
        safety += 1;
      }
      expect(buttons.length).toBeGreaterThan(0);
      for (let index = 0; index < length; index += 1) {
        fireEvent.click(buttons[index % buttons.length]);
      }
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
      await advance(31000);
      break;
    }
    case "action-imitation": {
      fireEvent.click(screen.getByTestId("action-imitation-choice-wave"));
      fireEvent.click(screen.getByTestId("action-imitation-adult-model"));
      fireEvent.click(screen.getByTestId("action-imitation-tried"));
      fireEvent.click(screen.getByTestId("action-imitation-finish"));
      break;
    }
    case "social": {
      let safety = 0;
      while (!onComplete.mock.calls.length && safety < 8) {
        const available = screen.getAllByRole("button").filter((button) => !(button as HTMLButtonElement).disabled);
        if (!available.length) break;
        fireEvent.click(available[0]);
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
    case "magic-toys":
    case "pattern-next":
    case "odd-one-out": {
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
