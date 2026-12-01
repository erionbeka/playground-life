import { useMemo, useRef, useState } from "react";
import type { GameConfig } from "@/data/games";
import { useLanguage } from "@/context/LanguageContext";
import { speak } from "@/lib/speech";
import LearningLabel from "../LearningLabel";
import { GameCompletionMetrics, withTrace } from "../gameCompletion";
import { createSessionRecorder } from "@/lib/gameAnalytics";

interface Props {
  game: GameConfig;
  onInteraction: () => void;
  onComplete: (score: number, socialScore?: number, metrics?: GameCompletionMetrics) => void;
}

export interface EchoicModel {
  label: string;
  say: string;
  emoji: string;
}

const FALLBACK_MODELS: EchoicModel[] = [
  { label: "ah", say: "ah", emoji: "👄" },
  { label: "mama", say: "mama", emoji: "👩" },
  { label: "ba", say: "ba", emoji: "🫧" },
  { label: "ball", say: "ball", emoji: "⚽" },
];

const COPY = {
  en: {
    title: "Sound explorer",
    intro: "Choose a sound to hear. You can try it, listen again, watch, ask a grown-up to model it, or finish whenever you like.",
    choose: "Choose a sound",
    replay: "Play the sound again",
    tried: "I tried it",
    watch: "I just want to listen",
    another: "Choose another sound",
    askAdult: "Ask a grown-up to model it",
    break: "I want a break",
    breakTitle: "Take your time",
    breakText: "You can come back when you are ready, or finish the activity.",
    resume: "Back to sounds",
    finish: "Finish",
    adultModel: "Grown-up: I modeled this sound",
    adultHeard: "Grown-up: I heard a sound attempt",
    modeled: "Model noted",
    heard: "Attempt noted",
    explored: "Sounds explored",
    none: "No sounds explored yet.",
    noPressure: "There is no need to speak. Listening, watching, trying, taking a break, or stopping are all okay.",
    selected: "Sound selected",
  },
  sq: {
    title: "Eksploro tingujt",
    intro: "Zgjidh një tingull për ta dëgjuar. Mund ta provosh, ta dëgjosh përsëri, vetëm ta shikosh, t'i kërkosh një të rrituri ta modelojë ose ta përfundosh kur të duash.",
    choose: "Zgjidh një tingull",
    replay: "Dëgjoje tingullin përsëri",
    tried: "E provova",
    watch: "Dua vetëm ta dëgjoj",
    another: "Zgjidh një tingull tjetër",
    askAdult: "Kërkoji një të rrituri ta modelojë",
    break: "Dua pushim",
    breakTitle: "Merr kohën tënde",
    breakText: "Mund të kthehesh kur të jesh gati, ose ta përfundosh aktivitetin.",
    resume: "Kthehu te tingujt",
    finish: "Përfundo",
    adultModel: "I rrituri: E modelova këtë tingull",
    adultHeard: "I rrituri: Dëgjova një përpjekje për tingullin",
    modeled: "Modelimi u shënua",
    heard: "Përpjekja u shënua",
    explored: "Tingujt e eksploruar",
    none: "Ende nuk është eksploruar asnjë tingull.",
    noPressure: "Nuk është e nevojshme të flasësh. Të dëgjosh, të shikosh, të provosh, të pushosh ose të ndalosh janë të gjitha në rregull.",
    selected: "Tingulli u zgjodh",
  },
} as const;

function readModels(game: GameConfig): EchoicModel[] {
  const authored = Array.isArray(game.config.models) ? (game.config.models as EchoicModel[]) : [];
  const valid = authored.filter((model) =>
    model
    && typeof model.label === "string"
    && model.label.trim().length > 0
    && typeof model.say === "string"
    && model.say.trim().length > 0
    && typeof model.emoji === "string"
    && model.emoji.trim().length > 0
  );
  return valid.length > 0 ? valid : FALLBACK_MODELS;
}

export default function EchoicEngine({ game, onInteraction, onComplete }: Props) {
  const { lang } = useLanguage();
  const copy = COPY[lang];
  const models = useMemo(() => readModels(game), [game]);
  const [selectedIndex, setSelectedIndex] = useState<number | null>(null);
  const [onBreak, setOnBreak] = useState(false);
  const [explored, setExplored] = useState<string[]>([]);
  const [modelConfirmed, setModelConfirmed] = useState(false);
  const [attemptHeard, setAttemptHeard] = useState(false);
  const completedRef = useRef(false);
  const recorder = useMemo(() => createSessionRecorder(game.id), [game.id]);
  const selectedModel = selectedIndex === null ? null : models[selectedIndex];

  const chooseModel = (index: number) => {
    if (completedRef.current) return;
    const model = models[index];
    if (!model) return;
    onInteraction();
    setSelectedIndex(index);
    setModelConfirmed(false);
    setAttemptHeard(false);
    setExplored((previous) => previous.includes(model.label) ? previous : [...previous, model.label]);
    recorder.mark();
    recorder.event("child_selected_sound", model.say, { modelIndex: index, modelLabel: model.label });
    speak(model.say);
  };

  const replayModel = () => {
    if (!selectedModel || completedRef.current) return;
    onInteraction();
    recorder.event("child_requested_sound_replay", selectedModel.say, { modelIndex: selectedIndex });
    speak(selectedModel.say);
  };

  const childResponse = (response: "try" | "listen" | "another") => {
    if (!selectedModel || completedRef.current) return;
    onInteraction();
    if (response === "try") {
      recorder.event("child_self_reported_try", selectedModel.say, { modelIndex: selectedIndex });
    } else if (response === "listen") {
      recorder.event("child_chose_listen_only", selectedModel.say, { modelIndex: selectedIndex });
    } else {
      recorder.event("child_chose_another_sound", selectedModel.say, { modelIndex: selectedIndex });
    }
    setSelectedIndex(null);
    setModelConfirmed(false);
    setAttemptHeard(false);
  };

  const requestAdultModel = () => {\n    if (!selectedModel || completedRef.current) return;\n    onInteraction();\n    recorder.event("child_requested_caregiver_model", selectedModel.say, { modelIndex: selectedIndex });\n  };\n\n  const confirmAdultModel = () => {
    if (!selectedModel || modelConfirmed || completedRef.current) return;
    recorder.event("caregiver_confirmed_sound_model", selectedModel.say, { modelIndex: selectedIndex });
    setModelConfirmed(true);
  };

  const confirmAttemptHeard = () => {
    if (!selectedModel || attemptHeard || completedRef.current) return;
    recorder.event("caregiver_reported_hearing_attempt", selectedModel.say, { modelIndex: selectedIndex });
    setAttemptHeard(true);
  };

  const takeBreak = () => {
    onInteraction();
    recorder.event("child_requested_break", selectedModel?.say);
    setOnBreak(true);
  };

  const finish = () => {
    if (completedRef.current) return;
    completedRef.current = true;
    recorder.event("activity_finished", "Sound exploration finished");
    const events = recorder.trace().events;
    const metrics: GameCompletionMetrics = {
      completedSuccessfully: true,
      trials: 0,
      correctTrials: 0,
      errors: 0,
      accuracy: 0,
      observations: [
        "Open-ended sound exploration; no scored vocal-imitation trials or mastery claims are made.",
        "Sound choices and child responses are self-reported in the interface, not observed speech.",
        "Caregiver model and heard-attempt events are caregiver reports, not microphone-verified speech.",
        "The app does not assess pronunciation, speech accuracy, spontaneous language, or communication ability.",
      ],
      attemptsBySkill: {
        sounds_selected: events.filter((event) => event.type === "child_selected_sound").length,
        child_self_reported_try: events.filter((event) => event.type === "child_self_reported_try").length,
        child_chose_listen_only: events.filter((event) => event.type === "child_chose_listen_only").length,
        caregiver_models_reported: events.filter((event) => event.type === "caregiver_confirmed_sound_model").length,
        caregiver_heard_attempts_reported: events.filter((event) => event.type === "caregiver_reported_hearing_attempt").length,
      },
    };
    onComplete(0, undefined, withTrace(recorder, metrics));
  };

  return (
    <div className="mx-auto max-w-xl" data-testid="echoic-engine" data-game-engine={game.engine}>
      <header className="mb-4 rounded-3xl border border-border bg-gradient-to-br from-sky-100 via-violet-50 to-amber-50 p-5 text-center dark:from-sky-950/40 dark:via-violet-950/30 dark:to-amber-950/30">
        <div className="mb-2 text-5xl" aria-hidden="true">🎙️</div>
        <h2 className="font-display text-2xl font-black text-foreground">{copy.title}</h2>
        <p className="mx-auto mt-2 max-w-lg text-sm leading-relaxed text-muted-foreground">{copy.intro}</p>
      </header>

      {onBreak ? (
        <section className="rounded-3xl border border-border bg-card p-6 text-center" data-testid="echoic-break">
          <div className="text-5xl" aria-hidden="true">🌿</div>
          <h3 className="mt-3 text-xl font-bold text-foreground">{copy.breakTitle}</h3>
          <p className="mt-2 text-sm text-muted-foreground">{copy.breakText}</p>
          <button type="button" onClick={() => setOnBreak(false)} className="touch-target mt-5 rounded-2xl bg-primary px-5 py-3 font-bold text-primary-foreground" data-testid="echoic-resume">{copy.resume}</button>
        </section>
      ) : selectedModel ? (
        <section className="rounded-3xl border border-border bg-card p-5 text-center" data-testid="echoic-selected-sound">
          <p className="text-xs font-black uppercase tracking-[0.16em] text-primary">{copy.selected}</p>
          <div className="my-4 rounded-2xl bg-muted/50 p-6">
            <p aria-hidden="true" className="text-6xl">{selectedModel.emoji}</p>
            <p className="mt-3 font-display text-3xl font-bold text-foreground">“{selectedModel.say}”</p>
            <button type="button" onClick={replayModel} className="touch-target mt-4 rounded-full border-2 border-primary/40 bg-primary/5 px-5 py-3 text-sm font-bold text-primary" data-testid="echoic-hear-model">{copy.replay}</button>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <button type="button" onClick={() => childResponse("try")} className="touch-target rounded-2xl bg-primary px-5 py-4 text-base font-black text-primary-foreground" data-testid="echoic-tried">{copy.tried}</button>
            <button type="button" onClick={() => childResponse("listen")} className="touch-target rounded-2xl border-2 border-border bg-card px-5 py-4 text-base font-bold text-foreground" data-testid="echoic-listen-only">{copy.watch}</button>
            <button type="button" onClick={() => childResponse("another")} className="touch-target rounded-2xl border-2 border-border bg-card px-4 py-3 text-sm font-bold text-foreground" data-testid="echoic-another">{copy.another}</button>\n            <button type="button" onClick={requestAdultModel} className="touch-target rounded-2xl border-2 border-border bg-card px-4 py-3 text-sm font-bold text-foreground" data-testid="echoic-ask-adult">{copy.askAdult}</button>
          </div>
          <div className="mt-4 rounded-2xl border border-dashed border-border p-4 text-left">
            <p className="text-xs font-bold uppercase tracking-wide text-muted-foreground">{lang === "sq" ? "Opsionale për të rriturin" : "Optional for a grown-up"}</p>
            <div className="mt-3 grid gap-2 sm:grid-cols-2">
              <button type="button" onClick={confirmAdultModel} disabled={modelConfirmed} className="touch-target rounded-xl border border-border px-3 py-3 text-sm font-semibold text-foreground disabled:opacity-60" data-testid="echoic-adult-model">{modelConfirmed ? copy.modeled : copy.adultModel}</button>
              <button type="button" onClick={confirmAttemptHeard} disabled={attemptHeard} className="touch-target rounded-xl border border-border px-3 py-3 text-sm font-semibold text-foreground disabled:opacity-60" data-testid="echoic-adult-heard">{attemptHeard ? copy.heard : copy.adultHeard}</button>
            </div>
          </div>
        </section>
      ) : (
        <section className="rounded-3xl border border-border bg-card p-5" data-testid="echoic-sound-picker">
          <h3 className="mb-3 text-center text-lg font-black text-foreground">{copy.choose}</h3>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {models.map((model, index) => (
              <button key={index} type="button" onClick={() => chooseModel(index)} aria-label={`${copy.choose}: ${model.label}`} className="touch-target flex min-h-28 flex-col items-center justify-center gap-2 rounded-2xl border-2 border-border bg-card p-4 text-center hover:border-primary" data-testid={`echoic-choice-${index}`}>
                <span aria-hidden="true" className="text-4xl">{model.emoji}</span>
                <span className="text-base font-bold text-foreground">{model.label}</span>
              </button>
            ))}
          </div>
        </section>
      )}

      <section className="mt-4 rounded-2xl border border-border bg-muted/40 p-4">
        <h3 className="text-sm font-bold text-foreground">{copy.explored}</h3>
        <p className="mt-1 text-sm text-muted-foreground">{explored.length ? explored.join(", ") : copy.none}</p>
      </section>
      <p className="mt-3 text-center text-xs text-muted-foreground">{copy.noPressure}</p>
      <div className="mt-4 flex flex-col gap-3 sm:flex-row">
        <button type="button" onClick={takeBreak} className="touch-target flex-1 rounded-2xl border-2 border-border px-4 py-3 text-sm font-bold text-foreground" data-testid="echoic-break-button">{copy.break}</button>
        <button type="button" onClick={finish} className="touch-target flex-1 rounded-2xl bg-primary px-4 py-3 text-sm font-black text-primary-foreground" data-testid="echoic-finish">{copy.finish}</button>
      </div>
      <LearningLabel game={game} />
    </div>
  );
}
