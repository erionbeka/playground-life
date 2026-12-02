import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { motion } from "framer-motion";
import { GameConfig } from "@/data/games";
import { useLanguage } from "@/context/LanguageContext";
import { getAdaptiveGameConfig } from "@/lib/gameProgression";
import { createSessionRecorder } from "@/lib/gameAnalytics";
import { withTrace } from "../gameCompletion";
import type { GameCompletionMetrics } from "../gameCompletion";
import { useGameAudio } from "../useGameAudio";

interface Props {
  game: GameConfig;
  onInteraction: () => void;
  onComplete: (score: number, socialScore?: number, metrics?: GameCompletionMetrics) => void;
}

interface Bell {
  color: string;
  frequency: number;
}

const BELL_SETS: Record<string, { label: string; bells: Bell[] }> = {
  rainbow: {
    label: "Rainbow bells",
    bells: [
      { color: "bg-rose-400", frequency: 392 },
      { color: "bg-amber-400", frequency: 494 },
      { color: "bg-emerald-400", frequency: 587 },
      { color: "bg-sky-400", frequency: 698 },
    ],
  },
  animals: {
    label: "Animal chimes",
    bells: [
      { color: "bg-orange-300", frequency: 330 },
      { color: "bg-lime-400", frequency: 415 },
      { color: "bg-cyan-300", frequency: 523 },
      { color: "bg-violet-400", frequency: 659 },
    ],
  },
  night: {
    label: "Night tones",
    bells: [
      { color: "bg-indigo-300", frequency: 294 },
      { color: "bg-slate-400", frequency: 370 },
      { color: "bg-blue-300", frequency: 466 },
      { color: "bg-purple-300", frequency: 587 },
    ],
  },
};

type Phase = "listen" | "repeat";

const participationMetrics = (finished: boolean, rounds: number, notes: number, errors: number): GameCompletionMetrics => ({
  completedSuccessfully: finished,
  trials: 0,
  correctTrials: 0,
  errors: 0,
  accuracy: 0,
  observations: [
    `Explored ${rounds} sound sequence${rounds === 1 ? "" : "s"} and selected ${notes} bell response${notes === 1 ? "" : "s"}.`,
    `${errors} sequence restart request${errors === 1 ? "" : "s"} were recorded as interaction events, not scored errors.`,
    "This activity records interaction with a digital tone pattern; it is not a standardized auditory or memory assessment.",
  ],
});

export default function SoundMemoryEngine({ game, onInteraction, onComplete }: Props) {
  const { lang } = useLanguage();
  const sq = lang === "sq";
  const theme = String(game.config.theme || "rainbow");
  const set = BELL_SETS[theme] || BELL_SETS.rainbow;
  const { difficulty, supportLevel } = getAdaptiveGameConfig(game);
  const startLevel = String(game.config.startLevel || "") as "easy" | "medium" | "hard" | "";
  const roundCount = supportLevel === "high" ? 3 : difficulty === "easy" ? 4 : difficulty === "medium" ? 5 : 6;
  const sequences = useMemo(
    () => Array.from({ length: roundCount }, (_, round) => {
      const tierBoost = startLevel === "hard" ? 1 : startLevel === "easy" ? -1 : 0;
      const length = Math.min(Math.max(2, 2 + Math.floor(round / 1.5) + (difficulty === "hard" ? 1 : 0) + tierBoost), set.bells.length);
      return Array.from({ length }, () => Math.floor(Math.random() * set.bells.length));
    }),
    [difficulty, roundCount, set.bells.length, startLevel],
  );

  const [roundIndex, setRoundIndex] = useState(0);
  const [phase, setPhase] = useState<Phase>("listen");
  const [inputIndex, setInputIndex] = useState(0);
  const [litBell, setLitBell] = useState<number | null>(null);
  const [replayCount, setReplayCount] = useState(0);
  const [restartCount, setRestartCount] = useState(0);
  const [selectedNotes, setSelectedNotes] = useState(0);
  const [feedback, setFeedback] = useState("");
  const completedRef = useRef(false);
  const roundCompletedRef = useRef(false);
  const rec = useMemo(() => createSessionRecorder(game.id), [game.id]);
  const { playTone } = useGameAudio();
  const sequence = useMemo(() => sequences[roundIndex] ?? [], [sequences, roundIndex]);

  useEffect(() => {
    if (!sequence.length || completedRef.current) return;
    roundCompletedRef.current = false;
    setPhase("listen");
    setInputIndex(0);
    setFeedback("");
    let index = 0;
    const timers: number[] = [];
    const schedule = (callback: () => void, delay: number) => timers.push(window.setTimeout(callback, delay));
    const playStep = () => {
      if (completedRef.current) return;
      if (index >= sequence.length) {
        setLitBell(null);
        setPhase("repeat");
        rec.event("sound_memory_ready", "Tone sequence finished playing", { round: roundIndex + 1, notes: sequence.length });
        return;
      }
      const bellIndex = sequence[index];
      setLitBell(bellIndex);
      playTone({ frequency: set.bells[bellIndex].frequency, duration: 0.28, volume: 0.045, type: "triangle" });
      index += 1;
      schedule(playStep, supportLevel === "high" ? 850 : 700);
    };
    rec.event(replayCount > 0 ? "sound_memory_replayed" : "sound_memory_sequence_played", "Digital tone sequence played", {
      round: roundIndex + 1, replay: replayCount, noteCount: sequence.length,
    });
    schedule(playStep, 450);
    return () => timers.forEach((timer) => window.clearTimeout(timer));
  }, [rec, replayCount, roundIndex, sequence, set.bells, supportLevel, playTone]);

  const finish = useCallback((finished: boolean) => {
    if (completedRef.current) return;
    completedRef.current = true;
    rec.event(finished ? "sound_memory_finished" : "child_requested_stop", finished ? "Sound exploration finished" : "Child chose to stop sound exploration", {
      roundsExplored: roundIndex + (finished ? 1 : 0), selectedNotes, replayCount, restartCount,
    });
    onComplete(0, undefined, withTrace(rec, participationMetrics(finished, roundIndex + 1, selectedNotes, restartCount)));
  }, [onComplete, rec, replayCount, restartCount, roundIndex, selectedNotes]);

  const nextRound = useCallback(() => {
    if (roundCompletedRef.current || completedRef.current) return;
    roundCompletedRef.current = true;
    rec.event("sound_memory_round_completed", "Child completed a tone-pattern round", { round: roundIndex + 1, noteCount: sequence.length });
    if (roundIndex + 1 >= sequences.length) {
      finish(true);
    } else {
      setRoundIndex((value) => value + 1);
      setReplayCount(0);
      setInputIndex(0);
    }
  }, [finish, rec, roundIndex, sequence.length, sequences.length]);

  const handleBellTap = (bellIndex: number) => {
    if (phase !== "repeat" || roundCompletedRef.current || completedRef.current) return;
    onInteraction();
    setLitBell(bellIndex);
    playTone({ frequency: set.bells[bellIndex].frequency, duration: 0.24, volume: 0.045, type: "triangle" });
    window.setTimeout(() => setLitBell(null), 220);
    setSelectedNotes((value) => value + 1);
    rec.event("sound_memory_bell_selected", "Child selected a bell", { round: roundIndex + 1, position: inputIndex + 1, bell: bellIndex + 1 });
    if (sequence[inputIndex] === bellIndex) {
      const next = inputIndex + 1;
      if (next >= sequence.length) nextRound();
      else setInputIndex(next);
      return;
    }
    setRestartCount((value) => value + 1);
    setInputIndex(0);
    setFeedback(sq ? "Kjo krijoi një melodi tjetër. Dëgjoje përsëri ose provo sërish." : "That made a different tune. Listen again, or have another go.");
    rec.event("sound_memory_sequence_restarted", "Child's selected pattern differed; sequence remained available to replay", {
      round: roundIndex + 1, position: inputIndex + 1,
    });
  };

  const replay = () => {
    if (completedRef.current) return;
    onInteraction();
    setReplayCount((value) => value + 1);
    setInputIndex(0);
    setFeedback("");
  };

  const setLabel = sq ? (theme === "animals" ? "Këmbanat e kafshëve" : theme === "night" ? "Tinguj nate" : "Këmbanat ylber") : set.label;
  return (
    <div className="mx-auto max-w-lg">
      <div className="mb-3 rounded-2xl bg-muted/70 p-3 text-center">
        <p className="text-xs font-black uppercase tracking-[0.2em] text-primary">{setLabel}</p>
        <p className="mt-1 text-sm text-muted-foreground">
          {sq ? `Melodia ${roundIndex + 1} nga ${sequences.length} · ${sequence.length} nota` : `Melody ${roundIndex + 1} of ${sequences.length} · ${sequence.length} notes`}
        </p>
      </div>

      <div className="relative rounded-[2rem] border border-border bg-gradient-to-br from-indigo-50/80 to-white/70 p-6 shadow-sm">
        <div className="grid grid-cols-2 gap-4">
          {set.bells.map((bell, index) => {
            const lit = litBell === index;
            return (
              <motion.button
                key={index}
                type="button"
                whileTap={{ scale: 0.94 }}
                onClick={() => handleBellTap(index)}
                disabled={phase === "listen"}
                aria-label={sq ? `Këmbana ${index + 1}` : `Bell ${index + 1}`}
                className={`touch-target h-24 rounded-3xl border border-white/60 text-2xl font-bold text-white shadow-[inset_0_-8px_16px_rgba(0,0,0,0.08)] transition-all ${bell.color} ${lit ? "brightness-150 scale-[1.03] ring-4 ring-white/80" : "opacity-85 hover:opacity-100"} disabled:cursor-default disabled:opacity-75`}
              >
                {["♪", "♫", "♬", "♩"][index]}
              </motion.button>
            );
          })}
        </div>

        <p role="status" aria-live="polite" className="mt-5 min-h-10 text-center text-sm font-semibold text-muted-foreground">
          {phase === "listen" ? (sq ? "Dëgjo melodinë…" : "Listen to the tune…") : feedback || (sq ? "Radha jote — luaje melodinë me këmbana." : "Your turn — play the tune on the bells.")}
        </p>

        <div className="mt-4 flex flex-wrap justify-center gap-3">
          <button type="button" onClick={replay} disabled={phase === "listen"} className="touch-target rounded-xl border border-border bg-card px-4 py-3 font-semibold disabled:opacity-50">
            {sq ? "Dëgjo melodinë përsëri" : "Play melody again"}
          </button>
          <button type="button" onClick={() => finish(false)} className="touch-target rounded-xl border border-border bg-card px-4 py-3 font-semibold">
            {sq ? "Ndalo për tani" : "Stop for now"}
          </button>
        </div>
      </div>
    </div>
  );
}
