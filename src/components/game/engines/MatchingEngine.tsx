import { useEffect, useMemo, useRef, useState } from "react";
import { motion } from "framer-motion";
import { GameConfig } from "@/data/games";
import { shuffleItems } from "@/lib/shuffle";
import { emojiFor } from "@/lib/gameAssets";
import { createSessionRecorder } from "@/lib/gameAnalytics";
import { buildCompletionMetrics, masteryForSupport, withTrace } from "../gameCompletion";
import { getAdaptiveGameConfig } from "@/lib/gameProgression";
import { useLanguage } from "@/context/LanguageContext";

interface Props {
  game: GameConfig;
  onInteraction: () => void;
  onComplete: (score: number, socialScore?: number, metrics?: import("../gameCompletion").GameCompletionMetrics) => void;
}

const emojiSets: Record<string, string[]> = {
  animals: ["🐶", "🐱", "🐰", "🐸", "🦊", "🐼", "🐨", "🦁"],
  food: ["🍎", "🍌", "🍕", "🍦", "🧁", "🍩", "🥕", "🍇"],
  vehicles: ["🚗", "🚌", "🚀", "✈️", "🚂", "🏍️", "🚲", "⛵"],
  emotions: ["😊", "😢", "😮", "😡", "🥰", "😴", "🤩", "😂"],
  nature: ["🌸", "🌻", "🌲", "🍂", "🌈", "⭐", "🌙", "☀️"],
  colors: ["🔴", "🔵", "🟢", "🟡", "🟣", "🟠", "⬛", "⬜"],
  letters: ["A", "B", "C", "D", "E", "F", "G", "H"],
  numbers: ["1", "2", "3", "4", "5", "6", "7", "8"],
  shapes: ["Triangle", "Square", "Circle", "Diamond", "Rectangle", "Heart", "Oval", "Cube"],
  tools: ["Hammer", "Saw", "Wrench", "Brush", "Ruler", "Key", "Tape", "Nail"],
  textures: ["Soft", "Rough", "Smooth", "Bumpy", "Fuzzy", "Hard", "Wet", "Dry"],
  seasons: ["Spring", "Summer", "Fall", "Winter", "Rain", "Sun", "Snow", "Wind"],
  "body parts": ["Eye", "Ear", "Hand", "Foot", "Nose", "Mouth", "Arm", "Leg"],
  music: ["Guitar", "Piano", "Violin", "Drum", "Microphone", "Headphones", "Music note", "Sheet music"],
  clothes: ["Shirt", "Pants", "Hat", "Gloves", "Socks", "Dress", "Shoes", "Coat"],
  default: ["🔴", "🔵", "🟢", "🟡", "🟣", "🟠", "⬛", "⬜"],
};

const SQ_MATCH_LABELS: Record<string, string> = {
  animals: "kafshë", food: "ushqim", vehicles: "mjete", emotions: "emocione", nature: "natyrë",
  colors: "ngjyra", letters: "shkronja", numbers: "numra", shapes: "forma", tools: "mjete pune",
  textures: "tekstura", seasons: "stinë", "body parts": "pjesë të trupit",
  triangle: "trekëndësh", square: "katror", circle: "rreth", diamond: "romb", rectangle: "drejtkëndësh",
  heart: "zemër", oval: "oval", cube: "kub", hammer: "çekan", saw: "sharrë", wrench: "çelës",
  brush: "furçë", ruler: "vizore", key: "çelës", tape: "shirit", nail: "gozhdë",
  spring: "pranverë", summer: "verë", fall: "vjeshtë", winter: "dimër", rain: "shi", sun: "diell",
  snow: "borë", wind: "erë", eye: "sy", ear: "vesh", hand: "dorë", foot: "këmbë",
  nose: "hundë", mouth: "gojë", arm: "krah", leg: "këmbë", guitar: "kitarë", piano: "piano",
  violin: "violinë", drum: "daulle", microphone: "mikrofon", headphones: "kufje",
  "music note": "notë muzikore", "sheet music": "partiturë", shirt: "këmishë", pants: "pantallona",
  hat: "kapelë", gloves: "doreza", socks: "çorape", dress: "fustan", shoes: "këpucë", coat: "pallto",
  cat: "mace", dog: "qen", bird: "zog", cow: "lopë", pig: "derr", tractor: "traktor",
  bus: "autobus", train: "tren", apple: "mollë", bread: "bukë", milk: "qumësht",
  farm: "fermë", city: "qytet", wet: "i/e lagur", dry: "i/e thatë", toys: "lodra",
  sky: "qiell", land: "tokë", water: "ujë", fruits: "fruta", vegetables: "perime", sweets: "ëmbëlsira",
  "🐶": "qen", "🐱": "mace", "🐰": "lepur", "🐸": "bretkosë", "🦊": "dhelpër", "🐼": "panda", "🐨": "koalë", "🦁": "luan",
  "🍎": "mollë", "🍌": "banane", "🍕": "picë", "🍦": "akullore", "🧁": "kek", "🍩": "donut", "🥕": "karotë", "🍇": "rrush",
  "🚗": "makinë", "🚌": "autobus", "🚀": "raketë", "✈️": "aeroplan", "🚂": "tren", "🏍️": "motor", "🚲": "biçikletë", "⛵": "varkë",
};
type PairVariant = "open" | "flip" | "shadow";
type PairGroup = [string, string];
const EMPTY_PAIR_GROUPS: PairGroup[] = [];

interface PairCard {
  id: number;
  label: string;
  pairId: number;
  flipped: boolean;
  matched: boolean;
  role: "reference" | "shadow";
}

function seededShuffle<T>(items: readonly T[], seed: number): T[] {
  const copy = [...items];
  let state = seed >>> 0;

  const random = () => {
    state = (state + 0x6d2b79f5) | 0;
    let value = Math.imul(state ^ (state >>> 15), 1 | state);
    value = (value + Math.imul(value ^ (value >>> 7), 61 | value)) ^ value;
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };

  for (let index = copy.length - 1; index > 0; index -= 1) {
    const swapIndex = Math.floor(random() * (index + 1));
    [copy[index], copy[swapIndex]] = [copy[swapIndex], copy[index]];
  }

  return copy;
}

function buildPairDeck(labels: string[], seed: number | undefined): PairCard[] {
  const doubled = [...labels, ...labels].map((label, index) => ({
    id: index,
    label,
    pairId: index % labels.length,
    flipped: false,
    matched: false,
    role: (index < labels.length ? "reference" : "shadow") as "reference" | "shadow",
  }));

  return seed === undefined ? shuffleItems(doubled) : seededShuffle(doubled, seed);
}

function buildGroupDeck(groups: PairGroup[], seed: number | undefined): PairCard[] {
  const cards = groups.flatMap((group, pairId) =>
    group.slice(0, 2).map((label, groupIndex) => ({
      id: pairId * 2 + groupIndex,
      label,
      pairId,
      flipped: false,
      matched: false,
      role: (groupIndex === 0 ? "reference" : "shadow") as "reference" | "shadow",
    })),
  );

  return seed === undefined ? shuffleItems(cards) : seededShuffle(cards, seed);
}

function PairBoard({ game, onInteraction, onComplete, variant }: Props & { variant: PairVariant }) {
  const { lang } = useLanguage();
  const sq = lang === "sq";
  const pairs = typeof game.config.pairs === "number" ? (game.config.pairs as number) : 4;
  const theme = String(game.config.theme || "default");
  const emojis = emojiSets[theme] || emojiSets.default;
  const pairList = game.config.pairList;
  const authorPairList = Array.isArray(pairList) ? (pairList as string[]) : [];
  const pairGroups = Array.isArray(game.config.pairGroups) ? (game.config.pairGroups as PairGroup[]) : EMPTY_PAIR_GROUPS;
  const totalPairs = pairGroups.length > 0 ? pairGroups.length : authorPairList.length > 0 ? authorPairList.length : pairs;
  const seed = typeof game.config.shuffleSeed === "number" ? (game.config.shuffleSeed as number) : undefined;
  const cardsVisible = typeof game.config.cardsVisible === "number" ? (game.config.cardsVisible as number) : undefined;

  const [cards, setCards] = useState<PairCard[]>([]);
  const [selected, setSelected] = useState<number[]>([]);
  const [moves, setMoves] = useState(0);
  const [matchedCount, setMatchedCount] = useState(0);
  const [resolving, setResolving] = useState(false);
  const completedRef = useRef(false);
  const [errors, setErrors] = useState(0);
  const visiblePairCount = cards.length > 0 ? cards.length / 2 : totalPairs;
  const rec = useMemo(() => createSessionRecorder(game.id), [game.id]);
  const { supportLevel } = getAdaptiveGameConfig(game);
  const labelFor = (value: string) => (sq ? (SQ_MATCH_LABELS[value.toLowerCase()] || value) : value);

  useEffect(() => {
    rec.mark();
  }, [rec]);

  useEffect(() => {
    const authorList = Array.isArray(pairList) ? (pairList as string[]) : [];
    const labels = authorList.length > 0 ? authorList : emojis.slice(0, pairs);
    const deck = pairGroups.length > 0 ? buildGroupDeck(pairGroups, seed) : buildPairDeck(labels, seed);
    const visible = variant === "shadow" || cardsVisible === undefined
      ? deck
      : (() => {
          const pairLimit = Math.max(1, Math.floor(cardsVisible / 2));
          const visiblePairIds = new Set(deck.slice(0, pairLimit).map((card) => card.pairId));
          return deck.filter((card) => visiblePairIds.has(card.pairId));
        })();

    setCards(visible);
    rec.event("replay_board_initialized", "Matching board layout captured", {
      variant,
      cards: visible.map(({ id, label, pairId, role }) => ({ id, label, pairId, role })),
    });
    setSelected([]);
    setMoves(0);
    setMatchedCount(0);
    setErrors(0);
    setResolving(false);
    completedRef.current = false;
  }, [pairGroups, pairList, emojis, pairs, seed, cardsVisible, variant, rec]);

  const handleTap = (index: number) => {
    if (resolving || selected.length >= 2) return;

    const card = cards[index];
    if (!card || card.flipped || card.matched) return;

    onInteraction();
    const nextCards = cards.map((entry, entryIndex) => (entryIndex === index ? { ...entry, flipped: true } : entry));
    const nextSelected = [...selected, index];
    rec.event("replay_card_revealed", `Card revealed: ${card.label}`, {
      cardIndex: index,
      cardId: card.id,
      label: card.label,
    });

    setCards(nextCards);
    setSelected(nextSelected);

    if (nextSelected.length !== 2) return;

    setResolving(true);
    setMoves((currentMoves) => currentMoves + 1);

    const [firstIndex, secondIndex] = nextSelected;
    const isMatch = nextCards[firstIndex].pairId === nextCards[secondIndex].pairId;
    rec.trial({
      stimulus: `matching-pair:${nextCards[firstIndex].label}`,
      correct: isMatch,
      positionIndex: secondIndex,
      choiceCount: cards.length,
      prompted: false,
      options: cards.map((entry) => entry.label),
    });
    rec.event("replay_pair_resolved", isMatch ? "Pair matched" : "Pair did not match", {
      cardIndexes: [firstIndex, secondIndex],
      matched: isMatch,
    });

    if (isMatch) {
      window.setTimeout(() => {
        setCards((currentCards) =>
          currentCards.map((entry, entryIndex) =>
            entryIndex === firstIndex || entryIndex === secondIndex ? { ...entry, matched: true } : entry
          )
        );
        setMatchedCount((currentMatchedCount) => {
          const updatedMatchedCount = currentMatchedCount + 1;
          if (updatedMatchedCount >= visiblePairCount && !completedRef.current) {
            completedRef.current = true;
            const totalTrials = moves + 1;
            const metrics = buildCompletionMetrics({
              trials: totalTrials,
              correctTrials: visiblePairCount,
              errors,
              masteryThreshold: masteryForSupport(supportLevel),
              attemptsBySkill: { visualMatching: totalTrials },
              observations: [
                sq ? `U gjetën ${visiblePairCount} çifte në ${totalTrials} përpjekje.` : `Matched ${visiblePairCount} pairs in ${totalTrials} attempts.`,
                errors > 0 ? (sq ? `U bënë ${errors} përpjekje të pasakta.` : `Made ${errors} incorrect pair attempt${errors === 1 ? "" : "s"}.`) : (sq ? "U gjetën të gjitha çiftet pa gabime." : "Matched every pair without an incorrect pair attempt."),
              ],
            });
            onComplete(metrics.accuracy, undefined, withTrace(rec, metrics));
          }
          return updatedMatchedCount;
        });
        setSelected([]);
        setResolving(false);
      }, 500);
      return;
    }

    setErrors((value) => value + 1);
    rec.event("incorrect_response", `Selected two different cards: ${nextCards[firstIndex].label} and ${nextCards[secondIndex].label}.`);
    window.setTimeout(() => {
      setCards((currentCards) =>
        currentCards.map((entry, entryIndex) =>
          entryIndex === firstIndex || entryIndex === secondIndex ? { ...entry, flipped: false } : entry
        )
      );
      rec.event("replay_cards_hidden", "Unmatched cards turned face down", {
        cardIndexes: [firstIndex, secondIndex],
      });
      setSelected([]);
      setResolving(false);
    }, 800);
  };

  return (
    <div className="mx-auto max-w-lg">
      <div className="mb-4 text-center">
        {variant === "flip" ? (
          <p className="text-sm text-muted-foreground">
            {sq ? `U gjetën ${matchedCount} nga ${visiblePairCount} çifte` : `Matched ${matchedCount} of ${visiblePairCount} pairs`}
          </p>
        ) : (
          <p className="text-sm text-muted-foreground">
            {sq ? `Çifte: ${matchedCount}/${visiblePairCount} · Lëvizje: ${moves}` : `Matched: ${matchedCount}/${visiblePairCount} · Moves: ${moves}`}
          </p>
        )}
      </div>

      <div style={{ gridTemplateColumns: "repeat(4, 1fr)" }} className="grid gap-3">
        {cards.map((card, index) => (
          <motion.button
            key={card.id}
            type="button"
            whileTap={{ scale: 0.92 }}
            onClick={() => handleTap(index)}
            disabled={resolving}
            aria-label={sq ? `Kartë: ${labelFor(card.label)}` : `${card.label} card`}
            data-pair-id={card.pairId}
            data-card-role={card.role}
            className={`touch-target flex aspect-square flex-col items-center justify-center gap-1 rounded-2xl border-2 text-3xl transition-all ${
              card.matched
                ? "border-secondary bg-secondary/30"
                : card.flipped
                  ? "border-primary bg-card shadow-lg"
                  : "border-border bg-primary/10"
            } ${variant === "shadow" && card.role === "shadow" ? "opacity-70" : ""}`}
          >
            {variant === "shadow" ? (
              <>
                <span
                  className={`text-4xl ${card.role === "shadow" ? "brightness-0 opacity-40" : ""}`}
                  aria-hidden="true"
                >
                  {emojiFor(card.label) || labelFor(card.label)}
                </span>
                <span
                  className={
                    card.role === "reference"
                      ? "text-xs font-black uppercase tracking-wide text-foreground"
                      : "text-xs font-black uppercase tracking-wide sr-only"
                  }
                >
                  {card.label}
                </span>
              </>
            ) : card.flipped || card.matched ? (
              <span className="flex flex-col items-center justify-center gap-1">
                {emojiFor(card.label) ? (
                  <span className="text-4xl" aria-hidden="true">{emojiFor(card.label)}</span>
                ) : null}
                <span className="text-xs font-bold leading-tight">{labelFor(card.label)}</span>
              </span>
            ) : (
              "❓"
            )}
          </motion.button>
        ))}
      </div>
    </div>
  );
}

interface CategoryItem {
  label: string;
  category: string;
}

function CategoryBoard({ game, onInteraction, onComplete }: Props) {
  const { lang } = useLanguage();
  const sq = lang === "sq";
  const labelFor = (value: string) => (sq ? (SQ_MATCH_LABELS[value.toLowerCase()] || value) : value);
  const categories = Array.isArray(game.config.categories) ? (game.config.categories as string[]) : [];
  const categoryItems = (game.config.categoryItems as Record<string, string[]> | undefined) || {};
  const items: CategoryItem[] = categories.flatMap((category) =>
    (categoryItems[category] || []).map((label) => ({ label, category }))
  );
  const total = items.length;
  const cardsVisible = typeof game.config.cardsVisible === "number" ? (game.config.cardsVisible as number) : 1;

  const [selectedItem, setSelectedItem] = useState<string | null>(null);
  const [placed, setPlaced] = useState<string[]>([]);
  const [status, setStatus] = useState<"idle" | "correct" | "wrong">("idle");
  const [resolving, setResolving] = useState(false);
  const completedRef = useRef(false);
  const [errors, setErrors] = useState(0);
  const rec = useMemo(() => createSessionRecorder(game.id), [game.id]);
  const { supportLevel } = getAdaptiveGameConfig(game);

  useEffect(() => {
    rec.mark();
  }, [rec]);

  const handleItem = (label: string) => {
    if (resolving || placed.includes(label)) return;
    onInteraction();
    setSelectedItem(label);
    setStatus("idle");
  };

  const handleCategory = (category: string) => {
    if (resolving || !selectedItem) return;

    const item = items.find((entry) => entry.label === selectedItem);
    if (!item) return;

    onInteraction();

    const isCorrect = item.category === category;
    rec.trial({
      stimulus: `category-match:${item.label}`,
      correct: isCorrect,
      positionIndex: categories.indexOf(category),
      choiceCount: categories.length,
      prompted: false,
      options: categories,
    });

    if (isCorrect) {
      setResolving(true);
      const updatedPlaced = [...placed, item.label];
      setPlaced(updatedPlaced);
      setStatus("correct");
      if (updatedPlaced.length >= total && !completedRef.current) {
        completedRef.current = true;
        const trials = total + errors;
        const metrics = buildCompletionMetrics({
          trials,
          correctTrials: total,
          errors,
          masteryThreshold: masteryForSupport(supportLevel),
          attemptsBySkill: { categoryMatching: trials },
          observations: [
            sq ? `U vendosën ${total} sende në ${categories.length} kategori.` : `Placed ${total} items into ${categories.length} categories.`,
            errors > 0 ? (sq ? `U bënë ${errors} zgjedhje të pasakta të kategorisë.` : `Made ${errors} incorrect category choice${errors === 1 ? "" : "s"}.`) : (sq ? "Çdo send u vendos në kategorinë përkatëse në përpjekjen e parë." : "Placed every item in the correct category on the first attempt."),
          ],
        });
        onComplete(metrics.accuracy, undefined, withTrace(rec, metrics));
      }
      window.setTimeout(() => {
        setSelectedItem(null);
        setStatus("idle");
        setResolving(false);
      }, 600);
    } else {
      setErrors((value) => value + 1);
      rec.event("incorrect_response", `Placed ${item.label} in ${category}; expected ${item.category}.`);
      setStatus("wrong");
      window.setTimeout(() => setStatus("idle"), 300);
    }
  };

  return (
    <div className="mx-auto max-w-lg">
      <div className="mb-4 flex flex-wrap justify-center gap-3">
        {categories.map((category) => (
          <button
            key={category}
            type="button"
            aria-label={sq ? `Kategoria ${labelFor(category)}` : `${category} category`}
            onClick={() => handleCategory(category)}
            disabled={resolving}
            className={`touch-target rounded-2xl border-2 px-6 py-4 text-lg font-bold transition-all ${
              status === "correct" && selectedItem && items.find((entry) => entry.label === selectedItem)?.category === category
                ? "border-primary bg-primary/30"
                : "border-border bg-primary/10"
            }`}
          >
            {labelFor(category)}
          </button>
        ))}
      </div>

      <div style={{ gridTemplateColumns: "repeat(3, 1fr)" }} className="grid gap-3">
        {items
          .filter((item) => !placed.includes(item.label))
          .slice(0, cardsVisible)
          .map((item) => (
            <button
              key={item.label}
              type="button"
              aria-label={sq ? `Kartë: ${labelFor(item.label)}` : `${item.label} card`}
              onClick={() => handleItem(item.label)}
              disabled={resolving}
              className={`touch-target flex aspect-square items-center justify-center rounded-2xl border-2 text-2xl transition-all ${
                selectedItem === item.label ? "border-primary bg-card shadow-lg" : "border-border bg-primary/10"
              }`}
            >
              <span className="flex flex-col items-center gap-1">

                {emojiFor(item.label) ? <span aria-hidden="true" className="text-3xl">{emojiFor(item.label)}</span> : null}

                <span className="text-sm font-semibold">{labelFor(item.label)}</span>

              </span>
            </button>
          ))}
      </div>
    </div>
  );
}

export default function MatchingEngine(props: Props) {
  const variant = String(props.game.config.variant || "open");

  if (props.game.config.matchStyle === "category") {
    return <CategoryBoard {...props} />;
  }

  if (variant === "flip") {
    return <PairBoard {...props} variant="flip" />;
  }

  if (variant === "shadow") {
    return <PairBoard {...props} variant="shadow" />;
  }

  return <PairBoard {...props} variant="open" />;
}
