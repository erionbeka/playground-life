import { useEffect, useMemo, useState } from "react";
import { motion } from "framer-motion";
import { GameConfig } from "@/data/games";
import { getAdaptiveGameConfig } from "@/lib/gameProgression";
import { OWN_PLAN_CHOICE, OWN_PLAN_WONDER, scenariosForTheme } from "@/lib/socialScenarios";
import { createSessionRecorder } from "@/lib/gameAnalytics";
import { GameCompletionMetrics, withTrace } from "../gameCompletion";

interface Props {
  game: GameConfig;
  onInteraction: () => void;
  onComplete: (score: number, socialScore?: number, metrics?: GameCompletionMetrics) => void;
}

export default function SocialEngine({ game, onInteraction, onComplete }: Props) {
  const { difficulty, supportLevel } = getAdaptiveGameConfig(game);
  const theme = String(game.config.theme || "connection");
  const scenarioCount = difficulty === "easy" || supportLevel === "high" ? 2 : 3;
  const { pack, scenarios } = useMemo(
    () => scenariosForTheme(theme, scenarioCount),
    [theme, scenarioCount]
  );
  const [current, setCurrent] = useState(0);
  const [chosenStrategies, setChosenStrategies] = useState<string[]>([]);
  const [feedback, setFeedback] = useState<{ choice: string; wonder: string } | null>(null);
  const recorder = useMemo(() => createSessionRecorder(game.id), [game.id]);

  const scenario = scenarios[current];
  const options = useMemo(
    () => scenario ? [...scenario.choices, OWN_PLAN_CHOICE] : [],
    [scenario]
  );

  useEffect(() => {
    if (!scenario) return;
    recorder.mark();
    recorder.event("scenario_started", scenario.situation);
  }, [recorder, scenario]);

  const handleChoice = (choice: { text: string; strategy: string }) => {
    if (feedback || !scenario) return;
    onInteraction();
    recorder.event("social_choice", `${scenario.situation}|${choice.strategy}`);
    const nextStrategies = [...chosenStrategies, choice.strategy];
    setChosenStrategies(nextStrategies);
    setFeedback({
      choice: choice.text,
      wonder: choice.strategy === OWN_PLAN_CHOICE.strategy ? OWN_PLAN_WONDER : scenario.wonder,
    });

    window.setTimeout(() => {
      setFeedback(null);
      if (current + 1 >= scenarios.length) {
        const metrics: GameCompletionMetrics = withTrace(recorder, {
          completedSuccessfully: true,
          trials: 0,
          correctTrials: 0,
          errors: 0,
          accuracy: 0,
          attemptsBySkill: { socialExploration: nextStrategies.length },
          observations: [
            `Exploratory social-learning activity: ${nextStrategies.length} scenario choices were explored for the theme "${theme}".`,
            `Recorded strategies: ${nextStrategies.join(", ")}.`,
            "Not scored for correctness, social compliance, or mastery. The selected options are exploratory choices and do not establish real-world social performance.",
          ],
        });
        onComplete(0, undefined, metrics);
      } else {
        setCurrent((value) => value + 1);
      }
    }, supportLevel === "high" ? 1800 : 1500);
  };

  if (!scenario) return null;

  return (
    <div className="mx-auto max-w-lg">
      <p className="mb-2 text-center text-xs text-muted-foreground">
        {current + 1} of {scenarios.length}
      </p>
      {current === 0 ? (
        <p className="mb-4 text-center text-sm text-muted-foreground">{pack.intro}</p>
      ) : null}

      <div className="mb-4 rounded-2xl border border-border bg-card p-6">
        <p className="text-center font-display text-xl font-bold text-foreground">{scenario.situation}</p>
      </div>

      {feedback ? (
        <motion.div
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
          className="rounded-2xl border border-border bg-card p-6 text-center"
          aria-live="polite"
        >
          <p className="font-semibold text-foreground">{feedback.choice}</p>
          <p className="mt-3 text-sm text-muted-foreground">{feedback.wonder}</p>
        </motion.div>
      ) : (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {options.map((option) => (
            <motion.button
              key={option.strategy}
              type="button"
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.96 }}
              onClick={() => handleChoice(option)}
              className="touch-target rounded-xl border-2 border-border bg-card p-4 text-center transition-colors hover:border-primary"
            >
              {option.emoji ? <span aria-hidden="true" className="mb-2 block text-3xl">{option.emoji}</span> : null}
              <span className="text-sm font-semibold text-foreground">{option.text}</span>
            </motion.button>
          ))}
        </div>
      )}
    </div>
  );
}
