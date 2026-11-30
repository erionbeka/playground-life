import { useMemo, useRef, useState } from "react";
import { motion, useReducedMotion } from "framer-motion";
import type { GameConfig } from "@/data/games";
import { useLanguage } from "@/context/LanguageContext";
import { useSensory } from "@/lib/sensory";
import { speak } from "@/lib/speech";
import { createSessionRecorder } from "@/lib/gameAnalytics";
import { buildCompletionMetrics, withTrace } from "../gameCompletion";

interface Props {
  game: GameConfig;
  onInteraction: () => void;
  onComplete: (score: number, socialScore?: number, metrics?: import("../gameCompletion").GameCompletionMetrics) => void;
}

interface ActionDefinition {
  id: string;
  emoji: string;
  en: { label: string; instruction: string; model: string };
  sq: { label: string; instruction: string; model: string };
}

const ACTIONS: ActionDefinition[] = [
  {
    id: "wave",
    emoji: "👋",
    en: { label: "Wave hello", instruction: "Lift one hand and wave. A small finger wave is okay too.", model: "Grown-up: wave hello once, then give the child time." },
    sq: { label: "Përshëndet me dorë", instruction: "Ngrije njërën dorë dhe përshëndet. Mund të lëvizësh edhe vetëm gishtat.", model: "I rrituri: përshëndet një herë me dorë, pastaj jepi fëmijës kohë." },
  },
  {
    id: "clap",
    emoji: "👏",
    en: { label: "Clap or tap", instruction: "Clap your hands, or tap your hands on your lap or a table.", model: "Grown-up: clap or tap slowly, then pause." },
    sq: { label: "Duartrokit ose trokit", instruction: "Duartrokit, ose trokit me duar në prehër apo në tavolinë.", model: "I rrituri: duartrokit ose trokit ngadalë, pastaj ndalo." },
  },
  {
    id: "reach",
    emoji: "🙌",
    en: { label: "Reach up or forward", instruction: "Reach up, or reach forward while sitting. A small reach is enough.", model: "Grown-up: show a gentle reach up or forward." },
    sq: { label: "Zgjati duart lart ose përpara", instruction: "Zgjati duart lart ose përpara duke qëndruar ulur. Mjafton një lëvizje e vogël.", model: "I rrituri: trego një zgjatje të lehtë të duarve lart ose përpara." },
  },
  {
    id: "tap-knees",
    emoji: "👐",
    en: { label: "Tap knees or table", instruction: "Tap your knees, or tap a table in front of you.", model: "Grown-up: tap your knees or the table a few times." },
    sq: { label: "Trokit në gjunjë ose tavolinë", instruction: "Trokit në gjunjë, ose në tavolinën para teje.", model: "I rrituri: trokit disa herë në gjunjë ose në tavolinë." },
  },
  {
    id: "shoulders",
    emoji: "🙆",
    en: { label: "Touch shoulders or elbows", instruction: "Touch your shoulders, or touch your elbows if that feels easier.", model: "Grown-up: slowly touch your shoulders, then lower your arms." },
    sq: { label: "Prek shpatullat ose bërrylat", instruction: "Prek shpatullat, ose bërrylat nëse kjo është më e lehtë.", model: "I rrituri: prek ngadalë shpatullat dhe pastaj uli duart." },
  },
  {
    id: "open-close",
    emoji: "👐",
    en: { label: "Open and close hands", instruction: "Open your hands, then close them. Moving just your fingers is okay.", model: "Grown-up: open and close your hands slowly." },
    sq: { label: "Hapi dhe mbylli duart", instruction: "Hapi duart dhe pastaj mbylli. Mund të lëvizësh vetëm gishtat.", model: "I rrituri: hapi dhe mbylli duart ngadalë." },
  },
];

const DEMO_MOTION: Record<string, { rotate?: number[]; scale?: number[]; y?: number[]; x?: number[] }> = {
  wave: { rotate: [0, -12, 12, -12, 0] },
  clap: { scale: [1, 1.16, 0.92, 1.12, 1] },
  reach: { y: [0, -18, -18, 0] },
  "tap-knees": { y: [0, 10, 0, 10, 0] },
  shoulders: { x: [0, -8, 8, 0] },
  "open-close": { scale: [1, 1.18, 0.9, 1.18, 1] },
};

export default function ActionImitationActivity({ game, onInteraction, onComplete }: Props) {
  const { lang } = useLanguage();
  const { calmMode } = useSensory();
  const reducedMotion = useReducedMotion();
  const copy = lang === "sq"
    ? {
        title: "Aventurë me lëvizje",
        intro: "Zgjidh një lëvizje. Shiko shokun ta tregojë, kërkoji një të rrituri ta modelojë, pastaj vendos vetë nëse dëshiron ta provosh.",
        choose: "Zgjidh një lëvizje",
        buddy: "Shoku po ta tregon",
        grownUp: "Modeli i të rriturit",
        adultModel: "I rrituri: E modelova këtë lëvizje",
        modeled: "Modelimi u shënua",
        showAgain: "Ma trego përsëri",
        tried: "E provova",
        watch: "Dua vetëm ta shikoj",
        help: "Dua ndihmë",
        another: "Zgjidh një lëvizje tjetër",
        break: "Dua pushim",
        breakTitle: "Merr kohën tënde",
        breakText: "Mund të kthehesh kur të jesh gati, ose ta përfundosh aktivitetin.",
        resume: "Kthehu te lëvizjet",
        finish: "Përfundo",
        explored: "Lëvizjet e zgjedhura",
        none: "Ende nuk ke zgjedhur ndonjë lëvizje.",
        helpText: "Një i rritur mund të të ndihmojë, ose mund të zgjedhësh diçka tjetër.",
        noPressure: "Nuk ka nxitim. Të shikosh, të provosh, të kërkosh ndihmë ose të ndalosh janë të gjitha në rregull.",
        actionCount: "Lëvizje",
      }
    : {
        title: "Move & Copy Adventure",
        intro: "Choose a movement. Watch the buddy show it, ask a grown-up to model it, then decide whether you want to try.",
        choose: "Choose a movement",
        buddy: "Your buddy is showing you",
        grownUp: "Grown-up model",
        adultModel: "Grown-up: I modeled this movement",
        modeled: "Model noted",
        showAgain: "Show me again",
        tried: "I tried it",
        watch: "I just want to watch",
        help: "I want help",
        another: "Choose another movement",
        break: "I want a break",
        breakTitle: "Take your time",
        breakText: "You can come back when you are ready, or finish the activity.",
        resume: "Back to movements",
        finish: "Finish",
        explored: "Movements chosen",
        none: "No movement chosen yet.",
        helpText: "A grown-up can help, or you can choose something different.",
        noPressure: "There is no rush. Watching, trying, asking for help, or stopping are all okay.",
        actionCount: "movements",
      };

  const configuredIds = useMemo(() => {
    const value = game.config.actions;
    if (!Array.isArray(value)) return ACTIONS.map((action) => action.id);
    const valid = value.filter((entry): entry is string => typeof entry === "string" && ACTIONS.some((action) => action.id === entry));
    return valid.length > 0 ? valid : ACTIONS.map((action) => action.id);
  }, [game.config.actions]);
  const actions = useMemo(() => ACTIONS.filter((action) => configuredIds.includes(action.id)), [configuredIds]);
  const recorder = useMemo(() => createSessionRecorder(game.id), [game.id]);
  const [currentAction, setCurrentAction] = useState<ActionDefinition | null>(null);
  const [modelConfirmed, setModelConfirmed] = useState(false);
  const [demoKey, setDemoKey] = useState(0);
  const [chosenActions, setChosenActions] = useState<string[]>([]);
  const [helpVisible, setHelpVisible] = useState(false);
  const [onBreak, setOnBreak] = useState(false);
  const completedRef = useRef(false);

  const finish = () => {
    if (completedRef.current) return;
    completedRef.current = true;
    recorder.event("activity_finished", "Action modelling activity finished");
    const events = recorder.trace().events;
    const selected = events.filter((event) => event.type === "child_action_selected").length;
    const tried = events.filter((event) => event.type === "child_chose_try").length;
    const watched = events.filter((event) => event.type === "child_chose_watch").length;
    const helped = events.filter((event) => event.type === "child_requested_help").length;
    const modeled = events.filter((event) => event.type === "caregiver_model_confirmed").length;
    const metrics = buildCompletionMetrics({
      trials: 0,
      correctTrials: 0,
      errors: 0,
      masteryThreshold: 100,
      observations: [
        "This is an open-ended action-modelling activity; no scored imitation trials are collected.",
        "Actions selected in the app: " + selected + "; child-selected 'I tried it' responses: " + tried + "; watch-only choices: " + watched + "; help requests: " + helped + ".",
        "Caregiver-confirmed models: " + modeled + ". These are caregiver reports, not app-observed actions.",
        "The app does not observe physical movement. 'I tried it' is a child-selected response, not verified imitation.",
        "No movement quality, range of motion, strength, coordination, motor ability, or real-world transfer is assessed.",
      ],
    });
    onComplete(0, undefined, withTrace(recorder, metrics));
  };

  const chooseAction = (action: ActionDefinition) => {
    onInteraction();
    setCurrentAction(action);
    setModelConfirmed(false);
    setHelpVisible(false);
    setOnBreak(false);
    setDemoKey((value) => value + 1);
    setChosenActions((value) => value.includes(action.id) ? value : [...value, action.id]);
    recorder.mark();
    recorder.event("child_action_selected", action.id, { actionId: action.id });
    speak(lang === "sq" ? action.sq.label : action.en.label);
  };

  const replayDemo = () => {
    if (!currentAction) return;
    onInteraction();
    setDemoKey((value) => value + 1);
    recorder.event("child_requested_visual_model", currentAction.id, { actionId: currentAction.id });
    speak(lang === "sq" ? currentAction.sq.instruction : currentAction.en.instruction);
  };

  const confirmAdultModel = () => {
    if (!currentAction || modelConfirmed) return;
    setModelConfirmed(true);
    recorder.event("caregiver_model_confirmed", currentAction.id, { actionId: currentAction.id });
  };

  const childResponse = (response: "try" | "watch" | "help" | "another") => {
    if (!currentAction) return;
    onInteraction();
    if (response === "try") {
      recorder.event("child_chose_try", currentAction.id, { actionId: currentAction.id, caregiverModelConfirmed: modelConfirmed });
      setCurrentAction(null);
      setModelConfirmed(false);
      setHelpVisible(false);
      return;
    }
    if (response === "watch") {
      recorder.event("child_chose_watch", currentAction.id, { actionId: currentAction.id });
      setCurrentAction(null);
      setModelConfirmed(false);
      return;
    }
    if (response === "help") {
      recorder.event("child_requested_help", currentAction.id, { actionId: currentAction.id });
      setHelpVisible(true);
      return;
    }
    recorder.event("child_chose_another_action", currentAction.id, { actionId: currentAction.id });
    setCurrentAction(null);
    setModelConfirmed(false);
    setHelpVisible(false);
  };

  const takeBreak = () => {
    onInteraction();
    recorder.event("child_requested_break", currentAction?.id);
    setOnBreak(true);
  };

  const selectedAction = currentAction ? (lang === "sq" ? currentAction.sq : currentAction.en) : null;
  const motionTarget = currentAction ? DEMO_MOTION[currentAction.id] : undefined;

  return (
    <div className="mx-auto max-w-2xl" data-testid="action-imitation-activity">
      <header className="mb-4 rounded-3xl border border-border bg-gradient-to-br from-sky-100 via-violet-50 to-amber-50 p-5 text-center dark:from-sky-950/40 dark:via-violet-950/30 dark:to-amber-950/30">
        <div className="mb-2 text-5xl" aria-hidden="true">🎪</div>
        <h2 className="font-display text-2xl font-black text-foreground">{copy.title}</h2>
        <p className="mx-auto mt-2 max-w-xl text-sm leading-relaxed text-muted-foreground">{copy.intro}</p>
      </header>

      {onBreak ? (
        <section className="rounded-3xl border border-border bg-card p-6 text-center" data-testid="action-imitation-break">
          <div className="text-5xl" aria-hidden="true">🌿</div>
          <h3 className="mt-3 text-xl font-bold text-foreground">{copy.breakTitle}</h3>
          <p className="mt-2 text-sm text-muted-foreground">{copy.breakText}</p>
          <button type="button" onClick={() => setOnBreak(false)} className="touch-target mt-5 rounded-2xl bg-primary px-5 py-3 font-bold text-primary-foreground" data-testid="action-imitation-resume">{copy.resume}</button>
        </section>
      ) : currentAction && selectedAction ? (
        <section className="rounded-3xl border border-border bg-card p-5" data-testid="action-imitation-step">
          <div className="mb-4 flex items-center justify-between gap-3">
            <span className="text-xs font-black uppercase tracking-wider text-muted-foreground">{copy.buddy}</span>
            <span className="rounded-full bg-muted px-3 py-1 text-xs font-bold text-muted-foreground">{chosenActions.length} {copy.actionCount}</span>
          </div>
          <div className="flex flex-col items-center rounded-2xl bg-muted/50 p-5 text-center">
            <motion.div
              key={demoKey}
              aria-hidden="true"
              className="grid h-28 w-28 place-items-center rounded-full bg-background text-7xl shadow-sm"
              animate={calmMode || reducedMotion ? {} : motionTarget || {}}
              transition={{ duration: 0.75, ease: "easeInOut" }}
              data-testid="action-imitation-demo"
            >
              {currentAction.emoji}
            </motion.div>
            <h3 className="mt-4 text-xl font-black text-foreground">{selectedAction.label}</h3>
            <p className="mt-2 max-w-lg text-sm text-muted-foreground">{selectedAction.instruction}</p>
            <p className="mt-3 text-xs text-muted-foreground">{selectedAction.model}</p>
          </div>

          <div className="mt-4 flex flex-col gap-3 sm:flex-row">
            <button type="button" onClick={replayDemo} className="touch-target flex-1 rounded-2xl border-2 border-border px-4 py-3 text-sm font-bold text-foreground" data-testid="action-imitation-replay">{copy.showAgain}</button>
            <button type="button" onClick={confirmAdultModel} disabled={modelConfirmed} className="touch-target flex-1 rounded-2xl border-2 border-primary/40 bg-primary/5 px-4 py-3 text-sm font-bold text-primary disabled:opacity-50" data-testid="action-imitation-adult-model">{modelConfirmed ? copy.modeled : copy.adultModel}</button>
          </div>
          {helpVisible ? <p className="mt-3 rounded-xl bg-muted p-3 text-sm text-muted-foreground" role="status">{copy.helpText}</p> : null}
          <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
            <button type="button" onClick={() => childResponse("try")} className="touch-target rounded-2xl bg-primary px-4 py-4 text-base font-black text-primary-foreground" data-testid="action-imitation-tried">{copy.tried}</button>
            <button type="button" onClick={() => childResponse("watch")} className="touch-target rounded-2xl border-2 border-border bg-card px-4 py-4 text-base font-bold text-foreground" data-testid="action-imitation-watch">{copy.watch}</button>
            <button type="button" onClick={() => childResponse("help")} className="touch-target rounded-2xl border-2 border-border bg-card px-4 py-3 text-sm font-bold text-foreground" data-testid="action-imitation-help">{copy.help}</button>
            <button type="button" onClick={() => childResponse("another")} className="touch-target rounded-2xl border-2 border-border bg-card px-4 py-3 text-sm font-bold text-foreground" data-testid="action-imitation-another">{copy.another}</button>
          </div>
        </section>
      ) : (
        <section className="rounded-3xl border border-border bg-card p-5" data-testid="action-imitation-picker">
          <h3 className="mb-3 text-center text-lg font-black text-foreground">{copy.choose}</h3>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {actions.map((action) => {
              const label = lang === "sq" ? action.sq.label : action.en.label;
              return (
                <button key={action.id} type="button" onClick={() => chooseAction(action)} className="touch-target flex min-h-20 items-center gap-4 rounded-2xl border-2 border-border bg-card p-4 text-left transition-colors hover:border-primary hover:bg-primary/5" data-testid={"action-imitation-choice-" + action.id}>
                  <span aria-hidden="true" className="grid h-14 w-14 shrink-0 place-items-center rounded-xl bg-muted text-4xl">{action.emoji}</span>
                  <span className="text-base font-bold text-foreground">{label}</span>
                </button>
              );
            })}
          </div>
        </section>
      )}

      <section className="mt-4 rounded-2xl border border-border bg-muted/40 p-4">
        <h3 className="text-sm font-bold text-foreground">{copy.explored}</h3>
        <p className="mt-1 text-sm text-muted-foreground">{chosenActions.length ? chosenActions.map((id) => {
          const action = actions.find((entry) => entry.id === id);
          return action ? (lang === "sq" ? action.sq.label : action.en.label) : id;
        }).join(", ") : copy.none}</p>
      </section>

      <p className="mt-3 text-center text-xs text-muted-foreground">{copy.noPressure}</p>
      <div className="mt-4 flex flex-col gap-3 sm:flex-row">
        <button type="button" onClick={takeBreak} className="touch-target flex-1 rounded-2xl border-2 border-border px-4 py-3 text-sm font-bold text-foreground" data-testid="action-imitation-break-button">{copy.break}</button>
        <button type="button" onClick={finish} className="touch-target flex-1 rounded-2xl bg-primary px-4 py-3 text-sm font-black text-primary-foreground" data-testid="action-imitation-finish">{copy.finish}</button>
      </div>
    </div>
  );
}
