import { useEffect, useMemo, useRef, useState } from "react";
import { motion } from "framer-motion";
import { GameConfig } from "@/data/games";
import { getAdaptiveGameConfig } from "@/lib/gameProgression";
import { speak } from "@/lib/speech";
import { buildCompletionMetrics, GameCompletionMetrics, masteryForSupport, withTrace } from "../gameCompletion";
import { createSessionRecorder } from "@/lib/gameAnalytics";

interface Props {
  game: GameConfig;
  onInteraction: () => void;
  onComplete: (score: number, socialScore?: number, metrics?: GameCompletionMetrics) => void;
}

// eslint-disable-next-line react-refresh/only-export-components -- Intentional shared utility export; keep the existing module API stable.
export const COUNT_EMOJI: Record<string, string> = {
  apples: "🍎",
  stars: "⭐",
  fish: "🐟",
  blocks: "🧱",
  fingers: "🖐️",
  coins: "🪙",
  birds: "🐦",
  flowers: "🌸",
  cars: "🚗",
  dots: "🔵",
  butterflies: "🦋",
  marbles: "🔵",
  penguins: "🐧",
  monkeys: "🐒",
  donuts: "🍩",
  cupcakes: "🧁",
  presents: "🎁",
  candles: "🕯️",
  bees: "🐝",
  starfish: "🌟",
  jellyfish: "🪼",
  default: "⭐",
};

const COUNT_LABEL: Record<string, string> = {
  apples: "apples",
  stars: "stars",
  fish: "fish",
  blocks: "blocks",
  fingers: "fingers",
  coins: "coins",
  birds: "birds",
  flowers: "flowers",
  cars: "cars",
  dots: "dots",
  butterflies: "butterflies",
  marbles: "marbles",
  penguins: "penguins",
  monkeys: "monkeys",
  donuts: "donuts",
  cupcakes: "cupcakes",
  presents: "presents",
  candles: "candles",
  bees: "bees",
  starfish: "starfish",
  jellyfish: "jellyfish",
  default: "items",
};

export default function CountingEngine({ game, onInteraction, onComplete }: Props) {
  const { supportLevel, personalized } = getAdaptiveGameConfig(game);
  const theme = String(game.config.theme || "default");
  const max = Number(game.config.max || 5);
  const baseAnswer = Math.max(2, Math.min(max, Math.floor(max * 0.7)));
  const answer =
    personalized && supportLevel === "high"
      ? Math.max(2, baseAnswer - 1)
      : personalized && supportLevel === "light"
        ? Math.min(max, baseAnswer + 1)
        : baseAnswer;
  const emoji = COUNT_EMOJI[theme] || COUNT_EMOJI.default;
  const itemName = COUNT_LABEL[theme] || COUNT_LABEL.default;
  const options = useMemo(
    () => Array.from(new Set([answer - 1, answer, answer + 1, answer + 2].filter((value) => value > 0 && value <= max + 1))),
    [answer, max]
  );
  const [selected, setSelected] = useState<number | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [errors, setErrors] = useState(0);
  const errorsRef = useRef(0);
  const completedRef = useRef(false);
  const promptRequestedRef = useRef(false);
  const promptedResponsesRef = useRef(0);
  const rec = useMemo(() => createSessionRecorder(game.id), [game.id]);

  useEffect(() => {
    rec.event("replay_counting_board_initialized", "Counting board captured", { count: answer, emoji, itemName, options });
  }, [rec, answer, emoji, itemName, options]);

  const hearPrompt = () => {
    promptRequestedRef.current = true;
    rec.event("instruction_audio_requested", "The child requested the counting instruction in audio.");
    speak(`Count the ${itemName} on the screen.`);
  };

  const handleSelect = (value: number) => {
    if (selected !== null || completedRef.current) return;
    onInteraction();
    setSelected(value);
    rec.event("replay_counting_choice", "Number selected", { choice: value, correct: value === answer });

    if (value !== answer) {
      errorsRef.current += 1;
      setErrors(errorsRef.current);
      const prompted = promptRequestedRef.current;
      promptRequestedRef.current = false;
      if (prompted) promptedResponsesRef.current += 1;
      rec.trial({ stimulus: `count ${itemName}`, correct: false, choiceCount: options.length, prompted, promptLevel: prompted ? "model" : "independent" });
      setFeedback("Not quite. Count the pictures again, then try another number.");
      window.setTimeout(() => {
        setSelected(null);
        setFeedback(null);
      }, 600);
      return;
    }

    const prompted = promptRequestedRef.current;
    promptRequestedRef.current = false;
    if (prompted) promptedResponsesRef.current += 1;
    rec.trial({ stimulus: `count ${itemName}`, correct: true, choiceCount: options.length, prompted, promptLevel: prompted ? "model" : "independent" });
    setFeedback("That's it. You counted them!");
    window.setTimeout(() => {
      if (completedRef.current) return;
      completedRef.current = true;
      const totalErrors = errorsRef.current;
      const score = Math.round((1 / (totalErrors + 1)) * 100);
      onComplete(
        score,
        undefined,
        withTrace(rec, buildCompletionMetrics({
          trials: totalErrors + 1,
          correctTrials: 1,
          errors: totalErrors,
          promptsNeeded: promptedResponsesRef.current,
          masteryThreshold: masteryForSupport(supportLevel),
          attemptsBySkill: { counting: totalErrors + 1, numeracy: 1 },
          observations: [
            `Counted ${answer} ${itemName} with ${totalErrors} retry${totalErrors === 1 ? "" : "ies"}.`,
            "A correct response was required before the activity could complete.",
          ],
        })),
      );
    }, 500);
  };

  return (
    <div className="max-w-lg mx-auto text-center">
      <p className="mb-3 text-sm text-muted-foreground">Count the {itemName} on screen</p>
      <div className="bg-muted rounded-2xl p-6 mb-4">
        <div className="mb-4 flex justify-center">
          <button
            type="button"
            onClick={hearPrompt}
            aria-label="Hear counting prompt"
            className="touch-target rounded-full border-2 border-primary/40 bg-primary/5 px-4 py-2 text-sm font-bold text-primary"
          >
            🔊 Hear the instructions
          </button>
        </div>
        <div role="group" aria-label={`${answer} ${itemName}`} className="mb-6 grid grid-cols-4 sm:grid-cols-5 gap-3">
          {Array.from({ length: answer }, (_, index) => (
            <motion.span
              key={index}
              data-testid="counting-item"
              aria-label={`${index + 1} of ${answer} ${itemName}`}
              initial={{ opacity: 0, scale: 0.65, y: 8 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              transition={{ delay: index * 0.08, duration: 0.25 }}
              className="flex aspect-square items-center justify-center rounded-2xl border border-border bg-card text-4xl shadow-sm"
            >
              <span aria-hidden="true">{emoji}</span>
            </motion.span>
          ))}
        </div>
        <div className="grid grid-cols-2 gap-3">
          {options.map((value) => (
            <button
              key={value}
              type="button"
              onClick={() => handleSelect(value)}
              disabled={selected !== null}
              aria-label={`Count ${value}`}
              aria-pressed={selected === value}
              className={`bg-card border-2 rounded-xl p-4 font-bold text-foreground touch-target transition-colors disabled:opacity-70 ${selected === value ? "border-primary bg-primary/10" : "border-border hover:border-primary"}`}
            >
              {value}
            </button>
          ))}
        </div>
        <p aria-live="polite" className="mt-3 min-h-6 text-sm font-semibold text-muted-foreground">
          {feedback || (errors > 0 ? `Try again · retries: ${errors}` : "Take your time.")}
        </p>
      </div>
    </div>
  );
}
