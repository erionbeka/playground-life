import { useEffect, useMemo, useRef, useState } from "react";
import { motion } from "framer-motion";
import type { GameConfig } from "@/data/games";
import { useLanguage } from "@/context/LanguageContext";
import { useSensory } from "@/lib/sensory";
import { speak } from "@/lib/speech";
import { createSessionRecorder } from "@/lib/gameAnalytics";
import { withTrace } from "../gameCompletion";
import type { GameCompletionMetrics } from "../gameCompletion";

interface Props {
  game: GameConfig;
  onInteraction: () => void;
  onComplete: (score: number, socialScore?: number, metrics?: GameCompletionMetrics) => void;
}

type Phase = "prepare" | "rhythm" | "switch" | "finish";

const COPY = {
  en: {
    title: "Swing Together",
    intro: "Take turns choosing how the swing moves. You are in charge of your own pace.",
    prepare: "Before we begin, choose what feels right.",
    watch: "Watch the gentle rhythm",
    slow: "A slow, gentle sway",
    steady: "A steady back-and-forth",
    still: "Keep the swing still",
    ready: "I'm ready",
    rhythm: "Choose what happens next.",
    push: "Ask for one gentle push",
    count: "Count the rhythm together",
    more: "Keep the same rhythm",
    pause: "Pause the swing",
    stop: "Stop and get off",
    paused: "The swing is paused. You can choose what happens next.",
    continue: "Continue gently",
    switch: "Would you like to swap turns?",
    swap: "Let my friend have a turn",
    stay: "I'd like another turn",
    finish: "Finish for now",
    done: "You chose how the swing time went. All done.",
    calm: "The movement is kept still in calm mode.",
    observations: "The app recorded choices in a simulated swing routine. It did not measure or observe physical swinging, balance, coordination, force, or playground safety.",
    limitation: "Not scored for motor ability, rhythm accuracy, turn-taking skill, communication, or mastery.",
  },
  sq: {
    title: "Lëkundemi bashkë",
    intro: "Zgjidhni me radhë si lëviz lëkundësja. Ti vendos ritmin tënd.",
    prepare: "Para se të fillojmë, zgjidh çfarë të përshtatet.",
    watch: "Shiko ritmin e butë",
    slow: "Lëkundje e ngadaltë dhe e butë",
    steady: "Lëvizje e njëtrajtshme para-mbrapa",
    still: "Mbaje lëkundësen pa lëvizur",
    ready: "Jam gati",
    rhythm: "Zgjidh çfarë ndodh më pas.",
    push: "Kërko një shtytje të lehtë",
    count: "Numëroni ritmin bashkë",
    more: "Vazhdoni me të njëjtin ritëm",
    pause: "Ndalo lëkundësen",
    stop: "Ndalo dhe zbrit",
    paused: "Lëkundësja është ndalur. Mund të zgjedhësh çfarë ndodh më pas.",
    continue: "Vazhdo butësisht",
    switch: "Dëshiron t'i ndërroni radhët?",
    swap: "Lëre shokun të ketë radhën",
    stay: "Dua edhe një radhë",
    finish: "Përfundo për tani",
    done: "Ti zgjodhe si kaloi koha në lëkundëse. Mbaroi.",
    calm: "Në modalitetin e qetë, lëvizja qëndron pa lëvizur.",
    observations: "Aplikacioni regjistroi zgjedhjet në një rutinë të simuluar të lëkundjes. Nuk mati apo vëzhgoi lëkundjen fizike, ekuilibrin, koordinimin, forcën apo sigurinë në këndin e lojërave.",
    limitation: "Nuk vlerësohen aftësitë motorike, saktësia e ritmit, ndërrimi i radhëve, komunikimi apo zotërimi i aftësisë.",
  },
} as const;

export default function SwingTogetherActivity({ game, onInteraction, onComplete }: Props) {
  const { lang } = useLanguage();
  const { calmMode } = useSensory();
  const copy = lang === "sq" ? COPY.sq : COPY.en;
  const [phase, setPhase] = useState<Phase>("prepare");
  const [pace, setPace] = useState<"slow" | "steady" | "still">("slow");
  const [paused, setPaused] = useState(false);
  const [turnChoice, setTurnChoice] = useState<"swap" | "stay" | null>(null);
  const completedRef = useRef(false);
  const rec = useMemo(() => createSessionRecorder(game.id), [game.id]);

  useEffect(() => {
    speak(copy.title);
    rec.event("swing_together_started", "Simulated swing routine started.");
  }, [copy.title, rec]);

  const act = (event: string, description: string, data?: Record<string, unknown>) => {
    if (completedRef.current) return;
    onInteraction();
    rec.event(event, description, data);
  };

  const finish = () => {
    if (completedRef.current) return;
    onInteraction();
    completedRef.current = true;
    rec.event("swing_together_finished", "The child chose to finish the simulated swing routine.", {
      pace, paused, turnChoice, phase,
    });
    const metrics: GameCompletionMetrics = withTrace(rec, {
      completedSuccessfully: true,
      trials: 0,
      correctTrials: 0,
      errors: 0,
      accuracy: 0,
      observations: [
        `The child selected the ${pace} movement option; paused: ${paused ? "yes" : "no"}; turn choice: ${turnChoice ?? "not selected"}.`,
        copy.observations,
        copy.limitation,
      ],
    });
    onComplete(0, undefined, metrics);
  };

  const choosePace = (next: "slow" | "steady" | "still") => {
    setPace(next);
    act("swing_pace_selected", "The child selected a simulated swing pace.", { pace: next });
  };

  return (
    <div className="mx-auto max-w-xl" data-testid="swing-together-activity">
      <section className="mb-4 rounded-3xl border border-border bg-card p-5 text-center shadow-sm">
        <div className="mb-2 text-5xl" aria-hidden="true">🎠</div>
        <h2 className="font-display text-xl font-bold text-foreground">{copy.title}</h2>
        <p className="mt-2 text-sm text-muted-foreground">{copy.intro}</p>
        {calmMode ? <p className="mt-2 text-xs text-muted-foreground">{copy.calm}</p> : null}
      </section>

      <section className="mb-4 flex min-h-36 items-center justify-center rounded-3xl border border-border bg-primary/5 p-5" aria-label={copy.watch}>
        <div className="relative h-28 w-48" aria-hidden="true">
          <div className="absolute left-5 right-5 top-2 h-2 rounded-full bg-muted-foreground" />
          <motion.div
            className="absolute top-4 h-20 w-24"
            style={{ left: "calc(50% - 48px)", transformOrigin: "50% 0%" }}
            initial={{ rotate: 0 }}
            animate={{ rotate: !calmMode && phase === "rhythm" && !paused && pace !== "still" ? [-7, 7, -7, 0] : 0 }}
            transition={{ duration: pace === "steady" ? 1.2 : 2.4, ease: "easeInOut", repeat: Infinity }}
          >
            <div className="absolute left-7 top-0 h-14 w-1 rounded bg-muted-foreground" />
            <div className="absolute right-7 top-0 h-14 w-1 rounded bg-muted-foreground" />
            <div className="absolute bottom-0 left-1/2 h-3 w-20 -translate-x-1/2 rounded-md border-2 border-primary bg-primary/30" />
          </motion.div>
        </div>
      </section>

      <section className="rounded-3xl border border-border bg-card p-5" aria-live="polite">
        {phase === "prepare" ? (
          <>
            <h3 className="text-center text-lg font-bold">{copy.prepare}</h3>
            <div className="mt-4 grid gap-3">
              <button type="button" data-testid="swing-pace-slow" onClick={() => choosePace("slow")} aria-pressed={pace === "slow"} className="touch-target rounded-2xl border-2 border-border p-4 font-semibold aria-pressed:border-primary">{copy.slow}</button>
              <button type="button" data-testid="swing-pace-steady" onClick={() => choosePace("steady")} aria-pressed={pace === "steady"} className="touch-target rounded-2xl border-2 border-border p-4 font-semibold aria-pressed:border-primary">{copy.steady}</button>
              <button type="button" data-testid="swing-pace-still" onClick={() => choosePace("still")} aria-pressed={pace === "still"} className="touch-target rounded-2xl border-2 border-border p-4 font-semibold aria-pressed:border-primary">{copy.still}</button>
              <button type="button" data-testid="swing-ready" onClick={() => { act("swing_ready_selected", "The child selected the ready control."); setPhase("rhythm"); }} className="touch-target rounded-2xl bg-primary px-4 py-4 font-bold text-primary-foreground">{copy.ready}</button>
            </div>
          </>
        ) : null}

        {phase === "rhythm" ? (
          <>
            <h3 className="text-center text-lg font-bold">{paused ? copy.paused : copy.rhythm}</h3>
            <div className="mt-4 grid gap-3">
              {paused ? (
                <button type="button" data-testid="swing-continue" onClick={() => { act("swing_resumed", "The child chose to resume the simulated swing.", { pace }); setPaused(false); }} className="touch-target rounded-2xl bg-primary p-4 font-bold text-primary-foreground">{copy.continue}</button>
              ) : (
                <>
                  <button type="button" data-testid="swing-push" onClick={() => act("swing_gentle_push_requested", "The child selected the request for one gentle push.")} className="touch-target rounded-2xl border-2 border-border p-4 font-semibold">{copy.push}</button>
                  <button type="button" data-testid="swing-count" onClick={() => act("swing_rhythm_counted", "The child selected the shared rhythm-counting option.")} className="touch-target rounded-2xl border-2 border-border p-4 font-semibold">{copy.count}</button>
                  <button type="button" data-testid="swing-more" onClick={() => act("swing_rhythm_continued", "The child chose to keep the selected rhythm.", { pace })} className="touch-target rounded-2xl border-2 border-border p-4 font-semibold">{copy.more}</button>
                </>
              )}
              <button type="button" data-testid="swing-pause" onClick={() => { act("swing_paused", "The child chose to pause the simulated swing."); setPaused(true); }} disabled={paused} className="touch-target rounded-2xl border-2 border-border p-4 font-semibold disabled:opacity-50">{copy.pause}</button>
              <button type="button" data-testid="swing-stop" onClick={() => { act("swing_stopped", "The child chose to stop the simulated swing and get off."); setPhase("switch"); }} className="touch-target rounded-2xl border-2 border-border p-4 font-semibold">{copy.stop}</button>
            </div>
          </>
        ) : null}

        {phase === "switch" ? (
          <>
            <h3 className="text-center text-lg font-bold">{copy.switch}</h3>
            <div className="mt-4 grid gap-3">
              <button type="button" data-testid="swing-swap" onClick={() => { setTurnChoice("swap"); act("swing_turn_swapped", "The child selected the modeled friend’s turn."); setPhase("finish"); }} className="touch-target rounded-2xl border-2 border-border p-4 font-semibold">{copy.swap}</button>
              <button type="button" data-testid="swing-stay" onClick={() => { setTurnChoice("stay"); act("swing_turn_kept", "The child selected another turn for themselves."); setPhase("finish"); }} className="touch-target rounded-2xl border-2 border-border p-4 font-semibold">{copy.stay}</button>
              <button type="button" data-testid="swing-finish-now" onClick={finish} className="touch-target rounded-2xl bg-primary p-4 font-bold text-primary-foreground">{copy.finish}</button>
            </div>
          </>
        ) : null}

        {phase === "finish" ? (
          <>
            <p className="text-center text-lg font-semibold">{copy.done}</p>
            <button type="button" data-testid="swing-finish" onClick={finish} className="mt-4 w-full touch-target rounded-2xl bg-primary p-4 font-bold text-primary-foreground">{copy.finish}</button>
          </>
        ) : null}
      </section>
    </div>
  );
}
