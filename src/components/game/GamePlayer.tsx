import { useState, useCallback, useEffect, useMemo, useRef } from "react";
import type { GameCompletionMetrics } from "./gameCompletion";
import { useApp, HomeworkAssignment } from "@/context/AppContext";
import { useLanguage } from "@/context/LanguageContext";
import { getCatalogGameById, useCatalog } from "@/lib/customCatalog";
import { localizeGameConfig } from "@/lib/gameLocalization";
import { AnimatePresence, motion } from "framer-motion";
import GameEngineView from "./GameEngineView";
import GameStage from "./GameStage";
import CelebrationOverlay from "./CelebrationOverlay";
import BreathingOverlay from "./BreathingOverlay";
import SensoryControls from "./SensoryControls";
import { useGameAudio } from "./useGameAudio";
import { getChildReadinessState } from "@/lib/personalization";
import { applyResultToRewardState } from "@/lib/rewards";
import CoreWordBar from "@/components/aac/CoreWordBar";
import InputModeProvider from "@/components/input/InputModeProvider";
import { useTargetRegion } from "@/components/input/context";

interface Props {
  gameId: string;
  assignment: HomeworkAssignment;
  onComplete: () => void;
  onExit?: () => void;
}

export default function GamePlayer({ gameId, assignment, onComplete, onExit }: Props) {
  const { completeGame, children, assignments, recordChildEvent, saveChildRewards, getChildRewards } = useApp();
  const { lang } = useLanguage();
  const copy = lang === "sq" ? { notFound: "Loja nuk u gjet", yourPlan: "Plani yt", approxLength: "Kohëzgjatja", supportLevel: "Niveli i mbështetjes", extraHelp: "Ndihmë shtesë", success: "Si duket suksesi", pause: "Si të ndalosh ose të bësh pushim", caregiver: "Familjari", grownUp: "Një i rritur luan së bashku me fëmijën.", pauseNote: "Mund të ndalosh ose të bësh pushim kur të duash.", optOut: "Nuk dua të vazhdoj", back: "Kthehu", start: "Fillo", exit: "Dil", leaveGame: "Të dalim nga loja?", notSaved: "Kjo rundë nuk do të ruhet, dhe kjo është në rregull.", keepPlaying: "Vazhdo lojën", leaveNow: "Dil tani", retry: "Provo përsëri ruajtjen", unsaved: "Aktiviteti ende nuk është konfirmuar si i ruajtur.", connection: "Të dhënat e aktivitetit janë ende këtu. Kontrollo lidhjen dhe provo përsëri." } : { notFound: "Game not found", yourPlan: "Your plan", approxLength: "Approximate length", supportLevel: "Support level", extraHelp: "Extra help", success: "What success looks like", pause: "How to pause or stop", caregiver: "Caregiver", grownUp: "A grown-up plays alongside your child.", pauseNote: "You can stop or take a break whenever you want.", whatYouDo: "What you will do", about: "about", optOut: "Opt out", back: "Back", start: "Start", exit: "Exit", leaveGame: "Leave this game?", notSaved: "This round will not be saved, and that is okay.", keepPlaying: "Keep playing", leaveNow: "Leave now", retry: "Retry saving", unsaved: "This activity has not been confirmed as saved.", connection: "The activity data is still available here. Check the connection, then retry saving." };
  useCatalog();
  const sourceGame = getCatalogGameById(gameId);
  const game = sourceGame ? localizeGameConfig(sourceGame, lang) : undefined;
  const [started, setStarted] = useState(false);
  const startedAtRef = useRef<number | null>(null);
  const pausedAtRef = useRef<number | null>(null);
  const pausedDurationMsRef = useRef(0);
  const [interactions, setInteractions] = useState(0);
  const [celebrationVisible, setCelebrationVisible] = useState(false);
  const [completionError, setCompletionError] = useState(false);
  const [completionSaving, setCompletionSaving] = useState(false);
  const [resultQueued, setResultQueued] = useState(false);
  const [eventPersistenceWarning, setEventPersistenceWarning] = useState(false);
  const pendingCompletionRef = useRef<{ submissionId: string; score: number; result: Omit<import("@/context/AppContext").GameResult, "assignmentId" | "skillScores"> } | null>(null);
  const [quitVisible, setQuitVisible] = useState(false);
  const [breathingVisible, setBreathingVisible] = useState(false);
  const breathingOpenedAt = useRef<number | null>(null);
  const { warmUpAudio, playTapSound, playStartSound, playCelebrationSound } = useGameAudio();
  const playRef = useTargetRegion("play", 20);
  const aacRef = useTargetRegion("aac", 10);
  const dialogRef = useTargetRegion("dialog", 30);

  const child = useMemo(
    () => children.find((candidate) => candidate.id === assignment.childId) || null,
    [assignment.childId, children]
  );

  const celebrationConfig = useMemo(() => {
    const loweredNotes = child?.notes.toLowerCase() || "";

    if (loweredNotes.includes("animal")) {
      return {
        message: `${child?.name || "You"} finished strong, so a parade of animal friends is here to cheer you on!`,
        themes: [
          { icon: "🦊", label: "Forest Friends", accentClass: "bg-emerald-400/25", glowClass: "text-emerald-200" },
          { icon: "🐼", label: "Animal Party", accentClass: "bg-sky-400/25", glowClass: "text-sky-200" },
          { icon: "🦁", label: "Wild Cheers", accentClass: "bg-amber-400/25", glowClass: "text-amber-200" },
          { icon: "🐬", label: "Ocean Splash", accentClass: "bg-cyan-400/25", glowClass: "text-cyan-200" },
        ],
      };
    }

    if (loweredNotes.includes("visual") || loweredNotes.includes("pattern")) {
      return {
        message: `${child?.name || "You"} just completed another challenge, so bright shapes and stars are celebrating every smart move!`,
        themes: [
          { icon: "🌈", label: "Color Burst", accentClass: "bg-fuchsia-400/25", glowClass: "text-fuchsia-200" },
          { icon: "⭐", label: "Star Spark", accentClass: "bg-amber-400/25", glowClass: "text-amber-200" },
          { icon: "🧩", label: "Pattern Pop", accentClass: "bg-violet-400/25", glowClass: "text-violet-200" },
          { icon: "💫", label: "Glow Trail", accentClass: "bg-sky-400/25", glowClass: "text-sky-200" },
        ],
      };
    }

    return {
      message: `${child?.name || "You"} did it, and this celebration is here to make the finish feel extra special.`,
      themes: [
        { icon: "🎉", label: "Big Cheers", accentClass: "bg-rose-400/25", glowClass: "text-rose-200" },
        { icon: "🌟", label: "Shiny Win", accentClass: "bg-amber-400/25", glowClass: "text-amber-200" },
        { icon: "🎈", label: "Balloon Lift", accentClass: "bg-sky-400/25", glowClass: "text-sky-200" },
        { icon: "🎶", label: "Happy Beats", accentClass: "bg-emerald-400/25", glowClass: "text-emerald-200" },
      ],
    };
  }, [child]);

  const readiness = useMemo(
    () => (child ? getChildReadinessState(child, assignments) : null),
    [assignments, child]
  );

  const runtimeGame = useMemo(
    () => game ? ({
      ...game,
      config: {
        ...game.config,
        assignedDifficulty: assignment.difficulty || game.difficulty,
        supportLevel: assignment.supportLevel || game.config.supportLevel || "moderate",
        readinessStage: readiness?.stage || "build",
      },
    }) : null,
    [assignment.difficulty, assignment.supportLevel, game, readiness?.stage]
  );

  const handleInteraction = useCallback(() => {
    playTapSound();
    setInteractions((prev) => prev + 1);
  }, [playTapSound]);

  const recordActivityEvent = useCallback((type: string, detail?: string) => {
    void (async () => {
      try {
        await recordChildEvent(assignment.childId, type, detail, {
          assignmentId: assignment.id,
          gameId,
        });
      } catch (error) {
        console.error("Failed to persist child activity event:", error);
        setEventPersistenceWarning(true);
      }
    })();
  }, [assignment.childId, assignment.id, gameId, recordChildEvent]);

  const handleAacLog = useCallback(
    (type: string, detail?: string) => {
      recordActivityEvent(type, detail);
      // AAC use is real participation: preserve the same exit-consent pause as other child input.
      if (type === "aac_word") setInteractions((previous) => previous + 1);
    },
    [recordActivityEvent]
  );

  const leaveSession = useCallback(() => {
    if (onExit) onExit();
    else onComplete();
  }, [onComplete, onExit]);

  const requestExit = useCallback(() => {
    // Never discard a completed activity while its result is being saved or
    // while a failed save is waiting for the user's retry.
    if (completionSaving || completionError || pendingCompletionRef.current) return;
    if (started && interactions > 0 && !celebrationVisible) {
      setQuitVisible(true);
    } else {
      leaveSession();
    }
  }, [completionError, completionSaving, interactions, leaveSession, started, celebrationVisible]);

  const confirmQuit = useCallback(() => {
    recordActivityEvent("quit_mid_game", `after ${interactions} interactions`);
    leaveSession();
  }, [interactions, leaveSession, recordActivityEvent]);

  const openBreathing = useCallback(() => {
    const now = Date.now();
    breathingOpenedAt.current = now;
    if (startedAtRef.current !== null && pausedAtRef.current === null) pausedAtRef.current = now;
    setBreathingVisible(true);
  }, []);

  const closeBreathing = useCallback(() => {
    if (breathingOpenedAt.current !== null) {
      const now = Date.now();
      const elapsedMs = now - breathingOpenedAt.current;
      const seconds = Math.max(1, Math.round(elapsedMs / 1000));
      recordActivityEvent("breathing_break", `${seconds}s`);
      if (pausedAtRef.current !== null) {
        pausedDurationMsRef.current += now - pausedAtRef.current;
        pausedAtRef.current = null;
      }
      breathingOpenedAt.current = null;
    }
    setBreathingVisible(false);
  }, [recordActivityEvent]);

  useEffect(() => {
    if (!celebrationVisible) return;

    playCelebrationSound();
  }, [celebrationVisible, playCelebrationSound]);

  const gameEngine = game?.engine;

  const persistCompletion = useCallback(async () => {
    const pending = pendingCompletionRef.current;
    if (!pending) return;

    setCompletionError(false);
    setCompletionSaving(true);
    try {
      const outcome = await completeGame(assignment.id, pending.result);
      // A server-confirmed save or durable local queue means the result is safe.
      // Clear the in-memory pending marker before secondary reward work.
      pendingCompletionRef.current = null;
      setCompletionSaving(false);
      setResultQueued(outcome.status === "queued");
      setCelebrationVisible(true);

      // Rewards are secondary to the activity record. A reward API failure
      // must not misrepresent the result submission as failed.
      // Action Words is deliberately unscored. Its neutral completion score (0)
      // must not pass through computeStars(0) and award a score-derived star.
      if (outcome.status === "saved" && gameEngine !== "action-imitation") {
        try {
          const current = await getChildRewards(assignment.childId);
          const participationOnly = ["choice-request", "social", "sandbox", "slide", "bench"].includes(gameEngine ?? "");
          const rewardScore = participationOnly ? 100 : pending.score;
          const { next } = applyResultToRewardState(
            current ?? { stars: 0, stickers: [], plays: 0 },
            gameId,
            rewardScore,
            participationOnly || pending.score >= 70
          );
          await saveChildRewards(assignment.childId, next);
        } catch (error) {
          console.warn("The activity was saved, but reward progress could not be updated.", error);
        }
      }

    } catch (error) {
      console.error("Failed to save game completion:", error);
      setCompletionSaving(false);
      setCompletionError(true);
    }
  }, [assignment.id, assignment.childId, completeGame, gameEngine, gameId, getChildRewards, saveChildRewards]);

  const handleGameComplete = useCallback(
    async (score: number, socialScore?: number, metrics?: GameCompletionMetrics) => {
      if (pendingCompletionRef.current) return;
      const now = pausedAtRef.current ?? Date.now();
      const startedAt = startedAtRef.current ?? now;
      const durationSeconds = Math.max(0, Math.round((now - startedAt - pausedDurationMsRef.current) / 1000));
      const submissionId = globalThis.crypto.randomUUID();
      setQuitVisible(false);
      pendingCompletionRef.current = {
        submissionId,
        score,
        result: {
          submissionId,
          gameId,
          completedAt: new Date().toISOString().slice(0, 10),
          durationSeconds,
          score,
          interactions,
          socialScore,
          ...(metrics
            ? {
                completedSuccessfully: metrics.completedSuccessfully,
                trials: metrics.trials,
                correctTrials: metrics.correctTrials,
                errors: metrics.errors,
                accuracy: metrics.accuracy,
                masteryThreshold: metrics.masteryThreshold,
                promptsNeeded: metrics.promptsNeeded,
                attemptsBySkill: metrics.attemptsBySkill,
                observations: metrics.observations,
                independenceRate: metrics.independenceRate,
                medianLatencyMs: metrics.medianLatencyMs,
                trace: metrics.trace,
                insights: metrics.insights,
                sessionEvents: metrics.sessionEvents,
              }
            : {}),
        },
      };
      await persistCompletion();
    },
    [gameId, interactions, persistCompletion]
  );

  if (!game) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <p className="text-foreground">{copy.notFound}</p>
      </div>
    );
  }

  if (!started) {
    return (
      <div className="min-h-screen flex items-center justify-center p-6">
        <motion.div
          initial={{ opacity: 0, scale: 0.9 }}
          animate={{ opacity: 1, scale: 1 }}
          className="w-full max-w-md text-center"
        >
          <div className="mb-4 text-7xl animate-bounce-gentle">{game.emoji}</div>
          <h1 className="mb-2 font-display text-3xl font-extrabold text-foreground">{game.name}</h1>
          <p className="mb-5 text-muted-foreground">{game.description}</p>
          {assignment.monthlyPlan ? (
            <section aria-label={copy.yourPlan} className="mb-6 rounded-2xl border border-border bg-card p-4 text-left shadow-sm">
              <h2 className="mb-2 font-display text-base font-bold text-foreground">{copy.yourPlan}</h2>
              <p className="text-sm font-semibold text-foreground">{assignment.monthlyPlan.objective}</p>
              <p className="mt-2 text-xs leading-relaxed text-muted-foreground">{assignment.monthlyPlan.rationale}</p>
              <div className="mt-3 flex flex-wrap gap-2 text-xs text-muted-foreground">
                <span className="rounded-full bg-muted px-3 py-1">{copy.approxLength}: {assignment.monthlyPlan.sessionLengthMinutes} min</span>
                <span className="rounded-full bg-muted px-3 py-1">{copy.supportLevel}: {assignment.monthlyPlan.supportLevel}</span>
              </div>
              {assignment.monthlyPlan.familyGuidance.length > 0 ? (
                <p className="mt-3 text-xs leading-relaxed text-muted-foreground">{assignment.monthlyPlan.familyGuidance[0]}</p>
              ) : null}
            </section>
          ) : null}
          <p className="mb-7 text-sm text-muted-foreground">{copy.pauseNote}</p>
          <div className="flex flex-wrap justify-center gap-3">
            <button
              onClick={leaveSession}
              className="touch-target rounded-xl border border-border px-5 py-3 font-semibold text-muted-foreground"
            >
              {copy.optOut}
            </button>
            <button
              onClick={onComplete}
              className="touch-target rounded-xl bg-muted px-6 py-3 font-semibold text-muted-foreground"
            >
              {copy.back}
            </button>
            <button
              onClick={() => {
                warmUpAudio();
                playStartSound();
                startedAtRef.current = Date.now();
                setStarted(true);
              }}
              className="touch-target rounded-xl bg-primary px-8 py-3 font-display text-lg font-bold text-primary-foreground"
            >
              {copy.start}
            </button>
          </div>
        </motion.div>
      </div>
    );
  }

  if (!runtimeGame) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <p className="text-foreground">{copy.notFound}</p>
      </div>
    );
  }

  const engineProps = { game: runtimeGame, onInteraction: handleInteraction, onComplete: handleGameComplete };
  const configuredAccess = runtimeGame.config["forceAccess"];
  const modeOverride = configuredAccess === "switch" || configuredAccess === "dwell" ? configuredAccess : undefined;

  return (
    <InputModeProvider childId={assignment.childId} modeOverride={modeOverride}>
      <div className="game-player-canvas min-h-screen" data-game-engine={runtimeGame.engine} data-game-id={runtimeGame.id}>
      <div className="game-player-toolbar flex items-center justify-between px-4 py-3 pr-32 sm:px-6 sm:pr-36">
        <div className="flex min-w-0 items-center gap-2">
          <span role="img" aria-label={game.name} title={game.name} className="text-xl">{game.emoji}</span>
          <span className="truncate text-sm font-semibold text-foreground">{game.name}</span>
        </div>
        <div className="flex items-center gap-2">
          <SensoryControls onBreathingBreak={openBreathing} />
          <button
            onClick={requestExit}
            disabled={completionSaving || completionError || pendingCompletionRef.current !== null}
            aria-label={completionSaving ? "Saving result" : copy.exit}
            className="text-xs text-muted-foreground hover:text-foreground touch-target px-3 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {completionSaving ? "Saving…" : copy.exit}
          </button>
        </div>
      </div>

      <div className="relative mx-auto w-full max-w-7xl px-3 py-5 sm:px-6 sm:py-7" ref={playRef}>
        {eventPersistenceWarning ? (
          <div role="alert" className="mx-auto mt-3 max-w-2xl rounded-xl border border-amber-500/40 bg-amber-500/10 px-4 py-3 text-sm text-foreground">
            Some activity context could not be saved. The activity result is separate, but this event history may be incomplete.
          </div>
        ) : null}

        <GameStage label={`${runtimeGame.name} play area`}>
          <GameEngineView {...engineProps} />
        </GameStage>

        {completionError ? (
          <div role="alert" className="fixed inset-x-4 bottom-24 z-50 mx-auto max-w-lg rounded-2xl border border-destructive/40 bg-card p-4 text-center shadow-xl">
            <p className="font-semibold text-foreground">{copy.unsaved}</p>
            <p className="mt-1 text-sm text-muted-foreground">{copy.connection}</p>
            <button
              onClick={() => void persistCompletion()}
              className="mt-3 rounded-xl bg-primary px-5 py-2.5 text-sm font-bold text-primary-foreground"
            >
              {copy.retry}
            </button>
          </div>
        ) : null}

        <AnimatePresence>
          {celebrationVisible && child ? (
            <CelebrationOverlay
              childName={child.name}
              childAvatar={child.avatar}
              message={celebrationConfig.message}
              themes={celebrationConfig.themes}
              saveStatus={resultQueued ? "queued" : "saved"}
              regionRef={dialogRef}
              onContinue={() => {
                recordActivityEvent("celebration_closed");
                setCelebrationVisible(false);
                onComplete();
              }}
            />
          ) : null}
        </AnimatePresence>

      </div>

      {quitVisible ? (
        <div ref={dialogRef} className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 px-4 backdrop-blur-sm">
          <div className="w-full max-w-sm rounded-2xl border border-border bg-card p-6 text-center shadow-2xl">
            <h2 className="font-display text-xl font-bold text-foreground">{copy.leaveGame}</h2>
            <p className="mt-2 text-sm text-muted-foreground">{copy.notSaved}</p>
            <div className="mt-5 flex flex-col gap-3">
              <button
                onClick={() => setQuitVisible(false)}
                className="rounded-xl bg-primary px-5 py-3 text-sm font-bold text-primary-foreground touch-target"
              >
                {copy.keepPlaying}
              </button>
              <button
                onClick={confirmQuit}
                className="rounded-xl border border-border px-5 py-3 text-sm font-semibold text-muted-foreground touch-target"
              >
                {copy.leaveNow}
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {breathingVisible ? <BreathingOverlay onExit={closeBreathing} regionRef={dialogRef} /> : null}

      <div className="fixed inset-x-0 bottom-0 z-40" ref={aacRef}>
        <CoreWordBar onLog={handleAacLog} />
      </div>
      </div>
    </InputModeProvider>
  );
}
