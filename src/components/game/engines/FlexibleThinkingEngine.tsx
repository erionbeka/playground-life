import { useMemo, useRef, useState } from "react";
import { GameConfig } from "@/data/games";
import { useLanguage } from "@/context/LanguageContext";
import TokenStrip from "../TokenStrip";
import LearningLabel from "../LearningLabel";
import RoundProgress from "../RoundProgress";
import { GameCompletionMetrics, withTrace } from "../gameCompletion";
import { createSessionRecorder } from "@/lib/gameAnalytics";

interface Props {
  game: GameConfig;
  onInteraction: () => void;
  onComplete: (score: number, socialScore?: number, metrics?: GameCompletionMetrics) => void;
}

type EntitledAction = "give space" | "ask an adult" | "say no" | "take a break" | "use aac" | "gesture";

interface FlexScenario {
  context: string;
  options: EntitledAction[];
}

interface EntitledOption {
  label: string;
  emoji: string;
}

const ENTITLED_OPTIONS: Record<EntitledAction, EntitledOption> = {
  "give space": { label: "Give it some space", emoji: "🫂" },
  "ask an adult": { label: "Ask an adult", emoji: "🧑" },
  "say no": { label: "Say no thank you", emoji: "🙅" },
  "take a break": { label: "Take a break", emoji: "⏸️" },
  "use aac": { label: "Use my AAC to ask", emoji: "🗣️" },
  gesture: { label: "Use a gesture", emoji: "👋" },
};

const SCENARIO_PACKS: Record<string, FlexScenario[]> = {
  "plan-b": [
    { context: "Our plan was to build with the blocks, then the blocks were picked up.", options: ["ask an adult", "give space", "take a break", "use aac"] },
    { context: "Our plan was to cut with scissors, then the scissors were not there.", options: ["say no", "ask an adult", "gesture", "give space"] },
  ],
  change: [
    { context: "Our plan was to have a snack outside, then the rain came.", options: ["take a break", "ask an adult", "use aac", "say no"] },
    { context: "Our plan was to be first in line, then someone else was first.", options: ["give space", "ask an adult", "gesture", "take a break"] },
  ],
  "new-way": [
    { context: "Our plan was to color with crayons, then the crayons were gone.", options: ["use aac", "ask an adult", "say no", "give space"] },
    { context: "Our plan was to ride the swing, then the swings were busy.", options: ["take a break", "gesture", "ask an adult", "say no"] },
  ],
  "when-change": [
    { context: "Our plan was to watch the red train, then the blue train came.", options: ["give space", "use aac", "ask an adult", "take a break"] },
    { context: "Our plan was to make a sandcastle, then the sandbox closed.", options: ["say no", "ask an adult", "gesture", "give space"] },
  ],
  "different-way": [
    { context: "Our plan was to walk to the library, then it started to pour.", options: ["take a break", "ask an adult", "say no", "use aac"] },
    { context: "Our plan was to draw with chalk, then the chalk box was empty.", options: ["gesture", "ask an adult", "give space", "take a break"] },
  ],
  default: [
    { context: "Our plan was to play with a friend, then the friend had to go.", options: ["give space", "ask an adult", "take a break", "say no"] },
  ],
};

const SQ: Record<string, string> = {
  "When plans change": "Kur planet ndryshojne",
  "Plans can change. Choose any option that feels useful to you.": "Planet mund te ndryshojne. Zgjidh cilendo mundesi qe te duket e dobishme.",
  "Choose an option, or change your choice before continuing.": "Zgjidh nje mundesi ose ndryshoje zgjedhjen para se te vazhdosh.",
  "Continue": "Vazhdo",
  "Finish activity": "Perfundo lojen",
  "Stop for now": "Ndalu per tani",
  "You chose to stop. That is okay.": "Zgjodhe te ndalesh. Kjo eshte ne rregull.",
  "You explored the available options.": "Eksplorove mundesite e ofruara.",
  "No option is a test or a wrong answer.": "Asnje mundesi nuk eshte test apo pergjigje e gabuar.",
  "Give it some space": "Leri pak hapesire",
  "Ask an adult": "Kerko ndihme nga nje i rritur",
  "Say no thank you": "Thuaj jo, faleminderit",
  "Take a break": "Bej nje pushim",
  "Use my AAC to ask": "Perdor AAC per te kerkuar",
  "Use a gesture": "Perdor nje gjest",
  "Our plan was to build with the blocks, then the blocks were picked up.": "Plani ishte te ndertonim me kuba, por kubat u mblodhen.",
  "Our plan was to cut with scissors, then the scissors were not there.": "Plani ishte te prisnim me gershere, por gersheret nuk ishin aty.",
  "Our plan was to have a snack outside, then the rain came.": "Plani ishte te hanim dicka jashte, por filloi shiu.",
  "Our plan was to be first in line, then someone else was first.": "Plani ishte te ishim te paret ne radhe, por dikush tjeter doli i pari.",
  "Our plan was to color with crayons, then the crayons were gone.": "Plani ishte te ngjyrosnim me lapsa, por lapsat nuk ishin me aty.",
  "Our plan was to ride the swing, then the swings were busy.": "Plani ishte te luhateshim, por luhatjet ishin te zena.",
  "Our plan was to watch the red train, then the blue train came.": "Plani ishte te shikonim trenin e kuq, por erdhi treni blu.",
  "Our plan was to make a sandcastle, then the sandbox closed.": "Plani ishte te benim nje keshtjelle rere, por kendit te reres iu mbyll dera.",
  "Our plan was to walk to the library, then it started to pour.": "Plani ishte te ecnim deri te biblioteka, por filloi rrebesh.",
  "Our plan was to draw with chalk, then the chalk box was empty.": "Plani ishte te vizatonim me shkumesa, por kutia ishte bosh.",
  "Our plan was to play with a friend, then the friend had to go.": "Plani ishte te luanim me nje shok, por atij iu desh te largohej.",
  "Plans can change, and you explored an option.": "Planet mund te ndryshojne dhe ti eksplorove nje mundesi.",
};

function translate(value: string, lang: "en" | "sq") {
  return lang === "sq" ? SQ[value] || value : value;
}

function scenariosFor(game: GameConfig) {
  const steps = Math.max(1, Number(game.config.scenarioCount) || 2);
  const pool = SCENARIO_PACKS[String(game.config.theme || "default")] || SCENARIO_PACKS.default;
  return pool.slice(0, steps);
}

export default function FlexibleThinkingEngine({ game, onInteraction, onComplete }: Props) {
  const { lang } = useLanguage();
  const scenarios = useMemo(() => scenariosFor(game), [game]);
  const [scenarioIndex, setScenarioIndex] = useState(0);
  const [selected, setSelected] = useState<EntitledAction | null>(null);
  const [finalChoices, setFinalChoices] = useState<EntitledAction[]>([]);
  const [done, setDone] = useState(false);
  const completedRef = useRef(false);
  const rec = useMemo(() => createSessionRecorder(game.id), [game.id]);
  const scenario = done ? null : scenarios[scenarioIndex];

  const finish = (stopped: boolean, choices: EntitledAction[]) => {
    if (completedRef.current) return;
    completedRef.current = true;
    rec.event(stopped ? "child_requested_stop" : "flexible_activity_finished", stopped ? "The child chose to stop" : "The child chose to finish", {
      completedScenarios: choices.length,
      selectedOptions: choices,
    });
    const metrics: GameCompletionMetrics = withTrace(rec, {
      completedSuccessfully: !stopped,
      trials: 0,
      correctTrials: 0,
      errors: 0,
      accuracy: 0,
      observations: [
        `The child explored ${choices.length} of ${scenarios.length} changed-plan scenarios.`,
        `Final child-selected options: ${choices.join(", ") || "none"}.`,
        "Every option was accepted as a possible choice. No flexibility, coping, or self-advocacy ability was scored or inferred.",
        stopped ? "The child chose to stop; stopping is a valid outcome." : "The child chose when to finish.",
      ],
    });
    onComplete(0, undefined, metrics);
  };

  const choose = (action: EntitledAction) => {
    if (done || !scenario) return;
    onInteraction();
    if (selected !== action) {
      rec.event(selected ? "flexible_choice_revised" : "flexible_choice_selected", action, {
        scenarioIndex,
        previousChoice: selected,
        selectedChoice: action,
      });
      setSelected(action);
    }
  };

  const continueScenario = () => {
    if (!selected || !scenario || done) return;
    onInteraction();
    const nextChoices = [...finalChoices, selected];
    rec.event("flexible_scenario_choice_finalized", selected, { scenarioIndex });
    setFinalChoices(nextChoices);
    setSelected(null);
    if (scenarioIndex + 1 >= scenarios.length) {
      setDone(true);
      finish(false, nextChoices);
    } else {
      setScenarioIndex((value) => value + 1);
    }
  };

  const stop = () => {
    if (done) return;
    onInteraction();
    setDone(true);
    finish(true, finalChoices);
  };

  return (
    <div className="mx-auto max-w-lg">
      <LearningLabel game={game} />
      <div className="mb-4 rounded-2xl bg-muted/70 p-4 text-center">
        <div className="mb-3 flex items-center justify-between">
          <span className="text-xs font-black uppercase tracking-[0.2em] text-primary">{translate("When plans change", lang)}</span>
          <TokenStrip earned={scenarioIndex} total={scenarios.length} token="🔀" />
        </div>
        <p className="mt-1 text-sm font-semibold text-foreground">
          {scenario ? translate(scenario.context, lang) : translate("You explored the available options.", lang)}
        </p>
        <p className="mt-2 text-xs text-muted-foreground">
          {scenario ? translate("Choose an option, or change your choice before continuing.", lang) : translate("No option is a test or a wrong answer.", lang)}
        </p>
        {scenario && <div className="mt-2"><RoundProgress current={scenarioIndex} total={scenarios.length} /></div>}
      </div>

      {scenario ? (
        <>
          <div className="grid grid-cols-2 gap-3">
            {scenario.options.map((action) => {
              const option = ENTITLED_OPTIONS[action];
              const label = translate(option.label, lang);
              return (
                <button
                  key={action}
                  type="button"
                  aria-label={label}
                  aria-pressed={selected === action}
                  onClick={() => choose(action)}
                  className={`touch-target flex min-h-24 flex-col items-center justify-center gap-1 rounded-2xl border-2 bg-card p-3 text-center shadow-sm transition ${selected === action ? "border-primary ring-2 ring-primary/30" : "border-border hover:border-primary"}`}
                >
                  <span aria-hidden="true" className="text-4xl">{option.emoji}</span>
                  <span className="text-sm font-semibold text-foreground">{label}</span>
                </button>
              );
            })}
          </div>
          <div className="mt-4 flex flex-wrap justify-center gap-3">
            <button type="button" disabled={!selected} onClick={continueScenario} className="touch-target rounded-2xl bg-primary px-5 py-3 text-sm font-bold text-primary-foreground disabled:opacity-40">
              {translate(scenarioIndex + 1 === scenarios.length ? "Finish activity" : "Continue", lang)}
            </button>
            <button type="button" onClick={stop} className="touch-target rounded-2xl border border-border bg-card px-5 py-3 text-sm font-semibold text-muted-foreground">
              {translate("Stop for now", lang)}
            </button>
          </div>
        </>
      ) : (
        <div className="rounded-2xl border border-border bg-card p-6 text-center text-lg font-semibold">
          {translate("No option is a test or a wrong answer.", lang)}
        </div>
      )}
    </div>
  );
}
