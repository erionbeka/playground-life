import { useEffect, useMemo, useRef, useState } from "react";
import { GameConfig } from "@/data/games";
import { useLanguage } from "@/context/LanguageContext";
import { shuffleItems } from "@/lib/shuffle";
import { getAdaptiveGameConfig } from "@/lib/gameProgression";
import { createSessionRecorder } from "@/lib/gameAnalytics";
import { buildCompletionMetrics, masteryForSupport, withTrace } from "../gameCompletion";
import { SORT_ITEM_MAP } from "./sortingData";

interface Props {
  game: GameConfig;
  onInteraction: () => void;
  onComplete: (score: number, socialScore?: number, metrics?: import("../gameCompletion").GameCompletionMetrics) => void;
}

interface SortItem {
  emoji: string;
  categoryIndex: number;
  sourceIndex: number;
}

const CATEGORY_TRANSLATIONS: Record<string, string> = {
  farm: "Fermë", city: "Qytet", hot: "Të nxehta", cold: "Të ftohta",
  big: "Të mëdha", small: "Të vogla", living: "Të gjalla", "non-living": "Jo të gjalla",
  day: "Ditë", night: "Natë", healthy: "Të shëndetshme", unhealthy: "Më rrallë",
  land: "Tokë", water: "Ujë", loud: "Të zhurmshme", quiet: "Të qeta",
  soft: "Të buta", hard: "Të forta", fast: "Të shpejta", slow: "Të ngadalta",
  indoor: "Brenda", outdoor: "Jashtë", happy: "Të gëzuara", sad: "Të trishtuara",
  sink: "Fundosen", float: "Pluskojnë", wild: "Të egra", domestic: "Shtëpiake",
  fruits: "Fruta", vegetables: "Perime", wet: "Të lagura", dry: "Të thata",
  toys: "Lodra", toyset: "Lodra", tools: "Vegla", sky: "Qiell", sweets: "Ëmbëlsira",
};

function normalizeCategory(value: string) {
  return value.toLowerCase().replace(/\\s+/g, "-");
}

function createItems(normalizedCategories: string[], perCategory: number, authoredMap: Record<string, string[]>): SortItem[] {
  return shuffleItems(
    normalizedCategories.flatMap((category, categoryIndex) => {
      const authored = authoredMap[category] || [];
      const source = authored.length > 0 ? authored : SORT_ITEM_MAP[category] || ["⭐", "🎈", "🧩", "🎨"];
      return source.slice(0, perCategory).map((emoji) => ({ emoji, categoryIndex, sourceIndex: -1 }));
    })
  ).map((item, sourceIndex) => ({ ...item, sourceIndex }));
}

function sceneFor(categories: string[], sq: boolean) {
  const keys = new Set(categories);
  if (keys.has("toys") && keys.has("tools")) {
    return {
      title: sq ? "Rregullojmë dhomën e lojës" : "Tidy-up time!",
      instruction: sq ? "Ndihmoji gjërat të gjejnë vendin e tyre në dhomën e lojës." : "Help each thing find its place so the playroom is ready for more fun.",
    };
  }
  if (keys.has("fruits") && keys.has("vegetables")) {
    return {
      title: sq ? "Përgatitim piknikun" : "Picnic preparation",
      instruction: sq ? "Vendosi ushqimet në shportat e duhura për piknik." : "Sort the picnic food into the right baskets.",
    };
  }
  if (keys.has("sky") && keys.has("land") && keys.has("water")) {
    return {
      title: sq ? "Eksplorojmë natyrën" : "Explore the world",
      instruction: sq ? "Gjej vendin ku i përket secila gjë: qiell, tokë apo ujë." : "Find where each thing belongs: sky, land, or water.",
    };
  }
  return {
    title: sq ? "Stacioni i klasifikimit" : "Sorting station",
    instruction: sq ? "Zgjidh vendin ku i përket objekti." : "Choose the place where this item belongs.",
  };
}

export default function SortingEngine({ game, onInteraction, onComplete }: Props) {
  const { lang } = useLanguage();
  const sq = lang === "sq";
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
  const openSorting = game.config.sortingMode === "open";
  const normalized = useMemo(() => categories.map(normalizeCategory), [categories]);
  const categoriesKey = normalized.join("|");
  const baseScene = sceneFor(normalized, sq);
  const scene = openSorting ? { title: sq ? "Krijo koleksionet e tua" : "Make your own collections", instruction: sq ? "Vendosi gjërat aty ku mendon se përshtaten. Mund ta ndryshosh mendjen ose ta përfundosh kur të duash." : "Put each thing wherever you think it belongs. You can change your mind or finish whenever you like." } : baseScene;
  const categoryLabels = categories.map((label, index) => {
    const key = normalized[index];
    return sq ? CATEGORY_TRANSLATIONS[key] || label : label.charAt(0).toUpperCase() + label.slice(1);
  });
  const categoryVisuals = normalized.map((category) => SORT_ITEM_MAP[category]?.[0] || "🧩");
  const itemsPerCategory = personalized && supportLevel === "high" ? 2 : 4;
  const [items, setItems] = useState<SortItem[]>(() => createItems(normalized, itemsPerCategory, authoredMap));
  const [sortedItems, setSortedItems] = useState<SortItem[]>([]);
  const [selectedPlacedItemIndex, setSelectedPlacedItemIndex] = useState<number | null>(null);
  const [index, setIndex] = useState(0);
  const [errors, setErrors] = useState(0);
  const [feedback, setFeedback] = useState<string | null>(null);
  const rec = useMemo(() => createSessionRecorder(game.id), [game.id]);
  const completedRef = useRef(false);

  useEffect(() => {
    const nextItems = createItems(normalized, itemsPerCategory, authoredMap);
    setItems(nextItems);
    setSortedItems([]);
    setSelectedPlacedItemIndex(null);
    rec.event("replay_sorting_board_initialized", "Sorting destinations initialized.", {
      categories,
      items: nextItems.map((item) => ({ emoji: item.emoji, categoryIndex: item.categoryIndex })),
      scene: categoriesKey,
    });
    setIndex(0);
    setErrors(0);
    setFeedback(null);
    completedRef.current = false;
  }, [categoriesKey, itemsPerCategory, normalized, authoredMap, categories, rec, openSorting]);

  useEffect(() => {
    rec.mark();
  }, [index, rec]);

  const current = items[index];

  const finishOpenSorting = () => {
    if (!openSorting || completedRef.current) return;
    onInteraction();
    completedRef.current = true;
    rec.event("sorting_open_collection_finished", "The child chose to finish an open-ended collection activity.", { placedItems: sortedItems.map((item) => ({ emoji: item.emoji, destinationIndex: item.categoryIndex, destination: categoryLabels[item.categoryIndex] })), unplacedItemCount: Math.max(0, items.length - index), totalItems: items.length });
    const metrics = withTrace(rec, { completedSuccessfully: true, trials: 0, correctTrials: 0, errors: 0, accuracy: 0, score: 0, observations: [
      `Placed ${sortedItems.length} items into ${categories.length} self-selected collections.`,
      "The child could choose any destination; no category correctness or mastery was scored.",
      `The child finished with ${Math.max(0, items.length - index)} items unplaced; leaving items aside is a valid participation choice.`,
    ] });
    onComplete(0, undefined, metrics);
  };

  const undoOpenPlacement = () => {
    if (!openSorting || completedRef.current || sortedItems.length === 0) return;
    onInteraction();
    const last = sortedItems[sortedItems.length - 1];
    setSortedItems((previous) => previous.slice(0, -1));
    setIndex((previous) => Math.max(0, previous - 1));
    setFeedback(sq ? "U kthye sendi i fundit. Mund ta vendosësh diku tjetër." : "Last item returned. You can place it somewhere else.");
    rec.event("sorting_open_placement_undone", "The last open-ended sorting placement was undone.", { emoji: last.emoji, destinationIndex: last.categoryIndex });
  };

  const handleChoice = (choice: number) => {
    if (completedRef.current || (!current && !(openSorting && selectedPlacedItemIndex !== null))) return;
    onInteraction();

    if (openSorting) {
      if (selectedPlacedItemIndex !== null) {
        const selectedItem = sortedItems.find((item) => item.sourceIndex === selectedPlacedItemIndex);
        if (!selectedItem) {
          setSelectedPlacedItemIndex(null);
          return;
        }
        const fromDestination = selectedItem.categoryIndex;
        setSortedItems((previous) => previous.map((item) => item.sourceIndex === selectedPlacedItemIndex ? { ...item, categoryIndex: choice } : item));
        setSelectedPlacedItemIndex(null);
        rec.event("sorting_open_item_moved", "The child moved a previously placed item to another self-selected collection.", {
          itemIndex: selectedItem.sourceIndex, emoji: selectedItem.emoji,
          fromDestinationIndex: fromDestination, fromDestination: categoryLabels[fromDestination],
          toDestinationIndex: choice, toDestination: categoryLabels[choice],
        });
        setFeedback(sq ? "U ndryshua vendi i sendit." : "Item moved to its new collection.");
        return;
      }
      const placedItem = { ...current, categoryIndex: choice };
      const nextSorted = [...sortedItems, placedItem];
      setSortedItems(nextSorted);
      rec.event("sorting_open_item_placed", "The child placed an item in a self-selected collection.", { itemIndex: current.sourceIndex, emoji: current.emoji, destinationIndex: choice, destination: categoryLabels[choice], placementCount: nextSorted.length });
      setFeedback(sq ? "U vendos! Mund ta ndryshosh nëse dëshiron." : "Placed! Select it later to move it if you change your mind.");
      setIndex((previous) => previous + 1);
      return;
    }

    const isCorrect = choice === current.categoryIndex;
    rec.event("replay_sorting_choice", "A destination was selected for the current item.", {
      itemIndex: index, emoji: current.emoji, categoryIndex: current.categoryIndex,
      selectedCategoryIndex: choice, correct: isCorrect,
    });
    rec.trial({
      stimulus: `sorting:${current.emoji}`,
      correct: isCorrect,
      positionIndex: choice,
      choiceCount: categories.length,
      prompted: false,
      options: categoryLabels,
    });

    if (!isCorrect) {
      setErrors((value) => value + 1);
      setFeedback(sq ? "Ky vend nuk duket i duhuri. Provo një tjetër." : "Not quite — that place doesn't look right. You can try another one.");
      rec.event("incorrect_response", `Selected destination ${categories[choice] || "unknown"} for an item from ${categories[current.categoryIndex]}.`);
      return;
    }

    const nextSorted = [...sortedItems, current];
    setSortedItems(nextSorted);
    rec.event("sorting_item_delivered", "The item was placed in its destination.", {
      itemIndex: index, emoji: current.emoji, destinationIndex: choice,
      destination: categories[choice], destinationItemCount: nextSorted.filter((item) => item.categoryIndex === choice).length,
    });
    setFeedback(sq ? "U vendos! Vendi yt po mbushet." : "All set! Your place is filling up.");
    const nextIndex = index + 1;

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
          `Placed ${items.length} items into ${categories.length} destinations in the ${scene.title} activity.`,
          errors > 0 ? `Made ${errors} incorrect destination choice(s) before placing the items.` : "Placed every item in its destination without a recorded mismatch.",
          "Evidence describes in-game destination choices only; it does not establish real-world categorization ability.",
        ],
      });
      onComplete(metrics.accuracy, undefined, withTrace(rec, metrics));
      return;
    }

    setIndex(nextIndex);
  };

  const selectPlacedItem = (sourceIndex: number) => {
    if (!openSorting || completedRef.current) return;
    const next = selectedPlacedItemIndex === sourceIndex ? null : sourceIndex;
    setSelectedPlacedItemIndex(next);
    setFeedback(next === null ? (sq ? "Përzgjedhja u anulua." : "Item selection cleared.") : (sq ? "Zgjidhe koleksionin ku dëshiron ta zhvendosësh." : "Choose a collection below to move this item."));
    rec.event("sorting_open_item_selected", "A previously placed item was selected for moving.", { itemIndex: sourceIndex, action: next === null ? "deselected" : "selected" });
  };

  if (!current) {
    if (!openSorting) return null;
    return <div className="mx-auto max-w-3xl text-center" data-testid="sorting-open-finished-state">
      <h2 className="text-2xl font-extrabold text-foreground">{sq ? "Koleksionet e tua janë gati" : "Your collections are ready"}</h2>
      <p className="mt-2 text-sm text-muted-foreground">{sq ? `${sortedItems.length} sende u vendosën. Mund ta përfundosh ose të kthehesh pas.` : `${sortedItems.length} items placed. You can finish or go back.`}</p>
      <p className="text-sm text-muted-foreground">{selectedPlacedItemIndex !== null ? (sq ? "Zgjidh koleksionin e ri më poshtë." : "Choose a new collection below.") : (sq ? "Mund të përzgjedhësh një send për ta zhvendosur." : "You can select any item to move it to another collection.")}</p>
      <div className="my-3 flex flex-wrap justify-center gap-2">
        {sortedItems.map((item, itemIndex) => <button key={item.sourceIndex} type="button" data-testid={`sorting-placed-item-${item.sourceIndex}`} aria-label={sq ? `Sendi i vendosur ${itemIndex + 1}` : `Placed item ${itemIndex + 1}`} aria-pressed={selectedPlacedItemIndex === item.sourceIndex} onClick={() => selectPlacedItem(item.sourceIndex)} className={`touch-target rounded-lg border px-3 py-2 text-2xl ${selectedPlacedItemIndex === item.sourceIndex ? "border-primary bg-primary/15" : "border-border"}`}>{item.emoji}</button>)}
      </div>
      <div className="my-4 grid grid-cols-2 gap-3 md:grid-cols-3">
        {categories.map((label, categoryIndex) => <div key={label} className="rounded-2xl border border-border bg-card p-4">
          <button type="button" data-testid={`sorting-finished-category-${categoryIndex}`} onClick={() => handleChoice(categoryIndex)} className="rounded-lg px-2 py-2 font-bold hover:bg-primary/10">{categoryLabels[categoryIndex]}</button>
          <div className="mt-2 flex min-h-12 flex-wrap items-center justify-center gap-1" data-testid={`sorting-finished-destination-${categoryIndex}`}>
            {sortedItems.filter((item) => item.categoryIndex === categoryIndex).map((item, itemIndex) => <span key={`${item.emoji}-${itemIndex}`} aria-hidden="true" className="text-2xl">{item.emoji}</span>)}
          </div>
        </div>)}
      </div>
      <button type="button" onClick={finishOpenSorting} className="touch-target mt-2 rounded-xl bg-primary px-6 py-4 font-bold text-primary-foreground">{sq ? "Përfundo koleksionet" : "Finish collections"}</button>
      <button type="button" onClick={undoOpenPlacement} disabled={sortedItems.length===0} className="touch-target ml-2 mt-2 rounded-xl border-2 border-border px-6 py-4 font-bold disabled:opacity-40">{sq ? "Hiq vendosjen e fundit" : "Undo last placement"}</button>
    </div>;
  }

  return (
    <div className="mx-auto max-w-3xl text-center" data-testid="sorting-scene">
      <div className="mb-4">
        <p className="mb-1 text-sm font-semibold text-muted-foreground">{sq ? "Përgatitja e skenës" : "Let's get this place ready"}</p>
        <h2 className="text-2xl font-extrabold text-foreground">{scene.title}</h2>
        <p className="mt-2 text-sm text-muted-foreground">{scene.instruction}</p>
        <p className="mt-3 text-sm font-semibold text-muted-foreground">{sq ? `Objekti ${index + 1} nga ${items.length}` : `Item ${index + 1} of ${items.length}`}</p>
        <div className="mx-auto mt-2 h-2 max-w-md overflow-hidden rounded-full bg-muted-foreground/15" role="progressbar" aria-label={sq ? "Përparimi i klasifikimit" : "Sorting progress"} aria-valuemin={0} aria-valuemax={items.length} aria-valuenow={index}>
          <div className="h-full rounded-full bg-primary transition-[width] duration-300" style={{ width: `${(index / items.length) * 100}%` }} />
        </div>
      </div>

      <div className="mb-5 rounded-3xl border border-border bg-muted/40 p-5">
        <p className="mb-2 text-sm font-semibold text-muted-foreground">{openSorting ? (sq ? "Ku dëshiron ta vendosësh?" : "Where would you like to put it?") : (sq ? "Ku duhet të shkojë kjo?" : "Where should this go?")}</p>
        <div className="mx-auto flex min-h-32 max-w-sm items-center justify-center rounded-2xl border border-border bg-card p-5">
          <div className="text-7xl" data-testid="sorting-current-item" data-category-index={current.categoryIndex} aria-label={sq ? "Objekti për t'u vendosur" : "Item to place"}>{current.emoji}</div>
        </div>
        <p role="status" aria-live="polite" className="mt-3 min-h-6 text-sm font-semibold text-foreground">
          {feedback || (openSorting ? (sq ? "Nuk ka vendosje të saktë apo të gabuar." : "There is no single right or wrong place.") : (sq ? "Zgjidh një nga vendet më poshtë." : "Choose one of the places below."))}
        </p>
      </div>

      {openSorting && sortedItems.length > 0 && <div className="mb-3">
        <p className="mb-2 text-sm text-muted-foreground">{selectedPlacedItemIndex !== null ? (sq ? "Tani zgjidh një koleksion për ta zhvendosur." : "Choose a collection to move the selected item.") : (sq ? "Përzgjidh një send të vendosur për ta zhvendosur." : "Select a placed item to move it to another collection.")}</p>
        <div className="flex flex-wrap justify-center gap-2">
          {sortedItems.map((item, itemIndex) => <button key={item.sourceIndex} type="button" data-testid={`sorting-placed-item-${item.sourceIndex}`} aria-label={sq ? `Sendi i vendosur ${itemIndex + 1}` : `Placed item ${itemIndex + 1}`} aria-pressed={selectedPlacedItemIndex === item.sourceIndex} onClick={() => selectPlacedItem(item.sourceIndex)} className={`touch-target rounded-lg border px-3 py-2 text-2xl ${selectedPlacedItemIndex === item.sourceIndex ? "border-primary bg-primary/15" : "border-border bg-card"}`}>{item.emoji}</button>)}
        </div>
      </div>}
      {openSorting && <div className="mb-3 flex flex-wrap justify-center gap-2">
        <button type="button" onClick={undoOpenPlacement} disabled={sortedItems.length===0} className="touch-target rounded-xl border-2 border-border bg-card px-4 py-3 font-semibold disabled:opacity-40">{sq ? "Hiq vendosjen e fundit" : "Undo last placement"}</button>
        <button type="button" onClick={finishOpenSorting} className="touch-target rounded-xl bg-primary px-4 py-3 font-bold text-primary-foreground">{sq ? "Përfundo koleksionet" : "Finish collections"}</button>
      </div>}
      <div className="grid grid-cols-2 gap-3 md:grid-cols-3" data-testid="sorting-destinations">
        {categories.map((label, categoryIndex) => {
          const contents = sortedItems.filter((item) => item.categoryIndex === categoryIndex);
          return (
            <button
              key={label}
              type="button"
              data-testid={`sorting-category-${categoryIndex}`}
              aria-label={categoryLabels[categoryIndex]}
              onClick={() => handleChoice(categoryIndex)}
              className="min-h-36 rounded-2xl border-2 border-border bg-card p-4 text-foreground transition-colors hover:border-primary hover:bg-primary/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary touch-target"
            >
              <span aria-hidden="true" className="mb-2 block text-4xl">{categoryVisuals[categoryIndex]}</span>
              <span className="block font-bold">{categoryLabels[categoryIndex]}</span>
              {(normalized[categoryIndex] === "toys" || normalized[categoryIndex] === "toyset" || normalized[categoryIndex] === "tools") && (
                <span className="mt-1 block text-xs text-muted-foreground">
                  {sq
                    ? normalized[categoryIndex] === "tools" ? "Vegla për punë" : "Gjëra për lojë"
                    : normalized[categoryIndex] === "tools" ? "work tools for building" : "play things for fun"}
                </span>
              )}
              <span className="mt-2 flex min-h-8 flex-wrap items-center justify-center gap-1 rounded-xl bg-muted/70 px-2 py-1" data-testid={`sorting-destination-${categoryIndex}`}>
                {contents.length > 0
                  ? contents.map((item, itemIndex) => <span key={`${item.emoji}-${itemIndex}`} aria-label={sq ? "Objekt i vendosur" : "Placed item"}>{item.emoji}</span>)
                  : <span className="text-xs text-muted-foreground">{sq ? "Ende bosh" : "Waiting for items"}</span>}
              </span>
              <span className="mt-1 block text-xs text-muted-foreground">{sq ? `${contents.length} objekte` : `${contents.length} items`}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
