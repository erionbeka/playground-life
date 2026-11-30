import { useEffect, useMemo, useRef, useState } from "react";
import { GameConfig } from "@/data/games";
import { useLanguage } from "@/context/LanguageContext";
import { motion } from "framer-motion";
import { getAdaptiveGameConfig } from "@/lib/gameProgression";
import { emojiFor } from "@/lib/gameAssets";
import { createSessionRecorder } from "@/lib/gameAnalytics";
import { buildCompletionMetrics, masteryForSupport, withTrace } from "../gameCompletion";

interface Props {
  game: GameConfig;
  onInteraction: () => void;
  onComplete: (score: number, socialScore?: number, metrics?: import("../gameCompletion").GameCompletionMetrics) => void;
}

const themeSymbols: Record<string, string[]> = {
  colors: ["Red", "Blue", "Yellow", "Green"],
  shapes: ["Triangle", "Square", "Circle", "Star"],
  sounds: ["Bell", "Drum", "Clap", "Horn"],
  animals: ["Dog", "Cat", "Rabbit", "Frog"],
  numbers: ["1", "2", "3", "4"],
  patterns: ["Star", "Moon", "Sun", "Rainbow"],
  "dance moves": ["Step", "Turn", "Clap", "Reach"],
  "musical notes": ["Do", "Re", "Mi", "Fa"],
  emotions: ["Happy", "Surprised", "Sad", "Excited"],
  actions: ["Run", "Jump", "Roll", "Walk"],
  vehicles: ["Car", "Bike", "Train", "Rocket", "Bus"],
  foods: ["Apple", "Banana", "Berry", "Carrot", "Bread"],
  seasons: ["Spring", "Summer", "Fall", "Winter"],
  "daily routine": ["Wake", "Wash", "Dress", "Eat", "Leave"],
  "story order": ["Start", "Problem", "Try", "Solution", "Finish"],
  "morning routine": ["Wake", "Wash", "Dress", "Eat"],
  "getting dressed": ["Shirt", "Pants", "Socks", "Shoes"],
  "brushing teeth": ["Brush", "Paste", "Scrub", "Rinse"],
  "eating meals": ["Plate", "Food", "Bite", "Clean"],
  "washing hands": ["Water", "Soap", "Rub", "Dry"],
  "bedtime steps": ["PJs", "Brush", "Story", "Sleep"],
  "packing a bag": ["Bag", "Book", "Snack", "Zip"],
  "setting the table": ["Plate", "Cup", "Fork", "Napkin"],
  "tidying up": ["Pick", "Sort", "Put", "Done"],
  "going shopping": ["List", "Cart", "Pay", "Bag"],
  default: ["Red", "Blue", "Yellow", "Green"],
};

const SQ_SYMBOL_LABELS: Record<string, string> = {
  Red: "E kuqe", Blue: "E kaltër", Yellow: "E verdhë", Green: "E gjelbër",
  Triangle: "Trekëndësh", Square: "Katror", Circle: "Rreth", Star: "Yll",
  Bell: "Zile", Drum: "Daulle", Clap: "Duartrokitje", Horn: "Bori",
  Dog: "Qen", Cat: "Mace", Rabbit: "Lepur", Frog: "Bretkosë",
  Moon: "Hënë", Sun: "Diell", Rainbow: "Ylber",
  Step: "Hap", Turn: "Rrotullim", Reach: "Shtrirje",
  Happy: "I/e lumtur", Surprised: "I/e befasuar", Sad: "I/e mërzitur", Excited: "I/e entuziazmuar",
  Run: "Vrapo", Jump: "Kërce", Roll: "Rrotullohu", Walk: "Ec",
  Car: "Makinë", Bike: "Biçikletë", Train: "Tren", Rocket: "Raketë", Bus: "Autobus",
  Apple: "Mollë", Banana: "Banane", Berry: "Manaferrë", Carrot: "Karotë", Bread: "Bukë",
  Spring: "Pranverë", Summer: "Verë", Fall: "Vjeshtë", Winter: "Dimër",
  Wake: "Zgjohu", Wash: "Lahu", Dress: "Vishu", Eat: "Ha", Leave: "Nisu",
  Start: "Fillimi", Problem: "Problemi", Try: "Provo", Solution: "Zgjidhja", Finish: "Përfundimi",
  Shirt: "Këmishë", Pants: "Pantallona", Socks: "Çorape", Shoes: "Këpucë",
  Brush: "Furçë", Paste: "Pastë", Scrub: "Fërko", Rinse: "Shpëlaj",
  Plate: "Pjatë", Food: "Ushqim", Bite: "Kafshatë", Clean: "Pastro",
  Water: "Ujë", Soap: "Sapun", Rub: "Fërko", Dry: "Thaje",
  PJs: "Pizhame", Story: "Tregim", Sleep: "Fli",
  Bag: "Çantë", Book: "Libër", Snack: "Zamër", Zip: "Mbylle",
  Cup: "Gotë", Fork: "Pirun", Napkin: "Pecetë",
  Pick: "Mblidh", Sort: "Rendit", Put: "Vendos", Done: "U krye",
  List: "Listë", Cart: "Karrocë", Pay: "Paguaj",
};

const SQ_SUPPORT: Record<string, string> = {
  high: "i lartë", moderate: "i mesëm", low: "i ulët",
};
const SQ_STAGE: Record<string, string> = {
  stabilize: "stabilizim", build: "ndërtim", generalize: "përgjithësim", stretch: "zgjerim",
};

export default function SequenceEngine({ game, onInteraction, onComplete }: Props) {
  const { lang } = useLanguage();
  const sq = lang === "sq";
  const { supportLevel, readinessStage } = getAdaptiveGameConfig(game);
  const requestedLengthValue = Number(game.config.length || game.config.steps || 4);
  const requestedLength = Number.isFinite(requestedLengthValue) ? Math.floor(requestedLengthValue) : 4;
  const theme = String(game.config.theme || "default");
  const base = themeSymbols[theme] || themeSymbols.default;
  // Never repeat a theme item merely to satisfy an overlong catalog length.
  // Some themes (for example seasons) have only four distinct concepts.
  const length = Math.min(Math.max(1, Math.floor(requestedLength)), base.length);
  const sequence = useMemo(() => base.slice(0, length), [base, length]);
  const labelFor = (symbol: string) => sq ? SQ_SYMBOL_LABELS[symbol] || symbol : symbol;
  const [phase, setPhase] = useState<"watch" | "repeat">("watch");
  const [progress, setProgress] = useState(0);
  const [mistakes, setMistakes] = useState(0);
  const [correctAttempts, setCorrectAttempts] = useState(0);
  const [flashIndex, setFlashIndex] = useState(0);
  const [feedback, setFeedback] = useState(sq ? "Shiko me kujdes, pastaj përsërite çdo hap." : "Watch carefully, then repeat each step.");
  const completedRef = useRef(false);
  const rec = useMemo(() => createSessionRecorder(game.id), [game.id]);

  useEffect(() => {
    rec.event("replay_sequence_board_initialized", "Sequence board captured", { items: sequence, choices: base });
  }, [base, rec, sequence]);

  useEffect(() => {
    if (phase !== "watch") return;
    if (flashIndex >= sequence.length) {
      const timer = window.setTimeout(() => {
        rec.mark();
        setPhase("repeat");
      }, 500);
      return () => window.clearTimeout(timer);
    }

    const timer = window.setTimeout(() => {
      setFlashIndex((value) => value + 1);
    }, supportLevel === "high" ? 850 : 700);

    return () => window.clearTimeout(timer);
  }, [flashIndex, phase, rec, sequence.length, supportLevel]);

  const handlePick = (symbol: string) => {
    if (phase !== "repeat") return;
    onInteraction();

    const isCorrect = symbol === sequence[progress];
    rec.trial({
      stimulus: `sequence-position:${progress + 1}`,
      correct: isCorrect,
      positionIndex: base.indexOf(symbol),
      choiceCount: base.length,
      prompted: false,
      options: base,
    });
    rec.event("replay_sequence_choice", "Sequence choice recorded", {
      position: progress,
      symbol,
      correct: isCorrect,
    });

    if (isCorrect) {
      const next = progress + 1;
      setCorrectAttempts((value) => value + 1);
      if (next >= sequence.length) {
        if (completedRef.current) return;
        completedRef.current = true;
        const totalCorrect = correctAttempts + 1;
        const trials = totalCorrect + mistakes;
        const metrics = buildCompletionMetrics({
          trials,
          correctTrials: totalCorrect,
          errors: mistakes,
          masteryThreshold: masteryForSupport(supportLevel),
          attemptsBySkill: { sequencing: trials, workingMemory: trials },
          observations: [
            sq ? `U riprodhua një sekuencë me ${sequence.length} hapa.` : `Reproduced a ${sequence.length}-step sequence.`,
            mistakes > 0
              ? (sq ? `U bënë ${mistakes} zgjedhje të pasakta para përfundimit.` : `Made ${mistakes} incorrect sequence choice${mistakes === 1 ? "" : "s"} before completing it.`)
              : (sq ? "U riprodhuan të gjithë hapat pa zgjedhje të pasakta." : "Reproduced every sequence step without an incorrect choice."),
          ],
        });
        onComplete(metrics.accuracy, undefined, withTrace(rec, metrics));
        return;
      }
      setProgress(next);
      setFeedback(sq ? "Shumë mirë! Vazhdo të kujtosh." : "Good remembering. Keep going.");
      rec.mark();
      return;
    }

    setMistakes((value) => value + 1);
    setFeedback(sq ? "Nuk është kjo. Le ta provojmë përsëri." : "Not quite. Let's try the pattern again.");
    rec.event("incorrect_response", `Selected ${symbol} at sequence position ${progress + 1}.`);
    rec.mark();
    setProgress(supportLevel === "high" ? Math.max(0, progress - 1) : 0);
  };

  return (
    <div className="max-w-lg mx-auto text-center">
      <p className="text-sm text-muted-foreground mb-3">
        {phase === "watch"
          ? (sq ? "Shiko sekuencën" : "Watch the pattern")
          : (sq ? `Hapi ${Math.min(progress + 1, sequence.length)} nga ${sequence.length}` : `Step ${Math.min(progress + 1, sequence.length)} of ${sequence.length}`)}
      </p>
      <p className="text-xs text-muted-foreground mb-2">
        {sq
          ? `Mbështetja: ${SQ_SUPPORT[supportLevel] || supportLevel} · Faza: ${SQ_STAGE[readinessStage] || readinessStage}`
          : `Support: ${supportLevel} · Stage: ${readinessStage}`}
      </p>
      {phase === "repeat" && (
        <p className="mb-4 text-sm text-muted-foreground" role="status" aria-live="polite" data-testid="sequence-feedback">
          {feedback}
        </p>
      )}

      <div className="bg-muted rounded-2xl p-6 mb-4">
        <div className="flex justify-center gap-3 flex-wrap mb-6 min-h-16">
          {sequence.map((symbol, index) => (
            <motion.div
              key={`${symbol}-${index}`}
              data-testid="sequence-symbol"
              data-sequence-symbol={symbol}
              animate={phase === "watch" && index === flashIndex ? { scale: 1.2, opacity: 1 } : { scale: 1, opacity: phase === "watch" && index > flashIndex ? 0.3 : 0.8 }}
              className="flex min-w-14 flex-col items-center gap-1"
            >
              {phase === "watch" || index < progress || supportLevel === "high" ? (
                <>
                  <span className="text-4xl" aria-hidden="true">{emojiFor(symbol) || symbol}</span>
                  <span className="text-xs font-bold text-foreground">{labelFor(symbol)}</span>
                </>
              ) : "•"}
            </motion.div>
          ))}
        </div>

        {phase === "repeat" && (
          <div className="grid grid-cols-4 gap-3">
            {base.map((symbol) => (
              <button key={symbol} onClick={() => handlePick(symbol)} className="bg-card border-2 border-border rounded-xl p-3 text-3xl touch-target hover:border-primary transition-colors flex flex-col items-center gap-1">
                <span aria-hidden="true">{emojiFor(symbol) || symbol}</span>
                <span className="text-xs font-bold text-foreground">{labelFor(symbol)}</span>
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
