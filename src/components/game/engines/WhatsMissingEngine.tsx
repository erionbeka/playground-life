import { useMemo, useRef, useState } from "react";
import { GameConfig } from "@/data/games";
import { useLanguage } from "@/context/LanguageContext";
import { shuffleItems } from "@/lib/shuffle";
import { GameCompletionMetrics, withTrace } from "../gameCompletion";
import { createSessionRecorder } from "@/lib/gameAnalytics";
import LearningLabel from "../LearningLabel";
import RoundProgress from "../RoundProgress";

interface Props {
  game: GameConfig;
  onInteraction: () => void;
  onComplete: (score: number, socialScore?: number, metrics?: GameCompletionMetrics) => void;
}

const SETS: Record<string, { items: string[]; names: string[] }> = {
  animals: { items: ["🐶", "🐱", "🐰", "🐸", "🐦", "🐻", "🦊"], names: ["dog", "cat", "rabbit", "frog", "bird", "bear", "fox"] },
  food: { items: ["🍎", "🍌", "🍇", "🍓", "🥕", "🍪", "🧀"], names: ["apple", "banana", "grapes", "strawberry", "carrot", "cookie", "cheese"] },
  toys: { items: ["🧸", "⚽", "🎈", "🪁", "🎲", "🚂", "🎨"], names: ["teddy", "ball", "balloon", "kite", "dice", "train", "paint"] },
  vehicles: { items: ["🚗", "🚌", "🚂", "✈️", "🚲", "🚀", "⛵"], names: ["car", "bus", "train", "plane", "bicycle", "rocket", "boat"] },
  weather: { items: ["☀️", "🌧️", "🌈", "❄️", "⛅", "🌪️", "💧"], names: ["sun", "rain", "rainbow", "snow", "cloud", "wind", "water"] },
  sea: { items: ["🐠", "🐙", "🦀", "🐬", "🐳", "🐚", "🦈"], names: ["fish", "octopus", "crab", "dolphin", "whale", "shell", "shark"] },
  garden: { items: ["🌸", "🌻", "🐞", "🌿", "🍄", "🐝", "🌷"], names: ["flower", "sunflower", "ladybird", "leaf", "mushroom", "bee", "tulip"] },
  school: { items: ["✏️", "📚", "🎒", "🖍️", "📐", "📝", "🔬"], names: ["pencil", "books", "bag", "crayon", "ruler", "paper", "microscope"] },
};

const SQ: Record<string, string> = {
  "What's Missing?": "Çfarë mungon?",
  "Look at the pictures. Hide them when you're ready.": "Shiko figurat. Fshihi kur të jesh gati.",
  "Hide pictures": "Fshihi figurat",
  "Show pictures again": "Shfaqi figurat përsëri",
  "Which picture is missing?": "Cila figurë mungon?",
  "Choose a picture, then continue when you're ready.": "Zgjidh një figurë dhe vazhdo kur të jesh gati.",
  "Continue": "Vazhdo",
  "Finish activity": "Përfundo lojën",
  "Stop for now": "Ndalu për tani",
  "Finish without choosing": "Përfundo pa zgjedhur",
  "You explored the pictures.": "Eksplorove figurat.",
  "No answer is marked right or wrong.": "Asnjë përgjigje nuk shënohet si e saktë apo e gabuar.",
  "Picture": "Figurë",
  "Picture hidden": "Figura është fshehur",
  "Round": "Raundi",
  "of": "nga",
  "You chose to stop.": "Zgjodhe të ndalesh.",
  "You chose to finish.": "Zgjodhe ta përfundosh.",
  "dog": "qen", "cat": "mace", "rabbit": "lepur", "frog": "bretkosë", "bird": "zog", "bear": "ari", "fox": "dhelpër",
  "apple": "mollë", "banana": "banane", "grapes": "rrush", "strawberry": "luleshtrydhe", "carrot": "karotë", "cookie": "biskotë", "cheese": "djathë",
  "teddy": "arush", "ball": "top", "balloon": "tullumbace", "kite": "balonë", "dice": "zare", "train": "tren", "paint": "bojë",
  "car": "veturë", "bus": "autobus", "plane": "aeroplan", "bicycle": "biçikletë", "rocket": "raketë", "boat": "varkë",
  "sun": "diell", "rain": "shi", "rainbow": "ylber", "snow": "borë", "cloud": "re", "wind": "erë", "water": "ujë",
  "fish": "peshk", "octopus": "oktapod", "crab": "gaforre", "dolphin": "delfin", "whale": "balenë", "shell": "guaskë", "shark": "peshkaqen",
  "flower": "lule", "sunflower": "luledielli", "ladybird": "mollëkuqe", "leaf": "gjethe", "mushroom": "kërpudhë", "bee": "bletë", "tulip": "tulipan",
  "pencil": "laps", "books": "libra", "bag": "çantë", "crayon": "pastel", "ruler": "vizore", "paper": "letër", "microscope": "mikroskop",
};

function t(value: string, lang: "en" | "sq") {
  return lang === "sq" ? SQ[value] || value : value;
}

interface Round {
  visible: string[];
  missing: string;
  choices: string[];
  names: Record<string, string>;
}

export default function WhatsMissingEngine({ game, onInteraction, onComplete }: Props) {
  const { lang } = useLanguage();
  const theme = String(game.config.theme || "animals");
  const set = SETS[theme] || SETS.animals;
  const roundCount = Math.max(1, Math.min(3, Number(game.config.rounds) || 3));
  const rounds = useMemo<Round[]>(() => Array.from({ length: roundCount }, (_, index) => {
    const pool = shuffleItems(set.items);
    const visible = pool.slice(0, 3);
    const missing = visible[index % visible.length];
    const decoys = shuffleItems(pool.filter((item) => !visible.includes(item))).slice(0, 2);
    return { visible, missing, choices: shuffleItems([missing, ...decoys]), names: Object.fromEntries(set.items.map((item, i) => [item, set.names[i]])) };
  }), [roundCount, set]);

  const [roundIndex, setRoundIndex] = useState(0);
  const [hidden, setHidden] = useState(false);
  const [selected, setSelected] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const [finishedRounds, setFinishedRounds] = useState(0);
  const completedRef = useRef(false);
  const rec = useMemo(() => createSessionRecorder(game.id), [game.id]);
  const round = done ? null : rounds[roundIndex];

  const finish = (stopped: boolean, completed: number) => {
    if (completedRef.current) return;
    completedRef.current = true;
    rec.event(stopped ? "child_requested_stop" : "whats_missing_activity_finished", stopped ? "Child chose to stop" : "Child chose to finish", { completedRounds: completed, totalRounds: rounds.length });
    const metrics: GameCompletionMetrics = withTrace(rec, {
      completedSuccessfully: !stopped,
      trials: 0,
      correctTrials: 0,
      errors: 0,
      accuracy: 0,
      observations: [
        `The child explored ${completed} of ${rounds.length} picture-removal rounds.`,
        "The child controlled when to hide and reveal the pictures and could revise or leave a choice.",
        "Selections are recorded as participation only; no visual-memory, attention, recognition, or recall ability was scored or inferred.",
        stopped ? "The child chose to stop; stopping is a valid outcome." : "The child chose when to finish.",
      ],
    });
    onComplete(0, undefined, metrics);
  };

  const hide = () => {
    if (!round || hidden) return;
    onInteraction();
    setHidden(true);
    setSelected(null);
    rec.event("missing_picture_hidden", "Child chose to hide the picture set", { roundIndex, missingItem: round.missing });
  };

  const reveal = () => {
    if (!round || !hidden) return;
    onInteraction();
    setHidden(false);
    setSelected(null);
    rec.event("missing_picture_replayed", "Child requested to see the picture set again", { roundIndex });
  };

  const choose = (item: string) => {
    if (!round || !hidden) return;
    onInteraction();
    rec.event(selected && selected !== item ? "missing_choice_revised" : "missing_choice_selected", "Child selected a possible missing picture", { roundIndex, previousChoice: selected, selectedChoice: item, matchedHiddenItem: item === round.missing });
    setSelected(item);
  };

  const continueRound = () => {
    if (!round || !selected) return;
    onInteraction();
    rec.event("missing_round_choice_finalized", "Child finalized a picture choice", { roundIndex, selectedChoice: selected });
    const completed = finishedRounds + 1;
    setFinishedRounds(completed);
    setSelected(null);
    if (roundIndex + 1 >= rounds.length) {
      setDone(true);
      finish(false, completed);
    } else {
      setRoundIndex((value) => value + 1);
      setHidden(false);
    }
  };

  const stop = () => {
    if (!round) return;
    onInteraction();
    setDone(true);
    finish(true, finishedRounds);
  };

  if (!round) {
    return <div className="mx-auto max-w-lg rounded-2xl border border-border bg-card p-6 text-center"><p className="text-lg font-semibold">{t("You explored the pictures.", lang)}</p><p className="mt-2 text-sm text-muted-foreground">{t("No answer is marked right or wrong.", lang)}</p></div>;
  }

  return (
    <div className="mx-auto max-w-lg">
      <LearningLabel game={game} />
      <div className="mb-4 rounded-2xl bg-muted/70 p-4 text-center">
        <div className="mb-2 flex items-center justify-between gap-2">
          <span className="text-xs font-black uppercase tracking-[0.16em] text-primary">{t("What's Missing?", lang)}</span>
          <span className="text-xs font-semibold text-muted-foreground">{t("Round", lang)} {roundIndex + 1} {t("of", lang)} {rounds.length}</span>
        </div>
        <RoundProgress current={roundIndex} total={rounds.length} />
        <p className="mt-3 text-sm font-semibold">{hidden ? t("Which picture is missing?", lang) : t("Look at the pictures. Hide them when you're ready.", lang)}</p>
      </div>
      <div className="mb-4 grid grid-cols-3 gap-3 rounded-3xl border border-border bg-card p-4">
        {round.visible.map((item, index) => (
          <div key={`${roundIndex}-${index}`} className="grid aspect-square place-items-center rounded-2xl border-2 border-border bg-muted/30 text-5xl" aria-label={hidden && item === round.missing ? t("Picture hidden", lang) : t(round.names[item], lang)}>
            {hidden && item === round.missing ? <span aria-hidden="true" className="text-3xl text-muted-foreground">?</span> : <span aria-hidden="true">{item}</span>}
          </div>
        ))}
      </div>
      {!hidden ? (
        <div className="flex flex-wrap justify-center gap-3">
          <button type="button" onClick={hide} className="touch-target rounded-2xl bg-primary px-5 py-3 text-sm font-bold text-primary-foreground">{t("Hide pictures", lang)}</button>
          <button type="button" onClick={stop} className="touch-target rounded-2xl border border-border bg-card px-5 py-3 text-sm font-semibold">{t("Stop for now", lang)}</button>
        </div>
      ) : (
        <>
          <p className="mb-3 text-center text-xs text-muted-foreground">{t("Choose a picture, then continue when you're ready.", lang)}</p>
          <div className="grid grid-cols-3 gap-3">
            {round.choices.map((item) => (
              <button key={item} type="button" aria-label={`Choose ${t(round.names[item], lang)}`} aria-pressed={selected === item} onClick={() => choose(item)} className={`touch-target aspect-square rounded-2xl border-2 bg-card text-5xl shadow-sm ${selected === item ? "border-primary ring-2 ring-primary/30" : "border-border hover:border-primary"}`}>
                <span aria-hidden="true">{item}</span>
              </button>
            ))}
          </div>
          <div className="mt-4 flex flex-wrap justify-center gap-3">
            <button type="button" onClick={reveal} className="touch-target rounded-2xl border border-border bg-card px-4 py-3 text-sm font-semibold">{t("Show pictures again", lang)}</button>
            <button type="button" disabled={!selected} onClick={continueRound} className="touch-target rounded-2xl bg-primary px-5 py-3 text-sm font-bold text-primary-foreground disabled:opacity-40">{t(roundIndex + 1 === rounds.length ? "Finish activity" : "Continue", lang)}</button>
            <button type="button" onClick={stop} className="touch-target rounded-2xl border border-border bg-card px-4 py-3 text-sm font-semibold">{t("Stop for now", lang)}</button>
          </div>
        </>
      )}
    </div>
  );
}
