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
import RealWorldExtension from "./RealWorldExtension";
import ResponseModes from "./ResponseModes";
import { useGameAudio } from "./useGameAudio";
import { getChildReadinessState } from "@/lib/personalization";
import { applyResultToRewardState } from "@/lib/rewards";
import CoreWordBar from "@/components/aac/CoreWordBar";
import { ResponseMode } from "@/lib/responseModes";
import InputModeProvider from "@/components/input/InputModeProvider";
import { useTargetRegion } from "@/components/input/context";
import { getGameAlignment } from "@/lib/alignment";

interface Props {
  gameId: string;
  assignment: HomeworkAssignment;
  onComplete: () => void;
  onExit?: () => void;
}

export default function GamePlayer({ gameId, assignment, onComplete, onExit }: Props) {
  const { completeGame, children, assignments, recordChildEvent, saveChildRewards, getChildRewards } = useApp();
  const { lang } = useLanguage();
  const copy = lang === "sq" ? { notFound: "Loja nuk u gjet", yourPlan: "Plani yt", approxLength: "Kohëzgjatja", supportLevel: "Niveli i mbështetjes", extraHelp: "Ndihmë shtesë", success: "Si duket suksesi", pause: "Si të ndalosh ose të bësh pushim", caregiver: "Familjari", grownUp: "Një i rritur luan së bashku me fëmijën.", optOut: "Nuk dua të vazhdoj", back: "Kthehu", start: "Fillo", exit: "Dil", leaveGame: "Të dalim nga loja?", notSaved: "Kjo rundë nuk do të ruhet, dhe kjo është në rregull.", keepPlaying: "Vazhdo lojën", leaveNow: "Dil tani", retry: "Provo përsëri ruajtjen", unsaved: "Aktiviteti ende nuk është konfirmuar si i ruajtur.", connection: "Të dhënat e aktivitetit janë ende këtu. Kontrollo lidhjen dhe provo përsëri." } : { notFound: "Game not found", yourPlan: "Your plan", approxLength: "Approximate length", supportLevel: "Support level", extraHelp: "Extra help", success: "What success looks like", pause: "How to pause or stop", caregiver: "Caregiver", grownUp: "A grown-up plays alongside your child.", whatYouDo: "What you will do", about: "about", responseModes: "Answer any way that works — tap, point, spoken word, choose a symbol, use a switch, or dwell.", optOut: "Opt out", back: "Back", start: "Start", exit: "Exit", leaveGame: "Leave this game?", notSaved: "This round will not be saved, and that is okay.", keepPlaying: "Keep playing", leaveNow: "Leave now", retry: "Retry saving", unsaved: "This activity has not been confirmed as saved.", connection: "The activity data is still available here. Check the connection, then retry saving." };
  useCatalog();
  const sourceGame = getCatalogGameById(gameId);
  const game = sourceGame ? localizeGameConfig(sourceGame, lang) : undefined;
  const [started, setStarted] = useState(false);
  const alignment = useMemo(() => getGameAlignment(gameId), [gameId]);
  const [startTime] = useState(Date.now());
  const [interactions, setInteractions] = useState(0);
  const [celebrationVisible, setCelebrationVisible] = useState(false);
  const [completionError, setCompletionError] = useState(false);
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
    void recordChildEvent(assignment.childId, type, detail, {
      assignmentId: assignment.id,
      gameId,
    }).catch((error) => {
      console.error("Failed to persist child activity event:", error);
      setEventPersistenceWarning(true);
    });
  }, [assignment.childId, assignment.id, gameId, recordChildEvent]);

  const handleNonScreenResponse = useCallback(
    (mode: ResponseMode) => {
      handleInteraction();
      recordActivityEvent("response_mode", mode);
    },
    [handleInteraction, recordActivityEvent]
  );

  const handleAacLog = useCallback(
    (type: string, detail?: string) => {
      recordActivityEvent(type, detail);
    },
    [recordActivityEvent]
  );

  const leaveSession = useCallback(() => {
    if (onExit) onExit();
    else onComplete();
  }, [onComplete, onExit]);

  const requestExit = useCallback(() => {
    if (started && interactions > 0 && !celebrationVisible) {
      setQuitVisible(true);
    } else {
      leaveSession();
    }
  }, [interactions, leaveSession, started, celebrationVisible]);

  const confirmQuit = useCallback(() => {
    recordActivityEvent("quit_mid_game", `after ${interactions} interactions`);
    leaveSession();
  }, [interactions, leaveSession, recordActivityEvent]);

  const openBreathing = useCallback(() => {
    breathingOpenedAt.current = Date.now();
    setBreathingVisible(true);
  }, []);

  const closeBreathing = useCallback(() => {
    if (breathingOpenedAt.current !== null) {
      const elapsedMs = Date.now() - breathingOpenedAt.current;
      const seconds = Math.max(1, Math.round(elapsedMs / 1000));
      recordActivityEvent("breathing_break", `${seconds}s`);
      breathingOpenedAt.current = null;
    }
    setBreathingVisible(false);
  }, [recordActivityEvent]);

  useEffect(() => {
    if (!celebrationVisible) return;

    playCelebrationSound();
  }, [celebrationVisible, playCelebrationSound]);

  const persistCompletion = useCallback(async () => {
    const pending = pendingCompletionRef.current;
    if (!pending) return;

    setCompletionError(false);
    try {
      const outcome = await completeGame(assignment.id, pending.result);
      setResultQueued(outcome.status === "queued");

      // Rewards are secondary to the activity record. A reward API failure
      // must not misrepresent the result submission as failed.
      if (outcome.status === "saved") {
        try {
          const current = await getChildRewards(assignment.childId);
          const participationOnly = game.engine === "choice-request";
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

      pendingCompletionRef.current = null;
      setCelebrationVisible(true);
    } catch (error) {
      console.error("Failed to save game completion:", error);
      setCompletionError(true);
    }
  }, [assignment.id, assignment.childId, completeGame, gameId, getChildRewards, saveChildRewards]);

  const handleGameComplete = useCallback(
    async (score: number, socialScore?: number, metrics?: GameCompletionMetrics) => {
      if (pendingCompletionRef.current) return;
      const durationSeconds = Math.round((Date.now() - startTime) / 1000);
      const submissionId = globalThis.crypto.randomUUID();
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
                trials: metrics.trials,
                correctTrials: metrics.correctTrials,
                errors: metrics.errors,
                accuracy: metrics.accuracy,
                promptsNeeded: metrics.promptsNeeded,
                attemptsBySkill: metrics.attemptsBySkill,
                observations: metrics.observations,
                independenceRate: metrics.independenceRate,
                medianLatencyMs: metrics.medianLatencyMs,
                trace: metrics.trace,
                insights: metrics.insights,
              }
            : {}),
        },
      };
      await persistCompletion();
    },
    [gameId, interactions, persistCompletion, startTime]
  );

  if (!game) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <p className="text-foreground">{copy.notFound}</p>
      </div>
    );
  }

  if (!started) {
    const supportLevelLabel = lang === "sq" ? ({ high: "e lartë", moderate: "mesatare", light: "e lehtë" } as Record<string, string>)[assignment.supportLevel || "moderate"] : assignment.supportLevel || "moderate";
    const successMarkers =
      assignment.monthlyPlan && assignment.monthlyPlan.successMarkers.length > 0
        ? assignment.monthlyPlan.successMarkers
        : game.successCriteria || [];

    return (
      <div className="min-h-screen flex items-center justify-center p-6">
        <motion.div
          initial={{ opacity: 0, scale: 0.9 }}
          animate={{ opacity: 1, scale: 1 }}
          className="text-center max-w-md"
        >
          <div className="text-7xl mb-4 animate-bounce-gentle">{game.emoji}</div>
          <h1 className="font-display text-3xl font-extrabold text-foreground mb-2">{game.name}</h1>
          <p className="text-muted-foreground mb-6">{game.description}</p>
          <div className="mb-5 rounded-2xl border border-border bg-card p-4 text-left">
            <div className="mb-3 flex flex-wrap items-center gap-2">
              {game.ageRange ? (
                <span className="rounded-full bg-primary/10 px-3 py-1 text-xs font-semibold text-foreground">
                  {lang === "sq" ? "Mosha" : "Ages"} {game.ageRange.min}-{game.ageRange.max}
                </span>
              ) : null}
              <span className="rounded-full bg-secondary/20 px-3 py-1 text-xs font-semibold text-foreground capitalize">
                {game.difficulty}
              </span>
            </div>
            {game.learningGoal ? (
              <p className="text-sm font-semibold text-foreground">{game.learningGoal}</p>
            ) : null}
            {game.adultPrompt ? (
              <RealWorldExtension prompt={game.adultPrompt} className="mt-3" />
            ) : null}
          </div>
          <div className="flex gap-3 justify-center mb-6">
            {game.skills.map((s) => (
              <span key={s} className="text-xs bg-primary/10 text-foreground px-3 py-1 rounded-full capitalize">{s}</span>
            ))}
          </div>
          <div className="mb-6 rounded-2xl border border-border bg-card p-4 text-left">
            <p className="mb-3 text-sm font-black uppercase tracking-[0.18em] text-primary">{copy.yourPlan}</p>
            <div className="space-y-2 text-sm text-muted-foreground">
              <p>{copy.whatYouDo} — {game.description}</p>
              <p>{copy.approxLength} — {copy.about} {game.estimatedMinutes} {lang === "sq" ? "minuta" : "minutes"}</p>
              <p>{copy.supportLevel} — {supportLevelLabel}. {copy.extraHelp}: {(game.autismSupports || []).join(", ")}</p>
              <p>{copy.success} — {successMarkers.join(", ")}</p>
              <p>{copy.pause} — press {copy.exit} at any time.</p>
              <p>{copy.responseModes}</p>
              <p>{copy.caregiver} — {copy.grownUp}</p>
            </div>
          </div>
          <div className="flex flex-wrap gap-3 justify-center">
            <button
              onClick={() => onExit?.()}
              className="px-5 py-3 border border-border text-muted-foreground rounded-xl font-semibold touch-target"
            >
              Opt out
            </button>
            <button onClick={onComplete} className="px-6 py-3 bg-muted text-muted-foreground rounded-xl font-semibold touch-target">
              Back
            </button>
            <button
              onClick={() => {
                warmUpAudio();
                playStartSound();
                setStarted(true);
              }}
              className="px-8 py-3 bg-primary text-primary-foreground rounded-xl font-display font-bold text-lg touch-target"
            >
              Start
            </button>
          </div>
        </motion.div>
      </div>
    );
  }

  if (!runtimeGame) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <p className="text-foreground">Game not found</p>
      </div>
    );
  }

  const engineProps = { game: runtimeGame, onInteraction: handleInteraction, onComplete: handleGameComplete };
  const configuredAccess = runtimeGame.config.forceAccess;
  const modeOverride = configuredAccess === "switch" || configuredAccess === "dwell" ? configuredAccess : undefined;

  return (
    <InputModeProvider childId={assignment.childId} modeOverride={modeOverride}>
      <div className="game-player-canvas min-h-screen" data-game-engine={runtimeGame.engine} data-game-id={runtimeGame.id}>
      <div className="game-player-toolbar flex items-center justify-between px-4 py-3 sm:px-6">
        <div className="flex min-w-0 items-center gap-2">
          <span role="img" aria-label={game.name} title={game.name} className="text-xl">{game.emoji}</span>
          {runtimeGame.learningGoal ? (
            <p className="hidden text-[10px] text-muted-foreground sm:block">{runtimeGame.learningGoal}</p>
          ) : null}
          <div className="hidden lg:flex items-center gap-1.5 ml-2">
            {alignment.ablls.slice(0, 2).map((area) => (
              <span key={area} className="text-[10px] bg-primary/10 text-primary px-2 py-0.5 rounded-full capitalize">
                ABLLS: {area.replace("-", " ")}
              </span>
            ))}
            {alignment.aac.functions.slice(0, 2).map((fn) => (
              <span key={fn} className="text-[10px] bg-secondary/20 text-secondary-foreground px-2 py-0.5 rounded-full capitalize">
                AAC: {fn}
              </span>
            ))}
          </div>
        </div>
        <div className="flex items-center gap-2">
          <SensoryControls onBreathingBreak={openBreathing} />
          <button onClick={requestExit} className="text-xs text-muted-foreground hover:text-foreground touch-target px-3">
            Exit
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
              Retry saving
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
              extensionPrompt={game.adultPrompt}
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

        <ResponseModes onResponse={handleNonScreenResponse} className="mx-auto mt-4 w-full max-w-5xl" />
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
                Keep playing
              </button>
              <button
                onClick={confirmQuit}
                className="rounded-xl border border-border px-5 py-3 text-sm font-semibold text-muted-foreground touch-target"
              >
                Leave now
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
