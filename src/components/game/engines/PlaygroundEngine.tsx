import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { motion } from "framer-motion";
import { GameConfig } from "@/data/games";
import { speak } from "@/lib/speech";
import { useSensory } from "@/lib/sensory";
import { createSessionRecorder } from "@/lib/gameAnalytics";
import { withTrace } from "../gameCompletion";
import type { GameCompletionMetrics } from "../gameCompletion";
import SandyShapesActivity from "./SandyShapesActivity";
import SlideFunActivity from "./SlideFunActivity";
import BenchBuddiesActivity from "./BenchBuddiesActivity";
import SwingTogetherActivity from "./SwingTogetherActivity";
import SeeSawBalanceActivity from "./SeeSawBalanceActivity";

interface Props {
  game: GameConfig;
  onInteraction: () => void;
  onComplete: (score: number, socialScore?: number, metrics?: GameCompletionMetrics) => void;
}

interface PlayChoice {
  emoji: string;
  label: string;
}

interface PlayStep {
  emoji: string;
  prompt: string;
  choices: PlayChoice[];
}

const choices = (...items: Array<[string, string]>): PlayChoice[] =>
  items.map(([emoji, label]) => ({ emoji, label }));

const playgroundThemes: Record<string, PlayStep[]> = {
  sandbox: [
    { emoji: "🪣", prompt: "Fill the bucket with sand", choices: choices(["🥄", "Use a scoop"], ["🪣", "Fill the bucket"], ["✋", "Use my hands"], ["🌿", "Choose another tool"]) },
    { emoji: "🏖️", prompt: "Smooth the sandbox", choices: choices(["🪵", "Use a flat tool"], ["✋", "Pat the sand"], ["〰️", "Make a wavy path"], ["⏭️", "Skip this part"]) },
    { emoji: "🏰", prompt: "Build a sand castle", choices: choices(["🏰", "Build a castle"], ["🛣️", "Make a road"], ["🐢", "Make an animal shape"], ["💡", "Invent my own build"]) },
    { emoji: "🐚", prompt: "Add shells to decorate", choices: choices(["🐚", "Add shells"], ["🚩", "Add a flag"], ["🌼", "Add flowers"], ["🤝", "Ask a friend for an idea"]) },
  ],
  slide: [
    { emoji: "🛝", prompt: "Climb to the top", choices: choices(["🪜", "Use the steps"], ["🧑‍🤝‍🧑", "Ask a grown-up to come with me"], ["👀", "Watch first"], ["🌳", "Choose another activity"]) },
    { emoji: "🙌", prompt: "Get ready to slide", choices: choices(["⏳", "Wait until the slide is clear"], ["👋", "Let a friend know I'm ready"], ["🧘", "Take a moment"], ["🔄", "Choose a different turn"]) },
    { emoji: "💨", prompt: "Slide all the way down", choices: choices(["🛝", "Try the slide"], ["👀", "Watch someone else"], ["🧑‍🏫", "Ask for help"], ["⏸️", "Not right now"]) },
    { emoji: "😊", prompt: "Celebrate your turn", choices: choices(["🌟", "Enjoy the moment"], ["👋", "Wave to a friend"], ["💬", "Share how it felt"], ["🔁", "Choose what comes next"]) },
  ],
  bench: [
    { emoji: "🪑", prompt: "Sit beside a friend", choices: choices(["🪑", "Sit nearby"], ["🌿", "Leave a little space"], ["👀", "Watch what they are doing"], ["🎨", "Choose a nearby activity"]) },
    { emoji: "👋", prompt: "Say hello kindly", choices: choices(["👋", "Wave hello"], ["🙂", "Smile or nod"], ["💬", "Use a word or symbol"], ["⏳", "Wait until I feel ready"]) },
    { emoji: "💬", prompt: "Start a short chat", choices: choices(["❓", "Ask about their game"], ["🧸", "Show something I like"], ["💡", "Share an idea"], ["🤫", "Enjoy quiet play together"]) },
    { emoji: "🤝", prompt: "Take turns talking", choices: choices(["🔁", "Take turns choosing"], ["🗣️", "Share one idea each"], ["💭", "Take time to think"], ["⏸️", "Pause or finish the chat"]) },
  ],
  beach: [
    { emoji: "🏖️", prompt: "Choose a sandy spot", choices: choices(["☀️", "Choose a sunny spot"], ["🌳", "Choose some shade"], ["🌊", "Stay near the water"], ["🧭", "Explore another spot"]) },
    { emoji: "🟡", prompt: "Place a round shape", choices: choices(["🟡", "Make a sun"], ["⚽", "Make a ball"], ["🐚", "Make a shell"], ["💡", "Invent a shape"]) },
    { emoji: "🔺", prompt: "Add a triangle shape", choices: choices(["⛵", "Make a sail"], ["🏠", "Make a roof"], ["⛰️", "Make a mountain"], ["🎨", "Choose my own shape"]) },
    { emoji: "⭐", prompt: "Finish the sandbox picture", choices: choices(["⭐", "Add a star"], ["🐠", "Add a fish"], ["🌈", "Add a rainbow"], ["🤝", "Show someone my picture"]) },
  ],
  swings: [
    { emoji: "🎠", prompt: "Sit safely on the swing", choices: choices(["🪑", "Get comfortable"], ["🧑‍🏫", "Ask for help"], ["👀", "Watch first"], ["⏸️", "Choose a different activity"]) },
    { emoji: "1️⃣", prompt: "Count a slow push", choices: choices(["1️⃣", "Count one"], ["🔢", "Count together"], ["🤫", "Listen to the rhythm"], ["⏭️", "Skip counting"]) },
    { emoji: "2️⃣", prompt: "Match the rhythm", choices: choices(["🐢", "Keep it slow"], ["🎵", "Choose a rhythm"], ["🛑", "Stop the movement"], ["🔄", "Try a different rhythm"]) },
    { emoji: "🙋", prompt: "Ask for another turn", choices: choices(["🔁", "One more turn"], ["🛑", "All done"], ["⏸️", "Take a break"], ["🎠", "Choose another activity"]) },
  ],
  seesaw: [
    { emoji: "⚖️", prompt: "Find the balance point", choices: choices(["👀", "Look at both sides"], ["🧑‍🤝‍🧑", "Plan with a partner"], ["🧑‍🏫", "Ask for help"], ["⏸️", "Pause and watch"]) },
    { emoji: "1️⃣", prompt: "Press down gently", choices: choices(["⬇️", "Try a gentle push"], ["🗣️", "Ask a partner first"], ["👀", "Watch a demonstration"], ["🛑", "Choose not to push"]) },
    { emoji: "2️⃣", prompt: "Let your friend go up", choices: choices(["🔁", "Swap turns"], ["🤝", "Move together"], ["💬", "Ask what they prefer"], ["🌿", "Take some space"]) },
    { emoji: "🙋", prompt: "Take turns balancing", choices: choices(["1️⃣", "Choose who starts"], ["🔄", "Swap after each turn"], ["🧑‍🏫", "Ask for help"], ["⏸️", "Finish or take a break"]) },
  ],
  default: [
    { emoji: "🌳", prompt: "Explore the playground", choices: choices(["🛝", "Try the slide"], ["🎠", "Try the swings"], ["🧩", "Find a quiet activity"], ["💡", "Choose my own idea"]) },
    { emoji: "🎈", prompt: "Try the next activity", choices: choices(["🤝", "Invite someone to join"], ["👀", "Watch first"], ["🧸", "Play alongside someone"], ["🌿", "Play by myself"]) },
    { emoji: "⭐", prompt: "Keep going", choices: choices(["🔁", "Repeat a favorite"], ["🆕", "Try something new"], ["⏸️", "Take a break"], ["🛑", "Finish now"]) },
    { emoji: "🌈", prompt: "Finish the play routine", choices: choices(["🎉", "Celebrate"], ["💬", "Share an idea"], ["🧹", "Tidy together"], ["👋", "Say goodbye in my own way"]) },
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
  const [selected, setSelected] = useState<PlayChoice | null>(null);
  const [exploredIdeas, setExploredIdeas] = useState<PlayChoice[]>([]);
  const completedRef = useRef(false);
  const rec = useMemo(() => createSessionRecorder(game.id), [game.id]);
  const step = steps[current];
  const isLast = current + 1 >= steps.length;

  useEffect(() => {
    if (step && themeKey !== "beach" && themeKey !== "seesaw" && game.engine !== "slide") speak(`${game.name}. ${step.prompt}`);
  }, [game.engine, game.name, step, themeKey]);

  const chooseIdea = (choice: PlayChoice) => {
    if (selected || completedRef.current) return;
    onInteraction();
    rec.event("play_idea_selected", `${step.prompt}|${choice.label}`, {
      step: current + 1,
      emoji: choice.emoji,
      label: choice.label,
    });
    setExploredIdeas((previous) => [...previous, choice]);
    setSelected(choice);
  };

  const continuePlay = useCallback(() => {
    if (!selected || completedRef.current) return;
    if (!isLast) {
      rec.event("play_scene_advanced", `scene ${current + 1}`);
      setSelected(null);
      setCurrent((value) => value + 1);
      return;
    }

    completedRef.current = true;
    const metrics: GameCompletionMetrics = withTrace(rec, {
      completedSuccessfully: true,
      trials: 0,
      correctTrials: 0,
      errors: 0,
      accuracy: 0,
      observations: [
        `Exploratory play-planning activity: ${exploredIdeas.length} ideas were selected across ${steps.length} scenes.`,
        `Ideas explored: ${exploredIdeas.map((idea) => idea.label).join(", ")}.`,
        "The app recorded selected ideas only. It did not observe or verify real-world play, motor actions, communication, or turn-taking.",
        "Not scored for motor performance, imitation, social compliance, communication, or mastery.",
      ],
    });
    onComplete(0, undefined, metrics);
  }, [current, exploredIdeas, isLast, onComplete, rec, selected, steps.length]);

  if (!step) return null;
  if (themeKey === "beach") {
    return <SandyShapesActivity game={game} onInteraction={onInteraction} onComplete={onComplete} />;
  }
  if (game.engine === "slide") {
    return <SlideFunActivity game={game} onInteraction={onInteraction} onComplete={onComplete} />;
  }
  if (game.engine === "bench") {
    return <BenchBuddiesActivity game={game} onInteraction={onInteraction} onComplete={onComplete} />;
  }
  if (themeKey === "swings") {
    return <SwingTogetherActivity game={game} onInteraction={onInteraction} onComplete={onComplete} />;
  }
  if (themeKey === "seesaw") {
    return <SeeSawBalanceActivity game={game} onInteraction={onInteraction} onComplete={onComplete} />;
  }

  return (
    <div className="mx-auto max-w-xl">
      <div className="mb-4">
        <div className="mb-2 flex items-center justify-between text-xs font-semibold text-muted-foreground">
          <span>Play adventure</span>
          <span>Scene {current + 1} of {steps.length}</span>
        </div>
        <div
          role="progressbar"
          aria-label="Play adventure progress"
          aria-valuemin={0}
          aria-valuemax={steps.length}
          aria-valuenow={current + 1}
          className="h-2 overflow-hidden rounded-full bg-muted"
        >
          <div className="h-full rounded-full bg-primary transition-all" style={{ width: `${((current + 1) / steps.length) * 100}%` }} />
        </div>
      </div>

      {(themeKey === "swings" || themeKey === "seesaw") ? (
        <div
          className="relative mx-auto mb-4 flex h-28 w-52 items-center justify-center overflow-hidden rounded-2xl border border-border bg-card"
          aria-hidden="true"
        >
          {themeKey === "swings" ? (
            <div className="relative h-full w-40">
              <div className="absolute left-3 right-3 top-3 h-2 rounded-full bg-muted-foreground" />
              <motion.div
                className="absolute top-4 flex h-20 w-20 flex-col items-center"
                style={{ left: "calc(50% - 40px)", transformOrigin: "50% 0%" }}
                initial={{ rotate: 0 }}
                animate={{ rotate: calmMode ? 0 : [-7, 7, -7, 0] }}
                transition={{ duration: 1.2, ease: "easeInOut" }}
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
                className="absolute top-10 flex w-40 items-center justify-between"
                style={{ left: "calc(50% - 80px)", transformOrigin: "50% 50%" }}
                initial={{ rotate: 0 }}
                animate={{ rotate: calmMode ? 0 : [-5, 5, -5, 0] }}
                transition={{ duration: 1.2, ease: "easeInOut" }}
              >
                <span className="h-3 w-8 rounded-full bg-secondary" />
                <span className="h-3 flex-1 rounded-full bg-primary" />
                <span className="h-3 w-8 rounded-full bg-secondary" />
              </motion.div>
            </div>
          )}
        </div>
      ) : null}

      <section className="mb-4 overflow-hidden rounded-3xl border border-border bg-card shadow-sm" aria-label="Play scene">
        <div className="flex items-center justify-center gap-4 bg-primary/5 px-5 py-5" aria-hidden="true">
          <span className="grid h-16 w-16 place-items-center rounded-2xl bg-background text-4xl shadow-sm">{step.emoji}</span>
          <span className="text-3xl">✨</span>
          <span className="grid h-16 w-16 place-items-center rounded-2xl bg-background text-4xl shadow-sm">{game.emoji}</span>
        </div>
        <div className="p-5 text-center">
          <h2 className="font-display text-xl font-bold text-foreground">{step.prompt}</h2>
          <p className="mt-2 text-sm text-muted-foreground">Choose an idea. You can change your mind or explore another one.</p>
          {calmMode ? <p className="mt-2 text-xs text-muted-foreground">Take your time.</p> : null}
        </div>
      </section>

      {exploredIdeas.length > 0 ? (
        <div className="mb-4 rounded-2xl border border-border bg-muted/50 p-3">
          <p className="mb-2 text-xs font-bold uppercase tracking-wider text-muted-foreground">Ideas explored</p>
          <div className="flex flex-wrap gap-2">
            {exploredIdeas.slice(-6).map((idea, index) => (
              <span key={`${idea.label}-${index}`} className="rounded-full bg-card px-3 py-2 text-sm text-foreground shadow-sm">
                {idea.emoji} {idea.label}
              </span>
            ))}
          </div>
        </div>
      ) : null}

      {selected ? (
        <div className="rounded-3xl border border-border bg-card p-5 text-center shadow-sm" aria-live="polite">
          <div className="mb-2 text-4xl" aria-hidden="true">{selected.emoji}</div>
          <p className="font-semibold text-foreground">{selected.label}</p>
          <p className="mt-2 text-sm text-muted-foreground">That's an idea we can add. You can change it any time.</p>
          <div className="mt-5 flex flex-col gap-3 sm:flex-row">
            <button
              type="button"
              onClick={() => setSelected(null)}
              className="touch-target flex-1 rounded-2xl border border-border px-4 py-3 text-sm font-semibold text-foreground hover:bg-muted"
            >
              Explore another idea
            </button>
            <button
              type="button"
              data-testid="play-continue"
              onClick={continuePlay}
              className="touch-target flex-1 rounded-2xl bg-primary px-4 py-3 text-sm font-bold text-primary-foreground"
            >
              {isLast ? "Finish play idea" : "Continue play"}
            </button>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {step.choices.map((choice) => (
            <button
              key={choice.label}
              data-testid="play-choice-option"
              type="button"
              onClick={() => chooseIdea(choice)}
              className="touch-target flex min-h-20 items-center gap-3 rounded-2xl border-2 border-border bg-card p-4 text-left transition-colors hover:border-primary hover:bg-primary/5"
            >
              <span aria-hidden="true" className="grid h-12 w-12 shrink-0 place-items-center rounded-xl bg-muted text-3xl">{choice.emoji}</span>
              <span className="text-sm font-semibold text-foreground">{choice.label}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
