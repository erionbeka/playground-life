import { useEffect, useMemo, useRef, useState } from "react";
import { GameConfig } from "@/data/games";
import { useLanguage } from "@/context/LanguageContext";
import { shuffleItems } from "@/lib/shuffle";
import { getAdaptiveGameConfig } from "@/lib/gameProgression";
import { createSessionRecorder } from "@/lib/gameAnalytics";
import { withTrace } from "../gameCompletion";

interface Props {
  game: GameConfig;
  onInteraction: () => void;
  onComplete: (score: number, socialScore?: number, metrics?: import("../gameCompletion").GameCompletionMetrics) => void;
}

const memoryThemes: Record<string, string[]> = {
  faces: ["😊", "😮", "😐", "😄", "🙂"],
  objects: ["🧸", "⚽", "📘", "🪁", "🎨"],
  words: ["CAT", "SUN", "TREE", "BALL", "BIRD"],
  sounds: ["🔔", "🥁", "👏", "📯", "🎵"],
  positions: ["⬆️", "➡️", "⬇️", "⬅️", "⏺️"],
  stories: ["🌱", "🌧️", "🌿", "🌸", "🍎"],
  sequences: ["1️⃣", "2️⃣", "3️⃣", "4️⃣", "5️⃣"],
  colors: ["🔴", "🔵", "🟢", "🟡", "🟣"],
  shapes: ["🔺", "🟦", "⚪", "⭐", "🔷"],
  animals: ["🐶", "🐱", "🐰", "🐸", "🐦"],
  default: ["⭐", "🎈", "🧩", "🎨", "🪁"],
};

const memoryLabels: Record<string, string> = {
  "😊": "happy face", "😮": "surprised face", "😐": "neutral face", "😄": "smiling face", "🙂": "smile",
  "🧸": "teddy bear", "⚽": "ball", "📘": "book", "🪁": "kite", "🎨": "paint palette",
  "🔔": "bell", "🥁": "drum", "👏": "clap", "📯": "horn", "🎵": "music note",
  "⬆️": "up arrow", "➡️": "right arrow", "⬇️": "down arrow", "⬅️": "left arrow", "⏺️": "center",
  "🌱": "seedling", "🌧️": "rain", "🌿": "plant", "🌸": "flower", "🍎": "apple",
  "1️⃣": "one", "2️⃣": "two", "3️⃣": "three", "4️⃣": "four", "5️⃣": "five",
  "🔴": "red circle", "🔵": "blue circle", "🟢": "green circle", "🟡": "yellow circle", "🟣": "purple circle",
  "🔺": "triangle", "🟦": "square", "⚪": "circle", "⭐": "star", "🔷": "diamond",
  "🐶": "dog", "🐱": "cat", "🐰": "rabbit", "🐸": "frog", "🐦": "bird",
  "🎈": "balloon", "🧩": "puzzle", "🪁": "kite",
  CAT: "cat", SUN: "sun", TREE: "tree", BALL: "ball", BIRD: "bird",
};

const sqMemoryLabels: Record<string, string> = {
  "happy face": "fytyrë e lumtur", "surprised face": "fytyrë e befasuar", "neutral face": "fytyrë neutrale",
  "smiling face": "fytyrë duke buzëqeshur", smile: "buzëqeshje",
  "teddy bear": "arush pelushi", ball: "top", book: "libër", kite: "balonë", "paint palette": "paletë ngjyrash",
  bell: "zile", drum: "daulle", clap: "duartrokitje", horn: "bori", "music note": "notë muzikore",
  "up arrow": "shigjetë lart", "right arrow": "shigjetë djathtas", "down arrow": "shigjetë poshtë",
  "left arrow": "shigjetë majtas", center: "qendër",
  seedling: "filiz", rain: "shi", plant: "bimë", flower: "lule", apple: "mollë",
  one: "një", two: "dy", three: "tre", four: "katër", five: "pesë",
  "red circle": "rreth i kuq", "blue circle": "rreth i kaltër", "green circle": "rreth i gjelbër",
  "yellow circle": "rreth i verdhë", "purple circle": "rreth vjollcë",
  triangle: "trekëndësh", square: "katror", circle: "rreth", star: "yll", diamond: "romb",
  dog: "qen", cat: "mace", rabbit: "lepur", frog: "bretkosë", bird: "zog",
  balloon: "tullumbace", puzzle: "puzzle", sun: "diell", tree: "pemë",
};

const SQ_SUPPORT: Record<string, string> = { high: "i lartë", moderate: "i mesëm", low: "i ulët" };
const SQ_STAGE: Record<string, string> = {
  stabilize: "stabilizim", build: "ndërtim", generalize: "përgjithësim", stretch: "zgjerim",
};

export default function MemoryEngine({ game, onInteraction, onComplete }: Props) {
  const { lang } = useLanguage();
  const sq = lang === "sq";
  const { difficulty, supportLevel, readinessStage } = getAdaptiveGameConfig(game);
  const theme = String(game.config.theme || "default");
  const items = useMemo(
    () => (Array.isArray(game.config.cardItems) ? (game.config.cardItems as string[]) : memoryThemes[theme] || memoryThemes.default),
    [game.config.cardItems, theme]
  );
  const adaptiveCount = difficulty === "easy" || supportLevel === "high" ? 3 : difficulty === "medium" ? 4 : 5;
  const configuredCount = Number(game.config.items || 0);
  const itemCount = Math.min(adaptiveCount, configuredCount > 0 ? configuredCount : adaptiveCount, items.length);
  const visibleItems = useMemo(() => items.slice(0, itemCount), [itemCount, items]);
  const answerIndex = difficulty === "hard" && supportLevel === "light" ? visibleItems.length - 1 : Math.min(2, visibleItems.length - 1);
  const answer = visibleItems[answerIndex];
  const choices = useMemo(() => shuffleItems(visibleItems), [visibleItems]);
  const rec = useMemo(() => createSessionRecorder(game.id), [game.id]);
  const [phase, setPhase] = useState<"show" | "quiz">("show");
  const [previewCount, setPreviewCount] = useState(0);
  const [wrongPicks, setWrongPicks] = useState<string[]>([]);
  const [errors, setErrors] = useState(0);
  const [feedback, setFeedback] = useState("");
  const finishedRef = useRef(false);

  const labelFor = (item: string) => {
    const label = memoryLabels[item] || item;
    return sq ? sqMemoryLabels[label] || label : label;
  };

  useEffect(() => {
    rec.event("replay_memory_board_initialized", "Memory board captured", { items: visibleItems, choices, answerIndex });
    rec.mark();
    const timer = window.setTimeout(() => {
      rec.mark();
      rec.event("replay_memory_phase", "Memory quiz began", { phase: "quiz", previewCount });
      setPhase("quiz");
    }, supportLevel === "high" ? 2400 : supportLevel === "light" ? 1400 : 1800);
    return () => window.clearTimeout(timer);
  }, [rec, supportLevel, visibleItems, choices, answerIndex, previewCount]);

  const handleSelect = (item: string) => {
    if (finishedRef.current || phase !== "quiz" || wrongPicks.includes(item)) return;
    onInteraction();
    const positionIndex = choices.indexOf(item);
    const isCorrect = item === answer;
    rec.event("replay_memory_choice", "Memory choice selected", { item, positionIndex, correct: isCorrect });
    rec.trial({
      stimulus: `memory-position:${answerIndex + 1}`,
      correct: isCorrect,
      positionIndex,
      choiceCount: choices.length,
      prompted: false,
      options: choices,
    });

    if (!isCorrect) {
      setErrors((value) => value + 1);
      setWrongPicks((current) => [...current, item]);
      setFeedback(sq ? "Jo tamam. Mund të provosh një figurë tjetër." : "Not quite. You can try another picture.");
      rec.event("incorrect_response", "An incorrect choice was made; other choices remained available.");
      return;
    }

    finishedRef.current = true;
    const totalAttempts = errors + 1;
    const metrics = {
      completedSuccessfully: true,
      trials: 0,
      correctTrials: 0,
      errors: 0,
      accuracy: 0,
      observations: [
        "Child selected the item shown at position " + (answerIndex + 1) + " after " + totalAttempts + " in-game choice(s).",
        "Individual choices, including revisions after an incorrect selection, remain in the session trace; this single activity is not a measure of memory ability or clinical progress.",
      ],
    };
    onComplete(0, undefined, withTrace(rec, metrics));
  };

  return (
    <div className="max-w-lg mx-auto text-center">
      <p className="mb-2 text-xs text-muted-foreground">
        {sq
          ? `Mbështetja: ${SQ_SUPPORT[supportLevel] || supportLevel} · Faza: ${SQ_STAGE[readinessStage] || readinessStage}`
          : `Support: ${supportLevel} · Stage: ${readinessStage}`}
      </p>
      {phase === "show" ? (
        <div className="rounded-2xl bg-muted p-8">
          <p className="mb-4 text-sm text-muted-foreground">{sq ? "Mbaji mend këto figura" : "Remember these items"}</p>
          <div className="flex flex-wrap justify-center gap-4" aria-label={sq ? "Figurat për t'u mbajtur mend" : "Items to remember"}>
            {visibleItems.map((item, index) => (
              <span key={`${item}-${index}`} aria-label={labelFor(item)} className="text-4xl">{item}</span>
            ))}
          </div>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <button type="button" onClick={() => { if (finishedRef.current) return; onInteraction(); rec.event("memory_preview_hidden", "Child chose to hide the memory board"); setPhase("quiz"); }} className="touch-target rounded-xl bg-primary px-5 py-3 font-semibold text-primary-foreground">
              {sq ? "Fshihi figurat" : "Hide pictures now"}
            </button>
            <button type="button" onClick={() => { if (finishedRef.current) return; finishedRef.current = true; onInteraction(); rec.event("child_requested_stop", "Child chose to stop memory activity"); onComplete(0, undefined, withTrace(rec, { completedSuccessfully: false, trials: 0, correctTrials: 0, errors: 0, accuracy: 0, observations: ["Child chose to stop during the preview; no memory performance was scored."] })); }} className="touch-target rounded-xl border border-border bg-card px-5 py-3 font-semibold">
              {sq ? "Ndalo për tani" : "Stop for now"}
            </button>
          </div>
        </div>
      ) : (
        <div className="rounded-2xl bg-muted p-8">
          <p className="mb-4 text-sm font-semibold text-foreground">
            {sq ? `Cila figurë ishte në pozicionin ${answerIndex + 1}?` : `Which item was ${answerIndex + 1}${answerIndex === 0 ? "st" : answerIndex === 1 ? "nd" : answerIndex === 2 ? "rd" : "th"}?`}
          </p>
          <p role="status" aria-live="polite" className="mb-3 min-h-6 text-sm text-muted-foreground">
            {feedback || (sq ? "Zgjidh figurën që mban mend." : "Choose the picture you remember.")}
          </p>
          <div className="mb-4 flex flex-wrap justify-center gap-3">
            <button type="button" onClick={() => { if (finishedRef.current) return; onInteraction(); setWrongPicks([]); setFeedback(""); setPhase("show"); setPreviewCount((value) => value + 1); rec.event("memory_preview_replayed", "Child requested to see the memory board again"); }} className="touch-target rounded-xl border border-border bg-card px-4 py-3 font-semibold">
              {sq ? "Shfaq figurat përsëri" : "Show pictures again"}
            </button>
            <button type="button" onClick={() => { if (finishedRef.current) return; finishedRef.current = true; onInteraction(); rec.event("child_requested_stop", "Child chose to stop memory activity"); onComplete(0, undefined, withTrace(rec, { completedSuccessfully: false, trials: 0, correctTrials: 0, errors: 0, accuracy: 0, observations: ["Child chose to stop during recall; no memory performance was scored."] })); }} className="touch-target rounded-xl border border-border bg-card px-4 py-3 font-semibold">
              {sq ? "Ndalo për tani" : "Stop for now"}
            </button>
          </div>
          <div className="grid grid-cols-2 gap-3">
            {choices.map((item) => {
              const disabled = wrongPicks.includes(item);
              return (
                <button
                  key={item}
                  type="button"
                  aria-label={sq ? `Zgjidh ${labelFor(item)}` : `Choose ${labelFor(item)}`}
                  disabled={disabled}
                  onClick={() => handleSelect(item)}
                  className="touch-target rounded-xl border-2 border-border bg-card p-4 text-3xl transition-colors hover:border-primary disabled:cursor-not-allowed disabled:opacity-40"
                >
                  {item}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
