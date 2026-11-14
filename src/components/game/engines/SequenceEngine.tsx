import { useEffect, useMemo, useState } from "react";
import { GameConfig } from "@/data/games";
import { motion } from "framer-motion";
import { getAdaptiveGameConfig } from "@/lib/gameProgression";
import { emojiFor } from "@/lib/gameAssets";

interface Props {
  game: GameConfig;
  onInteraction: () => void;
  onComplete: (score: number) => void;
}

const themeSymbols: Record<string, string[]> = {
  colors: ["Red", "Blue", "Yellow", "Green"],
  shapes: ["Triangle", "Square", "Circle", "Star"],
  sounds: ["Bell", "Drum", "Clap", "Horn"],
  animals: ["Dog", "Cat", "Rabbit", "Frog"],
  numbers: ["1", "2", "3", "4"],
  patterns: ["Star", "Moon", "Sun", "Rainbow"],
  "dance moves": ["Step", "Turn", "Clap", "Reach"],
  "musical notes": ["Do", "Re", "Mi", "Fa"],
  emotions: ["Happy", "Surprised", "Sad", "Excited"],
  actions: ["Run", "Jump", "Roll", "Walk"],
  vehicles: ["Car", "Bike", "Train", "Rocket", "Bus"],
  foods: ["Apple", "Banana", "Berry", "Carrot", "Bread"],
  seasons: ["Spring", "Summer", "Fall", "Winter"],
  "daily routine": ["Wake", "Wash", "Dress", "Eat", "Leave"],
  "story order": ["Start", "Problem", "Try", "Solution", "Finish"],
  "morning routine": ["Wake", "Wash", "Dress", "Eat"],
  "getting dressed": ["Shirt", "Pants", "Socks", "Shoes"],
  "brushing teeth": ["Brush", "Paste", "Scrub", "Rinse"],
  "eating meals": ["Plate", "Food", "Bite", "Clean"],
  "washing hands": ["Water", "Soap", "Rub", "Dry"],
  "bedtime steps": ["PJs", "Brush", "Story", "Sleep"],
  "packing a bag": ["Bag", "Book", "Snack", "Zip"],
  "setting the table": ["Plate", "Cup", "Fork", "Napkin"],
  "tidying up": ["Pick", "Sort", "Put", "Done"],
  "going shopping": ["List", "Cart", "Pay", "Bag"],
  default: ["Red", "Blue", "Yellow", "Green"],
};

export default function SequenceEngine({ game, onInteraction, onComplete }: Props) {
  const { supportLevel, readinessStage } = getAdaptiveGameConfig(game);
  const requestedLength = Number(game.config.length || game.config.steps || 4);
  const theme = String(game.config.theme || "default");
  const base = themeSymbols[theme] || themeSymbols.default;
  // Never repeat a theme item merely to satisfy an overlong catalog length.
  // Some themes (for example seasons) have only four distinct concepts.
  const length = Math.min(Math.max(1, Math.floor(requestedLength)), base.length);
  const sequence = useMemo(() => base.slice(0, length), [base, length]);
  const [phase, setPhase] = useState<"watch" | "repeat">("watch");
  const [progress, setProgress] = useState(0);
  const [mistakes, setMistakes] = useState(0);
  const [flashIndex, setFlashIndex] = useState(0);

  useEffect(() => {
    if (phase !== "watch") return;
    if (flashIndex >= sequence.length) {
      const timer = window.setTimeout(() => setPhase("repeat"), 500);
      return () => window.clearTimeout(timer);
    }

    const timer = window.setTimeout(() => {
      setFlashIndex((value) => value + 1);
    }, supportLevel === "high" ? 850 : 700);

    return () => window.clearTimeout(timer);
  }, [flashIndex, phase, sequence.length, supportLevel]);

  const handlePick = (symbol: string) => {
    if (phase !== "repeat") return;
    onInteraction();

    if (symbol === sequence[progress]) {
      const next = progress + 1;
      if (next >= sequence.length) {
        const score = Math.max(40, 100 - mistakes * 15);
        onComplete(score);
        return;
      }
      setProgress(next);
      return;
    }

    setMistakes((value) => value + 1);
    setProgress(supportLevel === "high" ? Math.max(0, progress - 1) : 0);
  };

  return (
    <div className="max-w-lg mx-auto text-center">
      <p className="text-sm text-muted-foreground mb-3">
        {phase === "watch" ? "Watch the pattern" : `Repeat the pattern: ${progress}/${sequence.length}`}
      </p>
      <p className="text-xs text-muted-foreground mb-4">Support: {supportLevel} · Stage: {readinessStage}</p>

      <div className="bg-muted rounded-2xl p-6 mb-4">
        <div className="flex justify-center gap-3 flex-wrap mb-6 min-h-16">
          {sequence.map((symbol, index) => (
            <motion.div
              key={`${symbol}-${index}`}
              data-testid="sequence-symbol"
              data-sequence-symbol={symbol}
              animate={phase === "watch" && index === flashIndex ? { scale: 1.2, opacity: 1 } : { scale: 1, opacity: phase === "watch" && index > flashIndex ? 0.3 : 0.8 }}
              className="flex min-w-14 flex-col items-center gap-1"
            >
              {phase === "watch" || index < progress || supportLevel === "high" ? (
                <>
                  <span className="text-4xl" aria-hidden="true">{emojiFor(symbol) || symbol}</span>
                  <span className="text-xs font-bold text-foreground">{symbol}</span>
                </>
              ) : "•"}
            </motion.div>
          ))}
        </div>

        {phase === "repeat" && (
          <div className="grid grid-cols-4 gap-3">
            {base.map((symbol) => (
              <button key={symbol} onClick={() => handlePick(symbol)} className="bg-card border-2 border-border rounded-xl p-3 text-3xl touch-target hover:border-primary transition-colors flex flex-col items-center gap-1">
                <span aria-hidden="true">{emojiFor(symbol) || symbol}</span>
                <span className="text-xs font-bold text-foreground">{symbol}</span>
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
