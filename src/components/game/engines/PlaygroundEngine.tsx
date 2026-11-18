import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { motion } from "framer-motion";
import { GameConfig } from "@/data/games";
import { speak } from "@/lib/speech";
import { useSensory } from "@/lib/sensory";
import { createSessionRecorder } from "@/lib/gameAnalytics";
import { withTrace } from "../gameCompletion";
import type { GameCompletionMetrics } from "../gameCompletion";

interface Props {
  game: GameConfig;
  onInteraction: () => void;
  onComplete: (score: number, socialScore?: number, metrics?: GameCompletionMetrics) => void;
}

interface PlayStep {
  emoji: string;
  prompt: string;
}

const playgroundThemes: Record<string, PlayStep[]> = {
  sandbox: [
    { emoji: "🪣", prompt: "Fill the bucket with sand" },
    { emoji: "🏖️", prompt: "Smooth the sandbox" },
    { emoji: "🏰", prompt: "Build a sand castle" },
    { emoji: "🐚", prompt: "Add shells to decorate" },
  ],
  slide: [
    { emoji: "🛝", prompt: "Climb to the top" },
    { emoji: "🙌", prompt: "Get ready to slide" },
    { emoji: "💨", prompt: "Slide all the way down" },
    { emoji: "😊", prompt: "Celebrate your turn" },
  ],
  bench: [
    { emoji: "🪑", prompt: "Sit beside a friend" },
    { emoji: "👋", prompt: "Say hello kindly" },
    { emoji: "💬", prompt: "Start a short chat" },
    { emoji: "🤝", prompt: "Take turns talking" },
  ],
  beach: [
    { emoji: "🏖️", prompt: "Choose a sandy spot" },
    { emoji: "🟡", prompt: "Place a round shape" },
    { emoji: "🔺", prompt: "Add a triangle shape" },
    { emoji: "⭐", prompt: "Finish the sandbox picture" },
  ],
  swings: [
    { emoji: "🎠", prompt: "Sit safely on the swing" },
    { emoji: "1️⃣", prompt: "Count a slow push" },
    { emoji: "2️⃣", prompt: "Match the rhythm" },
    { emoji: "🙋", prompt: "Ask for another turn" },
  ],
  seesaw: [
    { emoji: "⚖️", prompt: "Find the balance point" },
    { emoji: "1️⃣", prompt: "Press down gently" },
    { emoji: "2️⃣", prompt: "Let your friend go up" },
    { emoji: "🙋", prompt: "Take turns balancing" },
  ],
  default: [
    { emoji: "🌳", prompt: "Explore the playground" },
    { emoji: "🎈", prompt: "Try the next activity" },
    { emoji: "⭐", prompt: "Keep going" },
    { emoji: "🌈", prompt: "Finish the play routine" },
  ],
};

export default function PlaygroundEngine({ game, onInteraction, onComplete }: Props) {
  const themeKey = String(game.config.theme || "") || game.engine;
  const steps = useMemo(
    () => playgroundThemes[themeKey] || playgroundThemes[game.engine] || playgroundThemes.default,
    [game.engine, themeKey]
  );
  const { calmMode } = useSensory();
  const [current, setCurrent] = useState(0);
  const completedRef = useRef(false);
  const rec = useMemo(() => createSessionRecorder(game.id), [game.id]);
  const step = steps[current];
  const isLast = current + 1 >= steps.length;

  useEffect(() => {
    speak(`${game.name}. ${steps[0]?.prompt || ""}`);
  }, [game.name, steps]);

  const complete = useCallback(() => {
    if (completedRef.current) return;
    completedRef.current = true;
    const metrics: GameCompletionMetrics = withTrace(rec, {
      completedSuccessfully: true,
      trials: 0,
      correctTrials: 0,
      errors: 0,
      accuracy: 0,
      observations: [
        `Completed a guided playground sequence containing ${steps.length} prompts.`,
        "The app recorded progression through the prompts only. It did not observe or verify whether the suggested real-world actions were performed.",
        "Not scored for motor performance, imitation, turn-taking, or mastery.",
      ],
    });
    onComplete(0, undefined, metrics);
  }, [onComplete, rec, steps.length]);

  const advance = useCallback(() => {
    if (!step || completedRef.current) return;
    onInteraction();
    rec.event("guided_step_advanced", `${current + 1}:${step.prompt}`);
    if (isLast) {
      speak("You finished the whole play routine!");
      complete();
      return;
    }
    const nextStep = steps[current + 1];
    speak(nextStep?.prompt || "");
    setCurrent((value) => value + 1);
  }, [complete, current, isLast, onInteraction, rec, step, steps]);

  if (!step) return null;

  return (
    <div className="mx-auto max-w-lg text-center">
      <p className="mb-3 text-sm text-muted-foreground">
        Step {current + 1} of {steps.length}
      </p>

      {(themeKey === "swings" || themeKey === "seesaw") ? (
        <div
          className="relative mx-auto mb-4 flex h-28 w-52 items-center justify-center overflow-hidden rounded-2xl border border-border bg-card"
          aria-hidden="true"
        >
          {themeKey === "swings" ? (
            <div className="relative h-full w-40">
              <div className="absolute left-3 right-3 top-3 h-2 rounded-full bg-muted-foreground" />
              <motion.div
                key={`swing-${current}`}
                className="absolute top-4 flex h-20 w-20 flex-col items-center"
                style={{ left: "calc(50% - 40px)", transformOrigin: "50% 0%" }}
                initial={{ rotate: 0 }}
                animate={{ rotate: calmMode ? [-5, 5, -5, 0] : [-12, 12, -12, 0] }}
                transition={{ duration: calmMode ? 1.2 : 0.8, ease: "easeInOut" }}
              >
                <div className="flex h-14 gap-8">
                  <span className="w-1 rounded bg-muted-foreground" />
                  <span className="w-1 rounded bg-muted-foreground" />
                </div>
                <div className="h-3 w-16 rounded-md border-2 border-primary bg-primary/30" />
              </motion.div>
            </div>
          ) : (
            <div className="relative h-full w-44">
              <div className="absolute bottom-3 left-1/2 h-0 w-0 -translate-x-1/2 border-x-[18px] border-b-[34px] border-x-transparent border-b-muted-foreground" />
              <motion.div
                key={`seesaw-${current}`}
                className="absolute top-10 flex w-40 items-center justify-between"
                style={{ left: "calc(50% - 80px)", transformOrigin: "50% 50%" }}
                initial={{ rotate: 0 }}
                animate={{ rotate: calmMode ? [-4, 4, -4, 0] : [-9, 9, -9, 0] }}
                transition={{ duration: calmMode ? 1.2 : 0.8, ease: "easeInOut" }}
              >
                <span className="h-3 w-8 rounded-full bg-secondary" />
                <span className="h-3 flex-1 rounded-full bg-primary" />
                <span className="h-3 w-8 rounded-full bg-secondary" />
              </motion.div>
            </div>
          )}
        </div>
      ) : null}

      <div className="mb-4 rounded-2xl bg-muted p-6">
        <div className="mb-3 text-6xl">{step.emoji}</div>
        <p className="mb-1 font-display text-xl font-bold text-foreground">{game.name}</p>
        <p className="mb-5 text-foreground">{step.prompt}</p>
        {calmMode ? (
          <p className="mb-3 text-xs text-muted-foreground">Take your time.</p>
        ) : null}
        <motion.button
          type="button"
          whileTap={{ scale: 0.95 }}
          whileHover={{ scale: 1.03 }}
          onClick={advance}
          className="touch-target rounded-2xl bg-primary px-6 py-3 font-display font-bold text-primary-foreground"
        >
          {isLast ? "Finish the game" : "Next step"}
        </motion.button>
      </div>

      <div className="h-3 w-full rounded-full bg-muted" aria-label="Progress">
        <div
          className="h-3 rounded-full bg-primary transition-all"
          style={{ width: `${((current + 1) / steps.length) * 100}%` }}
        />
      </div>
    </div>
  );
}
