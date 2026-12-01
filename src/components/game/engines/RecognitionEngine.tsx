import { useEffect, useMemo, useState, useRef } from "react";
import { GameConfig } from "@/data/games";
import { useLanguage } from "@/context/LanguageContext";
import { shuffleItems } from "@/lib/shuffle";
import { getAdaptiveGameConfig } from "@/lib/gameProgression";
import LearningLabel from "../LearningLabel";
import RoundProgress from "../RoundProgress";
import { speak } from "@/lib/speech";
import { createSessionRecorder } from "@/lib/gameAnalytics";
import { buildCompletionMetrics, masteryForSupport, withTrace } from "../gameCompletion";

interface Props {
  game: GameConfig;
  onInteraction: () => void;
  onComplete: (score: number, socialScore?: number, metrics?: import("../gameCompletion").GameCompletionMetrics) => void;
}

const SQ_TARGETS: Record<string, string> = {
  "red things": "Zgjidh sendet me ngjyrë të kuqe", "blue things": "Zgjidh sendet me ngjyrë të kaltër",
  "round objects": "Zgjidh sendet e rrumbullakëta", "square objects": "Zgjidh sendet katrore",
  "learn animals": "Gjej figurat e kafshëve", "learn emotions": "Gjej figurat me fytyra",
  "learn colors": "Gjej rrathët me ngjyra", "learn shapes": "Gjej format",
  "rainbow sort": "Zgjidh ngjyrat e ylberit", "shape shadows": "Zgjidh hijet e formave",
  "color mixing": "Zgjidh ngjyrat e përziera", "pattern fill": "Zgjidh pjesët e modelit që përsëritet",
  "shape puzzle": "Zgjidh format e enigmës", "color match": "Zgjidh ngjyrat që përputhen",
  "triangle hunt": "Gjej trekëndëshat", "symmetry mirror": "Zgjidh çiftet simetrike",
};
const SQ_ITEMS: Record<string, string> = {
  Red: "E kuqe", Orange: "Portokalli", Yellow: "E verdhë", Green: "E gjelbër", Blue: "E kaltër",
  Book: "Libër", Triangle: "Trekëndësh", Square: "Katror", Circle: "Rreth", Diamond: "Romb",
  Tree: "Pemë", Car: "Makinë", Fish: "Peshk", Leaf: "Gjethe", Purple: "Vjollcë",
  "🐶": "Qen", "🐱": "Mace", "🐸": "Bretkosë", "🐰": "Lepur", "🍎": "Mollë", "🚗": "Makinë",
  "🍓": "Luleshtrydhe", "🌹": "Trëndafil", "🫐": "Boronicë", "🐟": "Peshk", "🍋": "Limon",
  "⚽": "Top", "🟡": "Rreth i verdhë", "🍪": "Biskotë", "📘": "Libër", "🧱": "Tullë", "🔺": "Trekëndësh",
  "🟦": "Katror blu", "⬜": "Katror i bardhë", "📦": "Kuti", "🍊": "Portokall", "🌙": "Hënë",
  "😊": "Fytyrë 1", "😮": "Fytyrë 2", "😢": "Fytyrë 3", "😡": "Fytyrë 4",
  "🔴": "Rreth i kuq", "🔵": "Rreth i kaltër", "🟢": "Rreth i gjelbër", "🌼": "Lule",
};
const themeTargets: Record<string, { target: string; items: string[]; correctItems: string[] }> = {
  "red things": { target: "Pick the red things", items: ["🍎", "🚗", "🍓", "🔵", "🌹", "🟢"], correctItems: ["🍎", "🚗", "🍓", "🌹"] },
  "blue things": { target: "Pick the blue things", items: ["🫐", "🐟", "🔵", "🍋", "🍎", "🟡"], correctItems: ["🫐", "🐟", "🔵"] },
  "round objects": { target: "Pick the round objects", items: ["⚽", "🟡", "🍪", "📘", "🧱", "🔺"], correctItems: ["⚽", "🟡", "🍪"] },
  "square objects": { target: "Pick the square objects", items: ["🟦", "⬜", "📦", "⚽", "🍊", "🌙"], correctItems: ["🟦", "⬜", "📦"] },
  "learn animals": { target: "Tap the animals", items: ["🐶", "🚗", "🐱", "🐸", "🎈", "🐰"], correctItems: ["🐶", "🐱", "🐸", "🐰"] },
  "learn emotions": { target: "Tap the faces showing emotions", items: ["😊", "😮", "📘", "😢", "🧩", "😡"], correctItems: ["😊", "😮", "😢", "😡"] },
  "learn colors": { target: "Tap the color circles", items: ["🔴", "🔵", "🟢", "🍎", "🚗", "🌼"], correctItems: ["🔴", "🔵", "🟢"] },
  "learn shapes": { target: "Tap the shapes", items: ["🔺", "🟦", "⭐", "🍎", "🚗", "🌼"], correctItems: ["🔺", "🟦", "⭐"] },
  "rainbow sort": { target: "Pick the rainbow colors", items: ["Red", "Orange", "Yellow", "Green", "Blue", "Book"], correctItems: ["Red", "Orange", "Yellow", "Green", "Blue"] },
  "shape shadows": { target: "Pick the shape shadows", items: ["Triangle", "Square", "Circle", "Diamond", "Tree", "Car"], correctItems: ["Triangle", "Square", "Circle", "Diamond"] },
  "color mixing": { target: "Pick the mixed colors", items: ["Purple", "Green", "Orange", "Red", "Blue", "Yellow"], correctItems: ["Purple", "Green", "Orange"] },
  "pattern fill": { target: "Pick the repeating pattern pieces", items: ["AB", "BA", "AAB", "BBA", "Car", "Sun"], correctItems: ["AB", "BA", "AAB", "BBA"] },
  "shape puzzle": { target: "Pick the puzzle shapes", items: ["Triangle", "Square", "Circle", "Diamond", "Fish", "Leaf"], correctItems: ["Triangle", "Square", "Circle", "Diamond"] },
  "color match": { target: "Pick the color matches", items: ["Red", "Blue", "Green", "Yellow", "Dog", "Cup"], correctItems: ["Red", "Blue", "Green", "Yellow"] },
  "triangle hunt": { target: "Find the triangles", items: ["Triangle", "Triangle", "Triangle", "Square", "Circle", "Diamond"], correctItems: ["Triangle"] },
  "symmetry mirror": { target: "Pick the mirrored pairs", items: ["||", "<>", "()", "[]", "T", "L"], correctItems: ["||", "<>", "()", "[]"] },
  default: { target: "Pick the matching items", items: ["⭐", "⭐", "🎈", "🧩", "⭐", "🎨"], correctItems: ["⭐"] },
};

export default function RecognitionEngine({ game, onInteraction, onComplete }: Props) {
  const { lang } = useLanguage();
  const sq = lang === "sq";
  const theme = String(game.config.theme || "default");
  const pack = themeTargets[theme] || themeTargets.default;
  const effective = {
    target: sq ? (SQ_TARGETS[theme] || pack.target) : (typeof game.config.target === "string" && game.config.target ? game.config.target : pack.target),
    items: Array.isArray(game.config.items) ? (game.config.items as string[]) : pack.items,
    correctItems: Array.isArray(game.config.correctItems) ? (game.config.correctItems as string[]) : pack.correctItems,
  };
  const { personalized, supportLevel } = getAdaptiveGameConfig(game);
  const correctItems = useMemo(() => {
    if (personalized && supportLevel === "high") return effective.correctItems.slice(0, Math.min(2, effective.correctItems.length));
    return effective.correctItems;
  }, [effective.correctItems, personalized, supportLevel]);
  const correctSet = useMemo(() => new Set(correctItems), [correctItems]);
  const targetItems = useMemo(
    () => effective.items.filter((item) => correctSet.has(item)),
    [correctSet, effective.items]
  );
  const pool = useMemo(() => {
    const wrongItems = effective.items.filter((item) => !correctSet.has(item));
    const wrongLimit = personalized && supportLevel === "high" ? 2 : wrongItems.length;
    return shuffleItems([...targetItems, ...wrongItems.slice(0, wrongLimit)]);
  }, [correctSet, effective.items, personalized, supportLevel, targetItems]);

  const totalCorrect = targetItems.length;
  const [selected, setSelected] = useState<number[]>([]);
  const [correctCount, setCorrectCount] = useState(0);
  const [mistakes, setMistakes] = useState(0);
  const [promptedResponses, setPromptedResponses] = useState(0);
  const [feedback, setFeedback] = useState(sq ? "Zgjidh të gjitha figurat që përputhen." : "Select all the matching items.");
  const completedRef = useRef(false);
  const rec = useMemo(() => createSessionRecorder(game.id), [game.id]);

  useEffect(() => {
    rec.mark();
  }, [rec]);

  const handlePick = (index: number, value: string) => {
    if (selected.includes(index)) return;

    onInteraction();
    const nextSelected = [...selected, index];
    const isCorrect = correctSet.has(value);
    const nextCorrect = correctCount + (isCorrect ? 1 : 0);
    const nextMistakes = mistakes + (isCorrect ? 0 : 1);
    const showPromptCue = (supportLevel === "high" || supportLevel === "moderate") && isCorrect;
    const nextPromptedResponses = promptedResponses + (showPromptCue ? 1 : 0);

    setSelected(nextSelected);
    setCorrectCount(nextCorrect);
    setMistakes(nextMistakes);
    setPromptedResponses(nextPromptedResponses);
    rec.trial({
      stimulus: "recognition:" + theme + ":" + value,
      correct: isCorrect,
      positionIndex: index,
      choiceCount: pool.length,
      prompted: showPromptCue,
      promptLevel: showPromptCue ? "visual" : "independent",
      options: pool,
    });
    rec.mark();

    if (!isCorrect) {
      setFeedback(sq ? "Kjo figurë nuk përputhet. Vazhdo të kërkosh." : "That one does not match. Keep looking.");
      rec.event("incorrect_response", "Selected a non-target item.");
      return;
    }

    setFeedback(sq ? "Po, kjo përputhet." : "Yes, that matches.");
    if (nextCorrect >= totalCorrect && !completedRef.current) {
      completedRef.current = true;
      const trials = nextCorrect + nextMistakes;
      const metrics = buildCompletionMetrics({
        trials,
        correctTrials: nextCorrect,
        errors: nextMistakes,
        masteryThreshold: masteryForSupport(supportLevel),
        promptsNeeded: nextPromptedResponses,
        attemptsBySkill: { visualDiscrimination: trials },
        observations: [
          sq ? `U zgjodhën të gjitha ${totalCorrect} figurat e synuara nga ${pool.length} mundësi.` : "Selected all " + totalCorrect + " target items from " + pool.length + " choices.",
          nextMistakes > 0 ? (sq ? `U zgjodhën ${nextMistakes} figura të tjera para përfundimit.` : "Selected " + nextMistakes + " non-target item" + (nextMistakes === 1 ? "" : "s") + " before completing the activity.") : (sq ? "U zgjodhën të gjitha figurat e synuara pa zgjedhur të tjera." : "Selected every target without selecting a non-target item."),
          supportLevel === "high" || supportLevel === "moderate" ? (sq ? "Në figurat e synuara u shfaqën shenja vizuale me yll." : "Visual star cues were displayed on target items.") : (sq ? "Nuk u shfaqën shenja vizuale për figurat e synuara." : "No visual target cue was displayed."),
        ],
      });
      onComplete(metrics.accuracy, undefined, withTrace(rec, metrics));
    }
  };

  return (
    <div className="mx-auto max-w-lg text-center">
      <div className="mb-4 flex items-center justify-between">
        <LearningLabel game={game} />
        <RoundProgress current={correctCount} total={totalCorrect} />
      </div>

      <div className="mb-6 rounded-2xl border border-border bg-card p-4 shadow-sm flex items-center justify-between">
        <div>
          <p className="text-xs uppercase font-bold tracking-wider text-muted-foreground">{sq ? "Zgjedhja e figurave" : "Picture selection"}</p>
          <p className="text-lg font-display font-bold text-foreground">{effective.target}</p>
        </div>
        <button
          onClick={() => speak(effective.target)}
          className="rounded-xl bg-primary/10 p-3 text-primary hover:bg-primary/20 touch-target"
          aria-label={sq ? "Dëgjo udhëzimin" : "Hear instruction"}
        >
          🔊
        </button>
      </div>

      <p role="status" aria-live="polite" className="mb-3 text-sm text-muted-foreground">{feedback}</p>
      <div className="grid grid-cols-3 gap-3">
        {pool.map((item, index) => {
          const isSelected = selected.includes(index);
          const isTarget = correctSet.has(item);
          const showPromptCue = (supportLevel === "high" || supportLevel === "moderate") && isTarget && !isSelected;

          return (
            <button
              key={`${item}-${index}`}
              onClick={() => handlePick(index, item)}
              aria-label={sq ? (SQ_ITEMS[item] || item) : item}
              aria-pressed={isSelected}
              data-response={isSelected ? (isTarget ? "correct" : "retry") : "unanswered"}
              className={`touch-target relative rounded-2xl border-2 p-6 text-4xl transition-colors ${
                isSelected
                  ? isTarget
                    ? "border-emerald-500/60 bg-emerald-500/10"
                    : "border-amber-500/50 bg-amber-500/10"
                  : showPromptCue
                    ? "border-primary/60 bg-primary/5 shadow-sm"
                    : "border-border bg-card hover:border-primary"
              }`}
            >
              {item}
              {showPromptCue && (
                <span className="absolute -top-2 -right-2 flex h-5 w-5 items-center justify-center rounded-full bg-primary text-[10px] font-bold text-primary-foreground pointer-events-none">
                  ★
                </span>
              )}
            </button>
          );
        })}
      </div>

      <p className="mt-4 text-xs text-muted-foreground">
        {supportLevel === "high" || supportLevel === "moderate" ? (sq ? "💡 Ylli ndihmon për të dalluar figurat e synuara." : "💡 A visual star cue helps identify target pictures.") : (sq ? "Zgjidh të gjitha figurat që përputhen." : "Select all correct matching targets.")}
      </p>
    </div>
  );
}
