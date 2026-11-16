import { useEffect, useMemo, useState } from "react";
import { GameConfig } from "@/data/games";
import { shuffleItems } from "@/lib/shuffle";
import { getAdaptiveGameConfig } from "@/lib/gameProgression";
import { createSessionRecorder } from "@/lib/gameAnalytics";
import { buildCompletionMetrics, masteryForSupport, withTrace } from "../gameCompletion";

interface Props {
  game: GameConfig;
  onInteraction: () => void;
  onComplete: (score: number, socialScore?: number, metrics?: import("../gameCompletion").GameCompletionMetrics) => void;
}

const memoryThemes: Record<string, string[]> = {
  faces: ["😊", "😮", "😐", "😄", "🙂"],
  objects: ["🧸", "⚽", "📘", "🪁", "🎨"],
  words: ["CAT", "SUN", "TREE", "BALL", "BIRD"],
  sounds: ["🔔", "🥁", "👏", "📯", "🎵"],
  positions: ["⬆️", "➡️", "⬇️", "⬅️", "⏺️"],
  stories: ["🌱", "🌧️", "🌿", "🌸", "🍎"],
  sequences: ["1️⃣", "2️⃣", "3️⃣", "4️⃣", "5️⃣"],
  colors: ["🔴", "🔵", "🟢", "🟡", "🟣"],
  shapes: ["🔺", "🟦", "⚪", "⭐", "🔷"],
  animals: ["🐶", "🐱", "🐰", "🐸", "🐦"],
  default: ["⭐", "🎈", "🧩", "🎨", "🪁"],
};

const memoryLabels: Record<string, string> = {
  "😊": "happy face", "😮": "surprised face", "😐": "neutral face", "😄": "smiling face", "🙂": "smile",
  "🧸": "teddy bear", "⚽": "ball", "📘": "book", "🪁": "kite", "🎨": "paint palette",
  "🔔": "bell", "🥁": "drum", "👏": "clap", "📯": "horn", "🎵": "music note",
  "⬆️": "up arrow", "➡️": "right arrow", "⬇️": "down arrow", "⬅️": "left arrow", "⏺️": "center",
  "🌱": "seedling", "🌧️": "rain", "🌿": "plant", "🌸": "flower", "🍎": "apple",
  "1️⃣": "one", "2️⃣": "two", "3️⃣": "three", "4️⃣": "four", "5️⃣": "five",
  "🔴": "red circle", "🔵": "blue circle", "🟢": "green circle", "🟡": "yellow circle", "🟣": "purple circle",
  "🔺": "triangle", "🟦": "square", "⚪": "circle", "⭐": "star", "🔷": "diamond",
  "🐶": "dog", "🐱": "cat", "🐰": "rabbit", "🐸": "frog", "🐦": "bird",
  "🎈": "balloon", "🧩": "puzzle", "🪁": "kite",
};

export default function MemoryEngine({ game, onInteraction, onComplete }: Props) {
  const { difficulty, supportLevel, readinessStage } = getAdaptiveGameConfig(game);
  const theme = String(game.config.theme || "default");
  const items = useMemo(
    () => (Array.isArray(game.config.cardItems) ? (game.config.cardItems as string[]) : memoryThemes[theme] || memoryThemes.default),
    [game.config.cardItems, theme]
  );
  const itemCount = difficulty === "easy" || supportLevel === "high" ? 3 : difficulty === "medium" ? 4 : 5;
  const visibleItems = useMemo(() => items.slice(0, itemCount), [itemCount, items]);
  const answerIndex = difficulty === "hard" && supportLevel === "light" ? visibleItems.length - 1 : Math.min(2, visibleItems.length - 1);
  const answer = visibleItems[answerIndex];
  const choices = useMemo(() => shuffleItems(visibleItems), [visibleItems]);
  const rec = useMemo(() => createSessionRecorder(game.id), [game.id]);
  const [phase, setPhase] = useState<"show" | "quiz">("show");
  const [wrongPicks, setWrongPicks] = useState<string[]>([]);
  const [errors, setErrors] = useState(0);
  const [feedback, setFeedback] = useState("");

  useEffect(() => {
    rec.event("replay_memory_board_initialized", "Memory board captured", { items: visibleItems, choices, answerIndex });
    rec.mark();
    const timer = window.setTimeout(() => {
      rec.mark();
      rec.event("replay_memory_phase", "Memory quiz began", { phase: "quiz" });
      setPhase("quiz");
    }, supportLevel === "high" ? 2400 : supportLevel === "light" ? 1400 : 1800);
    return () => window.clearTimeout(timer);
  }, [rec, supportLevel, visibleItems, choices, answerIndex]);

  const handleSelect = (item: string) => {
    if (phase !== "quiz" || wrongPicks.includes(item)) return;
    onInteraction();
    const positionIndex = choices.indexOf(item);
    const isCorrect = item === answer;
    rec.event("replay_memory_choice", "Memory choice selected", { item, positionIndex, correct: isCorrect });
    rec.trial({
      stimulus: `memory-position:${answerIndex + 1}`,
      correct: isCorrect,
      positionIndex,
      choiceCount: choices.length,
      prompted: false,
      options: choices,
    });

    if (!isCorrect) {
      setErrors((value) => value + 1);
      setWrongPicks((current) => [...current, item]);
      setFeedback("Not quite. You can try another picture.");
      rec.event("incorrect_response", "An incorrect choice was made; other choices remained available.");
      return;
    }

    const totalTrials = errors + 1;
    const metrics = buildCompletionMetrics({
      trials: totalTrials,
      correctTrials: 1,
      errors,
      masteryThreshold: masteryForSupport(supportLevel),
      attemptsBySkill: { "visual-memory": totalTrials },
      observations: [
        `Identified the item in position ${answerIndex + 1} after ${totalTrials} attempt${totalTrials === 1 ? "" : "s"}.`,
        errors > 0 ? "A self-correction opportunity was used after an incorrect choice." : "The target was selected on the first attempt.",
      ],
    });
    onComplete(metrics.accuracy, undefined, withTrace(rec, metrics));
  };

  return (
    <div className="max-w-lg mx-auto text-center">
      <p className="mb-2 text-xs text-muted-foreground">Support: {supportLevel} · Stage: {readinessStage}</p>
      {phase === "show" ? (
        <div className="rounded-2xl bg-muted p-8">
          <p className="mb-4 text-sm text-muted-foreground">Remember these items</p>
          <div className="flex flex-wrap justify-center gap-4" aria-label="Items to remember">
            {visibleItems.map((item, index) => (
              <span key={`${item}-${index}`} aria-label={memoryLabels[item] || item} className="text-4xl">{item}</span>
            ))}
          </div>
        </div>
      ) : (
        <div className="rounded-2xl bg-muted p-8">
          <p className="mb-4 text-sm font-semibold text-foreground">
            Which item was {answerIndex + 1}{answerIndex === 0 ? "st" : answerIndex === 1 ? "nd" : answerIndex === 2 ? "rd" : "th"}?
          </p>
          <p role="status" aria-live="polite" className="mb-3 min-h-6 text-sm text-muted-foreground">
            {feedback || "Choose the picture you remember."}
          </p>
          <div className="grid grid-cols-2 gap-3">
            {choices.map((item) => {
              const disabled = wrongPicks.includes(item);
              return (
                <button
                  key={item}
                  type="button"
                  aria-label={`Choose ${memoryLabels[item] || item}`}
                  disabled={disabled}
                  onClick={() => handleSelect(item)}
                  className="touch-target rounded-xl border-2 border-border bg-card p-4 text-3xl transition-colors hover:border-primary disabled:cursor-not-allowed disabled:opacity-40"
                >
                  {item}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
