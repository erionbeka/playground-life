import { useMemo, useRef, useState } from "react";
import { GameConfig } from "@/data/games";
import { getAdaptiveGameConfig } from "@/lib/gameProgression";
import LearningLabel from "../LearningLabel";
import { GameCompletionMetrics, withTrace } from "../gameCompletion";
import { createSessionRecorder } from "@/lib/gameAnalytics";
import { useLanguage } from "@/context/LanguageContext";

interface Props {
  game: GameConfig;
  onInteraction: () => void;
  onComplete: (score: number, socialScore?: number, metrics?: GameCompletionMetrics) => void;
}

type StageKind = "first" | "then" | "body" | "strategy";

interface RegOption {
  label: string;
  emoji: string;
}

interface RegulationStage {
  kind: StageKind;
  heading: string;
  options: RegOption[];
}

const REGULATION_PLANS: Record<string, { stages: RegulationStage[] }> = {
  "first-then": {
    stages: [
      {
        kind: "first",
        heading: "First, choose what you want to do. Any choice works.",
        options: [
          { label: "Eat a snack", emoji: "🍎" },
          { label: "Play with a toy", emoji: "🧸" },
          { label: "Read a book", emoji: "📖" },
          { label: "Move around", emoji: "🏃" },
          { label: "Do a puzzle", emoji: "🧩" },
        ],
      },
      {
        kind: "then",
        heading: "Then, choose what you would like to do next. Any choice is okay.",
        options: [
          { label: "Short play break", emoji: "🎮" },
          { label: "Snuggle time", emoji: "🤗" },
          { label: "Music time", emoji: "🎵" },
          { label: "Outside time", emoji: "🌳" },
          { label: "Choose another activity", emoji: "✨" },
        ],
      },
    ],
  },
  "getting-ready": {
    stages: [
      {
        kind: "first",
        heading: "First, choose what you will do to get ready. Any choice works.",
        options: [
          { label: "Brush my teeth", emoji: "🪥" },
          { label: "Get dressed", emoji: "👕" },
          { label: "Put on my shoes", emoji: "👟" },
          { label: "Pack my bag", emoji: "🎒" },
          { label: "Wash my hands", emoji: "🧼" },
        ],
      },
      {
        kind: "then",
        heading: "Then choose what you would like to do next. Any choice is okay.",
        options: [
          { label: "A game together", emoji: "🎲" },
          { label: "A book with a grown-up", emoji: "📖" },
          { label: "Keep playing", emoji: "🧸" },
          { label: "Choose something else", emoji: "✨" },
        ],
      },
    ],
  },
  "body-check": {
    stages: [
      {
        kind: "body",
        heading: "How does your body feel right now? Any answer is right for you.",
        options: [
          { label: "Calm", emoji: "🌿" },
          { label: "Happy", emoji: "😊" },
          { label: "Wiggly", emoji: "🌀" },
          { label: "Tired", emoji: "😴" },
          { label: "Hungry", emoji: "🧀" },
          { label: "Big feelings", emoji: "🌋" },
        ],
      },
    ],
  },
  "calm-strategy": {
    stages: [
      {
        kind: "body",
        heading: "How does your body feel? Any answer is right for you.",
        options: [
          { label: "Wound up", emoji: "🌀" },
          { label: "Already calm", emoji: "🌿" },
          { label: "Tired", emoji: "😴" },
          { label: "Uncomfortable", emoji: "🙁" },
          { label: "Not sure yet", emoji: "🤔" },
        ],
      },
      {
        kind: "strategy",
        heading: "Now choose a way to feel steady. They are all good ways.",
        options: [
          { label: "Take a breath", emoji: "🌬️" },
          { label: "Get some water", emoji: "💧" },
          { label: "Move my body", emoji: "🏃" },
          { label: "Quiet time", emoji: "🔇" },
          { label: "Ask an adult", emoji: "🧑" },
          { label: "Take a break", emoji: "⏸️" },
        ],
      },
    ],
  },
  break: {
    stages: [
      {
        kind: "strategy",
        heading: "How could you ask for a break? Any way is a good way.",
        options: [
          { label: "Raise my hand", emoji: "🙋" },
          { label: 'Say "take a break"', emoji: "🗣️" },
          { label: "Point to a break card", emoji: "🃏" },
          { label: "Use a sign or symbol", emoji: "👌" },
          { label: "Ask a grown-up", emoji: "🧑" },
        ],
      },
      {
        kind: "strategy",
        heading: "While you take a break, what helps you settle? Any of these is fine.",
        options: [
          { label: "Calm breathing", emoji: "🌬️" },
          { label: "A quiet spot", emoji: "🔇" },
          { label: "Some water", emoji: "💧" },
          { label: "Squeeze a soft toy", emoji: "🧸" },
          { label: "Look at my calm book", emoji: "📖" },
        ],
      },
    ],
  },
  default: {
    stages: [
      {
        kind: "strategy",
        heading: "Pick a way to settle. Any of these is a good way.",
        options: [
          { label: "Take a breath", emoji: "🌬️" },
          { label: "Get some water", emoji: "💧" },
          { label: "Move my body", emoji: "🏃" },
          { label: "Quiet time", emoji: "🔇" },
          { label: "Ask an adult", emoji: "🧑" },
          { label: "Take a break", emoji: "⏸️" },
        ],
      },
    ],
  },
};

const REGULATION_COPY_SQ: Record<string, string> = {
  "First, choose what you want to do. Any choice works.": "Së pari, zgjidh çfarë dëshiron të bësh. Çdo zgjedhje është në rregull.",
  "Then, choose what you would like to do next. Any choice is okay.": "Pastaj zgjidh çfarë dëshiron të bësh. Çdo zgjedhje është në rregull.",
  "Then choose what you would like to do next. Any choice is okay.": "Pastaj zgjidh çfarë dëshiron të bësh. Çdo zgjedhje është në rregull.",
  "First, choose what you will do to get ready. Any choice works.": "Së pari, zgjidh çfarë do të bësh për t'u përgatitur. Çdo zgjedhje është në rregull.",
  "How does your body feel right now? Any answer is right for you.": "Si ndihet trupi yt tani? Çdo përgjigje është në rregull.",
  "How does your body feel? Any answer is right for you.": "Si ndihet trupi yt? Çdo përgjigje është në rregull.",
  "Now choose a way to feel steady. They are all good ways.": "Tani zgjidh një mënyrë që të ndihmon të ndihesh rehat. Të gjitha janë në rregull.",
  "How could you ask for a break? Any way is a good way.": "Si mund të kërkosh pushim? Çdo mënyrë është e mirë.",
  "While you take a break, what helps you settle? Any of these is fine.": "Gjatë pushimit, çfarë të ndihmon? Secila nga këto është në rregull.",
  "Pick a way to settle. Any of these is a good way.": "Zgjidh një mënyrë që të ndihmon. Secila nga këto është në rregull.",
  "Eat a snack": "Ha një mesvakt",
  "Play with a toy": "Luaj me një lodër",
  "Read a book": "Lexo një libër",
  "Move around": "Lëviz pak",
  "Do a puzzle": "Bëj një puzzle",
  "Short play break": "Pushim i shkurtër për lojë",
  "Snuggle time": "Kohë për përqafim",
  "Music time": "Kohë për muzikë",
  "Outside time": "Kohë jashtë",
  "Choose another activity": "Zgjidh një aktivitet tjetër",
  "Brush my teeth": "Laj dhëmbët",
  "Get dressed": "Vishu",
  "Put on my shoes": "Vish këpucët",
  "Pack my bag": "Përgatit çantën",
  "Wash my hands": "Laj duart",
  "A game together": "Një lojë së bashku",
  "A book with a grown-up": "Një libër me një të rritur",
  "Keep playing": "Vazhdo lojën",
  "Choose something else": "Zgjidh diçka tjetër",
  "Calm": "I/e qetë",
  "Happy": "I/e lumtur",
  "Wiggly": "Plot energji",
  "Tired": "I/e lodhur",
  "Hungry": "I/e uritur",
  "Big feelings": "Ndjenja të forta",
  "Wound up": "I/e tensionuar",
  "Already calm": "Tashmë i/e qetë",
  "Uncomfortable": "Nuk ndihem rehat",
  "Not sure yet": "Nuk jam ende i/e sigurt",
  "Take a breath": "Merr frymë",
  "Get some water": "Pi pak ujë",
  "Move my body": "Lëviz trupin",
  "Quiet time": "Kohë e qetë",
  "Ask an adult": "Kërko ndihmë nga një i rritur",
  "Take a break": "Bëj pushim",
  "Raise my hand": "Ngrije dorën",
  "Say \"take a break\"": "Thuaj \"dua pushim\"",
  "Point to a break card": "Trego kartën e pushimit",
  "Use a sign or symbol": "Përdor një shenjë ose simbol",
  "Ask a grown-up": "Kërko ndihmë nga një i rritur",
  "Calm breathing": "Frymëmarrje e qetë",
  "A quiet spot": "Një vend i qetë",
  "Some water": "Pak ujë",
  "Squeeze a soft toy": "Shtrëngo një lodër të butë",
  "Look at my calm book": "Shiko librin tim të qetësisë"
};
function regulationText(value: string, lang: "en" | "sq"): string {
  return lang === "sq" ? REGULATION_COPY_SQ[value] || value : value;
}

function planFor(game: GameConfig) {
  return REGULATION_PLANS[String(game.config.theme || "default")] || REGULATION_PLANS.default;
}

export default function RegulationEngine({ game, onInteraction, onComplete }: Props) {
  const { supportLevel } = getAdaptiveGameConfig(game);
  const { lang } = useLanguage();
  const plan = useMemo(() => planFor(game), [game]);
  const stages = plan.stages;

  const optionLimit = supportLevel === "high" ? 2 : supportLevel === "moderate" ? 3 : 4;

  const [stageIndex, setStageIndex] = useState(0);
  const [choices, setChoices] = useState<string[]>([]);
  const [done, setDone] = useState(false);
  const [feedback, setFeedback] = useState(stages[0]?.heading || "");
  const completedRef = useRef(false);
  const rec = useMemo(() => createSessionRecorder(game.id), [game.id]);

  const stage = done ? null : stages[Math.min(stageIndex, stages.length - 1)];
  const options = stage ? stage.options.slice(0, optionLimit) : [];

  const finish = (safeExit: boolean, selectedChoices = choices) => {
    if (completedRef.current) return;
    completedRef.current = true;
    rec.event(safeExit ? "child_requested_stop" : "activity_finished", safeExit ? "The child chose to stop" : "The child finished exploring the plan");
    const metrics: GameCompletionMetrics = withTrace(rec, {
      completedSuccessfully: false,
      trials: 0,
      correctTrials: 0,
      errors: 0,
      accuracy: 0,
      observations: [
        `The child selected ${selectedChoices.length} option(s) in a self-directed regulation activity.`,
        "Selections are child-reported choices only. The app did not observe the child's body state, whether a strategy was used, or whether it changed how the child felt.",
        "No regulation, interoception, executive-function, calmness, or mastery score is assigned.",
        safeExit ? "The child chose to stop; stopping is a valid outcome." : "The child chose to finish exploring; this does not imply a regulation goal was achieved.",
      ],
    });
    onComplete(0, undefined, metrics);
  };

  const handleOption = (option: RegOption) => {
    if (done || completedRef.current || !stage) return;
    onInteraction();
    const nextChoices = [...choices, `[${stage.kind}] ${option.label}`];
    rec.event("child_selected_regulation_option", option.label, { stage: stage.kind, stageIndex });
    setChoices(nextChoices);
    const nextStage = stageIndex + 1;
    if (nextStage >= stages.length) {
      setDone(true);
      setFeedback(lang === "sq" ? "Zgjodhe si dëshiron të vazhdosh. Mund të ndalesh kur të duash." : "You chose how you want to continue. You can stop whenever you like.");
      finish(false, nextChoices);
    } else {
      setStageIndex(nextStage);
      setFeedback(stages[nextStage].heading);
    }
  };

  const handleStop = () => {
    if (done || completedRef.current) return;
    onInteraction();
    setDone(true);
    setFeedback(lang === "sq" ? "Është gjithmonë në rregull të ndalesh." : "Stopping is always okay.");
    finish(true);
  };

  return (
    <div className="mx-auto max-w-lg">
      <LearningLabel game={game} />
      <div className="mb-4 rounded-2xl bg-muted/70 p-4 text-center">
        <div className="mb-3 flex items-center justify-between">
          <span className="text-xs font-black uppercase tracking-[0.2em] text-primary">{lang === "sq" ? "Plani im, zgjedhja ime" : "My plan, my choice"}</span>
        </div>
        <p className="mt-1 text-sm font-semibold text-foreground">{regulationText(feedback, lang)}</p>
        <p className="mt-2 text-xs text-muted-foreground">
          {done ? (lang === "sq" ? "Mund të vazhdosh kur të jesh gati." : "You can continue when you are ready.") : (lang === "sq" ? `Hapi ${stageIndex + 1} nga ${stages.length}` : `Step ${stageIndex + 1} of ${stages.length}`)}
        </p>
      </div>

      {stage ? (
        <div className="grid grid-cols-2 gap-3">
          {options.map((option) => (
            <button
              key={option.label}
              type="button"
              onClick={() => handleOption(option)}
              aria-label={`${regulationText(option.label, lang)} ${lang === "sq" ? "zgjedhje" : "option"}`}
              className="touch-target flex min-h-24 flex-col items-center justify-center gap-1 rounded-2xl border-2 border-primary bg-card p-3 text-center shadow-lg transition hover:border-secondary"
            >
              <span aria-hidden="true" className="text-4xl">{option.emoji}</span>
              <span className="text-sm font-black uppercase tracking-wide text-foreground">{regulationText(option.label, lang)}</span>
            </button>
          ))}
        </div>
      ) : (
        <p className="rounded-2xl border-2 border-secondary bg-secondary/20 p-6 text-center text-2xl">💛</p>
      )}

      <div className="mt-4 flex justify-center gap-2">
        <button
          type="button"
          onClick={handleStop}
          aria-label={lang === "sq" ? "Dua të ndalem" : "I need to stop"}
          className="rounded-full border border-border bg-card px-4 py-2 text-xs font-semibold text-muted-foreground transition hover:border-primary hover:text-foreground"
        >
          {lang === "sq" ? "🛑 Dua të ndalem" : "🛑 I need to stop"}
        </button>
      </div>
    </div>
  );
}