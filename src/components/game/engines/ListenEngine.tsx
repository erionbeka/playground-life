import { useEffect, useMemo, useRef, useState } from "react";
import { motion } from "framer-motion";
import { GameConfig } from "@/data/games";
import { getAdaptiveGameConfig } from "@/lib/gameProgression";
import { speak } from "@/lib/speech";
import { shuffleItems } from "@/lib/shuffle";
import LearningLabel from "../LearningLabel";
import RoundProgress from "../RoundProgress";
import { buildCompletionMetrics, GameCompletionMetrics, masteryForSupport, withTrace } from "../gameCompletion";
import { createSessionRecorder } from "@/lib/gameAnalytics";

interface Props {
  game: GameConfig;
  onInteraction: () => void;
  onComplete: (score: number, socialScore?: number, metrics?: GameCompletionMetrics) => void;
}

export interface ListenOption {
  label: string;
  emoji: string;
}

export interface ListenDirection {
  say: string;
  steps: string[];
  options: ListenOption[];
}

const FALLBACK_DIRECTIONS: ListenDirection[] = [
  { say: "Find the ball", steps: ["ball"], options: [{ label: "ball", emoji: "⚽" }, { label: "cup", emoji: "🥤" }, { label: "shoe", emoji: "👟" }] },
  { say: "Find the cup, then the apple", steps: ["cup", "apple"], options: [{ label: "cup", emoji: "🥤" }, { label: "apple", emoji: "🍎" }, { label: "book", emoji: "📘" }] },
  { say: "Find the dog, then the cat", steps: ["dog", "cat"], options: [{ label: "dog", emoji: "🐶" }, { label: "cat", emoji: "🐱" }, { label: "fish", emoji: "🐟" }] },
];

const FIRST_WORD_DIRECTIONS: ListenDirection[] = [
  { say: "Find the ball", steps: ["ball"], options: [{ label: "ball", emoji: "⚽" }, { label: "cup", emoji: "🥤" }, { label: "shoe", emoji: "👟" }] },
  { say: "Find the dog", steps: ["dog"], options: [{ label: "dog", emoji: "🐶" }, { label: "cat", emoji: "🐱" }, { label: "fish", emoji: "🐟" }] },
  { say: "Find the apple", steps: ["apple"], options: [{ label: "apple", emoji: "🍎" }, { label: "banana", emoji: "🍌" }, { label: "bread", emoji: "🍞" }] },
];

const ACTION_WORD_DIRECTIONS: ListenDirection[] = [
  { say: "Find the word for jumping", steps: ["jump"], options: [{ label: "jump", emoji: "🦘" }, { label: "sleep", emoji: "😴" }, { label: "eat", emoji: "🍽️" }] },
  { say: "Find the word for waving", steps: ["wave"], options: [{ label: "wave", emoji: "👋" }, { label: "clap", emoji: "👏" }, { label: "sit", emoji: "🪑" }] },
  { say: "Find the word for dancing", steps: ["dance"], options: [{ label: "dance", emoji: "💃" }, { label: "read", emoji: "📖" }, { label: "drink", emoji: "🥤" }] },
];

function isValidDirection(entry: unknown): entry is ListenDirection {
  if (!entry || typeof entry !== "object" || Array.isArray(entry)) return false;
  const candidate = entry as Partial<ListenDirection>;
  return typeof candidate.say === "string" && candidate.say.trim().length > 0 && candidate.say.length <= 240
    && Array.isArray(candidate.steps) && candidate.steps.length >= 1 && candidate.steps.length <= 4
    && candidate.steps.every((step) => typeof step === "string" && step.trim().length > 0 && step.length <= 80)
    && Array.isArray(candidate.options) && candidate.options.length >= 2 && candidate.options.length <= 8
    && candidate.options.every((option) => Boolean(option)
      && typeof option.label === "string" && option.label.trim().length > 0 && option.label.length <= 80
      && typeof option.emoji === "string" && option.emoji.trim().length > 0)
    && candidate.steps.every((step) => candidate.options!.some((option) => option.label === step));
}

function readDirections(game: GameConfig): ListenDirection[] {
  const authored = Array.isArray(game.config.directions)
    ? (game.config.directions as unknown[]).filter(isValidDirection)
    : [];
  if (authored.length > 0) return authored;
  const theme = String(game.config.theme || "").toLowerCase();
  if (theme === "first words") return FIRST_WORD_DIRECTIONS;
  if (theme === "action words") return ACTION_WORD_DIRECTIONS;
  return FALLBACK_DIRECTIONS;
}

export default function ListenEngine({ game, onInteraction, onComplete }: Props) {
  const { difficulty, supportLevel } = getAdaptiveGameConfig(game);
  const allDirections = useMemo(() => readDirections(game), [game]);
  const directions = useMemo(() => {
    const filtered = supportLevel === "high" ? allDirections.filter((entry) => entry.steps.length <= 1) : allDirections;
    return filtered.length > 0 ? filtered : allDirections;
  }, [allDirections, supportLevel]);
  const requestedRounds = Math.max(1, Number(game.config.rounds) || 3);
  const roundCount = Math.min(requestedRounds, directions.length);
  const optionLimit = supportLevel === "high" ? 2 : supportLevel === "moderate" ? 3 : 4;

  const [roundIndex, setRoundIndex] = useState(0);
  const [stepIndex, setStepIndex] = useState(0);
  const [errors, setErrors] = useState(0);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [lastChoice, setLastChoice] = useState<string | null>(null);
  const completedRef = useRef(false);
  const transitionLockedRef = useRef(false);
  const transitionTimerRef = useRef<number | null>(null);
  const feedbackTimerRef = useRef<number | null>(null);
  const [transitionPending, setTransitionPending] = useState(false);
  const rec = useMemo(() => createSessionRecorder(game.id), [game.id]);
  const direction = directions[roundIndex];
  const options = useMemo(() => {
    if (!direction) return [];
    const expected = direction.steps[stepIndex];
    const target = direction.options.find((option) => option.label === expected);
    if (!target) return direction.options.slice(0, optionLimit);
    const distractors = shuffleItems(direction.options.filter((option) => option.label !== expected))
      .slice(0, Math.max(0, optionLimit - 1));
    return shuffleItems([target, ...distractors]);
  }, [direction, optionLimit, stepIndex]);

  useEffect(() => {
    return () => {
      if (transitionTimerRef.current !== null) window.clearTimeout(transitionTimerRef.current);
      if (feedbackTimerRef.current !== null) window.clearTimeout(feedbackTimerRef.current);
    };
  }, []);

  useEffect(() => {
    if (!direction || completedRef.current) return;
    rec.mark();
    rec.event("direction_shown", direction.say);
  }, [direction, rec]);

  const finish = (finalErrors: number) => {
    if (completedRef.current) return;
    completedRef.current = true;
    const totalSteps = directions.slice(0, roundCount).reduce((sum, entry) => sum + entry.steps.length, 0);
    const metrics = buildCompletionMetrics({
      trials: totalSteps + finalErrors,
      correctTrials: totalSteps,
      errors: finalErrors,
      masteryThreshold: masteryForSupport(supportLevel),
      attemptsBySkill: {
        multimodalDirectionChoices: totalSteps + finalErrors,
        directionSteps: totalSteps,
        directions: roundCount,
      },
      observations: [
        "The child selects visible symbols in response to a direction shown as text, with optional audio playback.",
        "Because text and visual choices remain visible, this activity does not isolate auditory comprehension or listening ability.",
        finalErrors > 0
          ? "Completed " + totalSteps + " direction steps after " + finalErrors + " incorrect selections."
          : "Completed every direction step without an incorrect selection.",
        "Instruction replays are recorded as separate events; replaying a direction is not classified as a model prompt.",
      ],
    });
    onComplete(metrics.accuracy, undefined, withTrace(rec, metrics));
  };

  const handleOption = (option: ListenOption) => {
    if (!direction || completedRef.current || transitionLockedRef.current) return;
    onInteraction();
    setLastChoice(option.label);
    const expected = direction.steps[stepIndex];

    if (option.label !== expected) {
      const nextErrors = errors + 1;
      setErrors(nextErrors);
      setFeedback("Not quite. Try again, or use the sound button to hear the direction.");
      if (feedbackTimerRef.current !== null) window.clearTimeout(feedbackTimerRef.current);
      rec.trial({
        stimulus: direction.say,
        correct: false,
        positionIndex: options.findIndex((entry) => entry.label === option.label),
        choiceCount: options.length,
        prompted: false,
        promptLevel: "independent",
        options: options.map((entry) => entry.label),
      });
      feedbackTimerRef.current = window.setTimeout(() => {
        feedbackTimerRef.current = null;
        setFeedback(null);
      }, 1200);
      return;
    }

    rec.trial({
      stimulus: direction.say,
      correct: true,
      positionIndex: options.findIndex((entry) => entry.label === option.label),
      choiceCount: options.length,
      options: options.map((entry) => entry.label),
      prompted: false,
      promptLevel: "independent",
    });
    transitionLockedRef.current = true;
    setTransitionPending(true);
    if (feedbackTimerRef.current !== null) {
      window.clearTimeout(feedbackTimerRef.current);
      feedbackTimerRef.current = null;
    }
    setFeedback(`You found ${option.label}.`);
    const nextStep = stepIndex + 1;

    transitionTimerRef.current = window.setTimeout(() => {
      transitionTimerRef.current = null;
      setFeedback(null);
      if (nextStep >= direction.steps.length) {
        if (roundIndex + 1 >= roundCount) {
          finish(errors);
        } else {
          setRoundIndex((value) => value + 1);
          setStepIndex(0);
          setLastChoice(null);
          transitionLockedRef.current = false;
          setTransitionPending(false);
        }
      } else {
        setStepIndex(nextStep);
        setLastChoice(null);
        transitionLockedRef.current = false;
        setTransitionPending(false);
      }
    }, supportLevel === "high" ? 1000 : 700);
  };

  if (!direction) return null;

  return (
    <div className="mx-auto max-w-lg" data-testid="listen-engine" data-game-engine={game.engine}>
      <div className="mb-2 flex flex-col items-center gap-1 text-center">
        <LearningLabel game={game} />
        <p className="text-xs font-black uppercase tracking-[0.18em] text-primary">Follow the direction</p>
        <RoundProgress current={roundIndex} total={roundCount} />
      </div>

      <div className="mb-4 rounded-2xl border border-border bg-card p-5 text-center">
        <p className="text-xs font-black uppercase tracking-[0.18em] text-muted-foreground">
          Step {Math.min(stepIndex + 1, direction.steps.length)} of {direction.steps.length}
        </p>
        <p className="mt-2 font-display text-xl font-bold text-foreground">{direction.say}</p>
        <button
          type="button"
          onClick={() => {
            rec.mark();
            rec.event("child_requested_direction_audio", direction.say);
            speak(direction.say);
            onInteraction();
          }}
          className="mt-3 rounded-full border-2 border-primary/40 bg-primary/5 px-4 py-2 text-sm font-bold text-primary touch-target"
          data-testid="listen-hear-again"
        >
          Hear direction
        </button>
        <p aria-live="polite" className="mt-2 min-h-[1.25rem] text-sm font-semibold text-muted-foreground">
          {feedback || (lastChoice ? `Chosen: ${lastChoice}` : " ")}
        </p>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3" data-testid="listen-options">
        {options.map((option) => (
          <motion.button
            key={option.label}
            type="button"
            whileTap={{ scale: 0.94 }}
            disabled={transitionPending}
            onClick={() => handleOption(option)}
            aria-label={`Choose ${option.label}`}
            className="touch-target flex flex-col items-center gap-2 rounded-2xl border-2 border-border bg-card px-3 py-5 shadow-sm transition-colors hover:border-primary"
            data-testid={`listen-option-${option.label}`}
          >
            <span aria-hidden="true" className="text-4xl">{option.emoji}</span>
            <span className="text-sm font-bold text-foreground">{option.label}</span>
          </motion.button>
        ))}
      </div>
      <p className="mt-3 text-center text-xs text-muted-foreground">
        {difficulty === "easy" ? "One direction at a time. Take your time." : "Use the words, pictures, or optional audio to follow each step."}
      </p>
      <p className="mt-2 text-center text-xs text-muted-foreground">
        Words and pictures stay visible. This activity does not test listening on its own.
      </p>
    </div>
  );
}
