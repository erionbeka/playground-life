import { useEffect, useMemo, useRef, useState } from "react";
import { GameConfig } from "@/data/games";
import { shuffleItems } from "@/lib/shuffle";
import { getAdaptiveGameConfig } from "@/lib/gameProgression";
import { createSessionRecorder } from "@/lib/gameAnalytics";
import { buildCompletionMetrics, masteryForSupport, withTrace } from "../gameCompletion";

interface Props {
  game: GameConfig;
  onInteraction: () => void;
  onComplete: (score: number, socialScore?: number, metrics?: import("../gameCompletion").GameCompletionMetrics) => void;
}

// eslint-disable-next-line react-refresh/only-export-components -- Intentional shared utility export; keep the existing module API stable.
export const SORT_ITEM_MAP: Record<string, string[]> = {
  farm: ["🐄", "🐑", "🐓", "🚜"],
  city: ["🏙️", "🚕", "🚦", "🏢"],
  hot: ["☀️", "🔥", "♨️", "🌶️"],
  cold: ["🧊", "❄️", "🥶", "⛄"],
  big: ["🐘", "🚌", "🏠", "🌳"],
  small: ["🐭", "🍓", "🔑", "🪙"],
  living: ["🌳", "🐶", "🦋", "🌻"],
  "non-living": ["🚗", "🪑", "⚽", "📘"],
  day: ["☀️", "🕶️", "🌤️", "🌼"],
  night: ["🌙", "⭐", "🛌", "🦉"],
  healthy: ["🍎", "🥕", "🥦", "💧"],
  unhealthy: ["🍩", "🍟", "🍬", "🥤"],
  land: ["🐘", "🚗", "🌳", "🏠"],
  water: ["🐠", "⛵", "🐳", "🪸"],
  loud: ["🥁", "📣", "🚨", "🦁"],
  quiet: ["🤫", "📚", "🌙", "🕊️"],
  soft: ["🧸", "☁️", "🧣", "🐇"],
  hard: ["🪨", "🔨", "🧱", "🥥"],
  fast: ["🚀", "🏎️", "🐆", "⚡"],
  slow: ["🐢", "🐌", "🕰️", "🚶"],
  indoor: ["🛋️", "🛏️", "📺", "🪴"],
  outdoor: ["🌳", "🛝", "⚽", "🌤️"],
  happy: ["😊", "😄", "🥳", "😁"],
  sad: ["😢", "😭", "😞", "😔"],
  sink: ["🪨", "🔑", "🧱", "🥄"],
  float: ["🛟", "🪵", "🎈", "🧽"],
  wild: ["🦁", "🐘", "🦊", "🐻"],
  domestic: ["🐶", "🐱", "🐔", "🐹"],
  fruits: ["🍎", "🍌", "🍓", "🍇"],
  vegetables: ["🥕", "🥦", "🌽", "🍅"],
  wet: ["💧", "🌊", "☔", "🫧"],
  dry: ["☀️", "🏜️", "🍂", "🧦"],
  toys: ["🧸", "🪁", "🎲", "🪀"],
  toyset: ["🧸", "🪁", "🎲", "🪀"],
  tools: ["🔨", "🪛", "🪚", "🧰"],
  sky: ["☁️", "🌈", "⭐", "🌤️"],
  sweets: ["🍬", "🍭", "🍫", "🍪"],
};

function normalizeCategory(value: string) {
  return value.toLowerCase().replace(/\s+/g, "-");
}

function createItems(normalizedCategories: string[], perCategory: number, authoredMap: Record<string, string[]>) {
  return shuffleItems(
    normalizedCategories.flatMap((category, categoryIndex) => {
      const authored = authoredMap[category] || [];
      const source = authored.length > 0 ? authored : SORT_ITEM_MAP[category] || ["⭐", "🎈", "🧩", "🎨"];
      return source.slice(0, perCategory).map((emoji) => ({ emoji, categoryIndex }));
    })
  );
}

export default function SortingEngine({ game, onInteraction, onComplete }: Props) {
  const authoredMap = useMemo(
    () => (game.config.itemsByCategory as Record<string, string[]> | undefined) ?? {},
    [game.config.itemsByCategory]
  );
  const authoredCategories = useMemo(() => Object.keys(authoredMap), [authoredMap]);
  const categories = useMemo(
    () =>
      authoredCategories.length > 0 ? authoredCategories : (game.config.categories as string[] | undefined) || ["Group A", "Group B"],
    [authoredCategories, game.config.categories]
  );
  const { supportLevel, personalized } = getAdaptiveGameConfig(game);
  const normalized = useMemo(() => categories.map(normalizeCategory), [categories]);
  const categoriesKey = normalized.join("|");
  const showToolHints = normalized.includes("toys") && normalized.includes("tools");
  const categoryVisuals = normalized.map((category) => SORT_ITEM_MAP[category]?.[0] || "🧩");
  const itemsPerCategory = personalized && supportLevel === "high" ? 2 : 4;
  const [items, setItems] = useState(() => createItems(normalized, itemsPerCategory, authoredMap));
  const [index, setIndex] = useState(0);
  const [errors, setErrors] = useState(0);
  const [feedback, setFeedback] = useState<string | null>(null);
  const rec = useMemo(() => createSessionRecorder(game.id), [game.id]);
  const completedRef = useRef(false);

  useEffect(() => {
    const nextItems = createItems(normalized, itemsPerCategory, authoredMap);
    setItems(nextItems);
    rec.event("replay_sorting_board_initialized", "Sorting board captured", {
      categories,
      items: nextItems.map((item) => ({ emoji: item.emoji, categoryIndex: item.categoryIndex })),
    });
    setIndex(0);
    setErrors(0);
    setFeedback(null);
    completedRef.current = false;
  }, [categoriesKey, itemsPerCategory, normalized, authoredMap, categories, rec]);

  useEffect(() => {
    rec.mark();
  }, [index, rec]);

  const current = items[index];

  const handleChoice = (choice: number) => {
    if (!current || completedRef.current) return;
    onInteraction();

    const isCorrect = choice === current.categoryIndex;
    rec.event("replay_sorting_choice", "Sorting category selected", {
      itemIndex: index, emoji: current.emoji, categoryIndex: current.categoryIndex,
      selectedCategoryIndex: choice, correct: isCorrect,
    });
    rec.trial({
      stimulus: `sorting:${current.emoji}`,
      correct: isCorrect,
      positionIndex: choice,
      choiceCount: categories.length,
      prompted: false,
      options: categories,
    });

    if (!isCorrect) {
      setErrors((value) => value + 1);
      setFeedback("Not quite. Let's look again and try another choice.");
      rec.event("incorrect_response", `Selected category ${categories[choice] || "unknown"} for an item from ${categories[current.categoryIndex]}.`);
      return;
    }

    const nextIndex = index + 1;
    setFeedback("That's it. You found the right group.");

    if (nextIndex >= items.length) {
      completedRef.current = true;
      const totalTrials = items.length + errors;
      const metrics = buildCompletionMetrics({
        trials: totalTrials,
        correctTrials: items.length,
        errors,
        masteryThreshold: masteryForSupport(supportLevel),
        attemptsBySkill: { categorization: totalTrials },
        observations: [
          `Sorted ${items.length} items across ${categories.length} categories.`,
          errors > 0 ? `Made ${errors} incorrect categorization attempt${errors === 1 ? "" : "s"} before completing the activity.` : "Sorted every item correctly on the first attempt.",
        ],
      });
      onComplete(metrics.accuracy, undefined, withTrace(rec, metrics));
      return;
    }

    setIndex(nextIndex);
  };

  if (!current) return null;

  return (
    <div className="max-w-lg mx-auto text-center">
      <div className="mb-4">
        <p className="mb-2 text-sm font-semibold text-muted-foreground">Item {index + 1} of {items.length}</p>
        <div className="h-2 overflow-hidden rounded-full bg-muted-foreground/15" role="progressbar" aria-label="Sorting progress" aria-valuemin={0} aria-valuemax={items.length} aria-valuenow={index}>
          <div className="h-full rounded-full bg-primary transition-[width] duration-300" style={{ width: `${(index / items.length) * 100}%` }} />
        </div>
      </div>
      <div className="bg-muted rounded-2xl p-8 mb-4">
        <div className="text-7xl mb-5" data-testid="sorting-current-item" data-category-index={current.categoryIndex}>{current.emoji}</div>
        <p aria-live="polite" role="status" className="mb-4 min-h-6 text-sm font-semibold text-foreground">
          {feedback || "Look at the item. Which group does it belong to?"}
        </p>
        <div className="grid grid-cols-2 gap-3">
          {categories.map((label, categoryIndex) => (
            <button key={label} data-testid={`sorting-category-${categoryIndex}`} onClick={() => handleChoice(categoryIndex)} className="bg-card border-2 border-border rounded-xl p-4 font-semibold text-foreground touch-target hover:border-primary transition-colors">
              <span aria-hidden="true" className="mb-2 block text-3xl">{categoryVisuals[categoryIndex]}</span>
              <span className="block">{label}</span>
            </button>
          ))}
        </div>
        {showToolHints ? (
          <div className="mt-4 space-y-1">
            <p className="text-sm font-semibold text-foreground">play things for fun</p>
            <p className="text-sm font-semibold text-foreground">work tools for building</p>
          </div>
        ) : null}
      </div>
    </div>
  );
}
