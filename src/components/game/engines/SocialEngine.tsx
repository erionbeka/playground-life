import { useEffect, useMemo, useRef, useState } from "react";
import { motion } from "framer-motion";
import { GameConfig } from "@/data/games";
import { getAdaptiveGameConfig } from "@/lib/gameProgression";
import { OWN_PLAN_CHOICE, OWN_PLAN_WONDER, scenariosForTheme } from "@/lib/socialScenarios";
import { createSessionRecorder } from "@/lib/gameAnalytics";
import { useLanguage } from "@/context/LanguageContext";
import { GameCompletionMetrics, withTrace } from "../gameCompletion";

interface Props {
  game: GameConfig;
  onInteraction: () => void;
  onComplete: (score: number, socialScore?: number, metrics?: GameCompletionMetrics) => void;
}

const SOCIAL_UI_SQ: Record<string, string> = {
  "Our story": "Tregimi ynë",
  "Story progress": "Përparimi i tregimit",
  "What could happen next?": "Çfarë mund të ndodhë më pas?",
  "There can be more than one good way. Choose an idea, or make up your own.": "Mund të ketë më shumë se një mënyrë të mirë. Zgjidh një ide ose krijo tënden.",
  "Explore another idea": "Eksploro një ide tjetër",
  "Continue story": "Vazhdo tregimin",
  "Finish our story": "Përfundo tregimin",
  "Take a break": "Bëj pushim",
  "Stop here": "Ndalu këtu",
  "The child chose to stop": "Fëmija zgjodhi të ndalet",
};
function socialUi(value: string, lang: "en" | "sq"): string {
  return lang === "sq" ? SOCIAL_UI_SQ[value] || value : value;
}

export default function SocialEngine({ game, onInteraction, onComplete }: Props) {
  const { difficulty, supportLevel } = getAdaptiveGameConfig(game);
  const { lang } = useLanguage();
  const theme = String(game.config.theme || "connection");
  const scenarioCount = difficulty === "easy" || supportLevel === "high" ? 2 : 3;
  const { pack, scenarios } = useMemo(
    () => scenariosForTheme(theme, scenarioCount),
    [theme, scenarioCount]
  );
  const [current, setCurrent] = useState(0);
  const [chosenStrategies, setChosenStrategies] = useState<string[]>([]);
  const [feedback, setFeedback] = useState<{ choice: string; wonder: string } | null>(null);
  const completedRef = useRef(false);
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
    if (feedback || !scenario || completedRef.current) return;
    onInteraction();
    const previousStrategy = chosenStrategies[current];
    recorder.event(previousStrategy ? "social_choice_revised" : "social_choice_selected", choice.strategy, {
      scenarioIndex: current,
      situation: scenario.situation,
      previousStrategy,
      choiceText: choice.text,
    });
    setChosenStrategies((previous) => {
      const next = [...previous];
      next[current] = choice.strategy;
      return next;
    });
    setFeedback({
      choice: choice.text,
      wonder: choice.strategy === OWN_PLAN_CHOICE.strategy ? OWN_PLAN_WONDER : scenario.wonder,
    });
  };

  const continueStory = () => {
    if (!feedback || completedRef.current) return;
    if (current + 1 < scenarios.length) {
      recorder.event("story_step_completed", `scenario ${current + 1}`);
      setFeedback(null);
      setCurrent((value) => value + 1);
      return;
    }

    completedRef.current = true;
    const metrics: GameCompletionMetrics = withTrace(recorder, {
      completedSuccessfully: true,
      trials: 0,
      correctTrials: 0,
      errors: 0,
      accuracy: 0,
      observations: [
        `Exploratory social-learning activity: ${chosenStrategies.filter(Boolean).length} final strategy choice(s) were recorded for the theme "${theme}".`,
        `Final selected strategies by scene: ${chosenStrategies.filter(Boolean).join(", ")}.`,
        "Not scored for correctness, social compliance, or mastery. Choices made in this story do not establish real-world social performance.",
      ],
    });
    onComplete(0, undefined, metrics);
  };

  if (!scenario) return null;

  return (
    <div className="mx-auto max-w-xl">
      <div className="mb-4">
        <div className="mb-2 flex items-center justify-between text-xs font-semibold text-muted-foreground">
          <span>{socialUi("Our story", lang)}</span>
          <span>{lang === "sq" ? `Skena ${current + 1} nga ${scenarios.length}` : `Scene ${current + 1} of ${scenarios.length}`}</span>
        </div>
        <div
          role="progressbar"
          aria-label={socialUi("Story progress", lang)}
          aria-valuemin={0}
          aria-valuemax={scenarios.length}
          aria-valuenow={current + 1}
          className="h-2 overflow-hidden rounded-full bg-muted"
        >
          <div className="h-full rounded-full bg-primary transition-all" style={{ width: `${((current + 1) / scenarios.length) * 100}%` }} />
        </div>
      </div>

      {current === 0 ? (
        <p className="mb-4 text-center text-sm text-muted-foreground">{pack.intro}</p>
      ) : null}

      <motion.section
        key={current}
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        className="mb-4 overflow-hidden rounded-3xl border border-border bg-card shadow-sm"
        aria-label={lang === "sq" ? "Skena e tregimit" : "Story scene"}
      >
        <div className="flex items-center justify-center gap-5 bg-primary/5 px-5 py-5" aria-hidden="true">
          <span className="grid h-16 w-16 place-items-center rounded-2xl bg-background text-4xl shadow-sm">🧒</span>
          <span className="text-2xl text-muted-foreground">💬</span>
          <span className="grid h-16 w-16 place-items-center rounded-2xl bg-background text-4xl shadow-sm">🧑</span>
        </div>
        <div className="p-5 text-center">
          <p className="mb-2 text-xs font-black uppercase tracking-[0.16em] text-primary">{socialUi("What could happen next?", lang)}</p>
          <h2 className="font-display text-xl font-bold leading-snug text-foreground">{scenario.situation}</h2>
          <p className="mt-3 text-sm text-muted-foreground">{socialUi("There can be more than one good way. Choose an idea, or make up your own.", lang)}</p>
        </div>
      </motion.section>

      {feedback ? (
        <motion.div
          initial={{ opacity: 0, scale: 0.97 }}
          animate={{ opacity: 1, scale: 1 }}
          className="rounded-3xl border border-border bg-card p-5 text-center shadow-sm"
          aria-live="polite"
        >
          <div className="mb-3 text-4xl" aria-hidden="true">✨</div>
          <p className="font-semibold text-foreground">{feedback.choice}</p>
          <p className="mt-3 text-sm leading-relaxed text-muted-foreground">{feedback.wonder}</p>
          <div className="mt-5 flex flex-col gap-3 sm:flex-row">
            <button
              type="button"
              onClick={() => setFeedback(null)}
              className="touch-target flex-1 rounded-2xl border border-border px-4 py-3 text-sm font-semibold text-foreground hover:bg-muted"
            >
              {socialUi("Explore another idea", lang)}
            </button>
            <button
              type="button"
              onClick={continueStory}
              className="touch-target flex-1 rounded-2xl bg-primary px-4 py-3 text-sm font-bold text-primary-foreground"
            >
              {socialUi(current + 1 === scenarios.length ? "Finish our story" : "Continue story", lang)}
            </button>
          </div>
        </motion.div>
      ) : (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {options.map((option) => (
            <motion.button
              key={option.strategy}
              data-testid="social-choice-option"
              type="button"
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.97 }}
              onClick={() => handleChoice(option)}
              className="touch-target flex min-h-24 items-center gap-3 rounded-2xl border-2 border-border bg-card p-4 text-left transition-colors hover:border-primary hover:bg-primary/5"
            >
              {option.emoji ? (
                <span aria-hidden="true" className="grid h-12 w-12 shrink-0 place-items-center rounded-xl bg-muted text-3xl">{option.emoji}</span>
              ) : null}
              <span className="text-sm font-semibold leading-snug text-foreground">{option.text}</span>
            </motion.button>
          ))}
        </div>
      )}
      <div className="mt-3 flex justify-center">
        <button
          type="button"
          onClick={() => {
            if (completedRef.current) return;
            completedRef.current = true;
            recorder.event("child_requested_stop", "The child chose to stop the social story", { sceneIndex: current });
            const metrics: GameCompletionMetrics = withTrace(recorder, {
              completedSuccessfully: false,
              trials: 0,
              correctTrials: 0,
              errors: 0,
              accuracy: 0,
              observations: [
                `The child explored ${chosenStrategies.filter(Boolean).length} scene choice(s) before choosing to stop.`,
                "Stopping is a valid outcome. The app does not score social ability, compliance, or real-world behavior.",
              ],
            });
            onComplete(0, undefined, metrics);
          }}
          className="touch-target rounded-2xl border border-border px-5 py-3 text-sm font-semibold text-muted-foreground"
        >
          {socialUi("Stop here", lang)}
        </button>
      </div>
    </div>
  );
}
