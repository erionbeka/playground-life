import { useMemo, useRef, useState } from "react";
import { GameConfig } from "@/data/games";
import { useLanguage } from "@/context/LanguageContext";
import { shuffleItems } from "@/lib/shuffle";
import { speak } from "@/lib/speech";
import { GameCompletionMetrics, withTrace } from "../gameCompletion";
import LearningLabel from "../LearningLabel";
import { createSessionRecorder } from "@/lib/gameAnalytics";

interface Props {
  game: GameConfig;
  onInteraction: () => void;
  onComplete: (score: number, socialScore?: number, metrics?: GameCompletionMetrics) => void;
}

const PATTERN_SETS: Record<string, string[][]> = {
  colors: [
    ["🔴", "🔵"],
    ["🟡", "🟢"],
    ["🟣", "🟠"],
  ],
  animals: [
    ["🐶", "🐱"],
    ["🐸", "🐰"],
    ["🐦", "🐟"],
  ],
  vehicles: [
    ["🚗", "🚌"],
    ["🚲", "🚂"],
    ["✈️", "🚀"],
  ],
  foods: [
    ["🍎", "🍌"],
    ["🍇", "🍓"],
    ["🥕", "🌽"],
  ],
  shapes: [
    ["⭕", "🟦"],
    ["🔺", "⭐"],
    ["🔶", "⚪"],
  ],
  feelings: [
    ["😊", "😢"],
    ["😠", "😲"],
    ["😴", "🤩"],
  ],
  weather: [
    ["☀️", "☁️"],
    ["🌧️", "🌈"],
    ["❄️", "⚡"],
  ],
  fruits: [
    ["🍎", "🍌"],
    ["🍇", "🍓"],
    ["🍊", "🍉"],
  ],
  froebel: [
    ["🔺", "🟦"],
    ["⭕", "🔶"],
    ["🔺", "⭕"],
  ],
  sounds: [
    ["🎵", "🔔"],
    ["🥁", "🎸"],
    ["👏", "🎶"],
  ],
  body: [
    ["✋", "🦶"],
    ["👁️", "👂"],
    ["👃", "👄"],
  ],
  zoo: [
    ["🐘", "🦒"],
    ["🦁", "🐯"],
    ["🐒", "🦓"],
  ],
  circus: [
    ["🎪", "🍿"],
    ["🤹", "🎈"],
    ["🎩", "🃏"],
  ],
  colorsTrio: [
    ["🔴", "🔵", "🟡"],
    ["🟢", "🟣", "🟠"],
    ["⚫", "⚪", "🟤"],
  ],
  animalsTrio: [
    ["🐶", "🐱", "🐰"],
    ["🐸", "🐦", "🐟"],
    ["🦁", "🐘", "🐒"],
  ],
  shapesTrio: [
    ["⭕", "🟦", "🔺"],
    ["⭐", "🔶", "⚪"],
    ["🟩", "🔻", "🔵"],
  ],
};

const POOL_EXTRA: Record<string, string[]> = {
  colors: ["🍎", "💜", "🟤"],
  animals: ["🐻", "🦁", "🐢"],
  vehicles: ["🏎️", "🛵", "⛵"],
  foods: ["🍞", "🧀", "🫐"],
  shapes: ["🔻", "🔲", "🥚"],
  feelings: ["🙂", "😭", "😌"],
  weather: ["🌤️", "🌩️", "⛄"],
  fruits: ["🥝", "🍑", "🍒"],
  froebel: ["🟨", "⬜", "🟠"],
  sounds: ["🎤", "🪘", "🎧"],
  body: ["🖐️", "🦵", "👅"],
  zoo: ["🐒", "🐧", "🐢"],
  circus: ["🎪", "🎭", "🍭"],
  colorsTrio: ["💜", "🟥", "🟧"],
  animalsTrio: ["🐻", "🦊", "🐢"],
  shapesTrio: ["🔷", "⬜", "🔸"],
};


interface PatternRound {
  unit: string[];
  shown: string[];
  answer: string;
  spoken: string;
}

function buildRound(unit: string[]): PatternRound {
  const shown = Array.from({ length: unit.length * 2 }, (_, index) => unit[index % unit.length]);
  return { unit, shown, answer: unit[0], spoken: `${shown.join(", ")}… what comes next?` };
}

const SQ: Record<string, string> = {
  "What Comes Next?": "Çfarë vjen më pas?",
  "Look at the pattern. Choose what you think comes next.": "Shiko modelin. Zgjidh çfarë mendon se vjen më pas.",
  "Choose what comes next": "Zgjidh çfarë vjen më pas",
  "Hear the pattern": "Dëgjo modelin",
  "Change your choice": "Ndrysho zgjedhjen",
  "Continue": "Vazhdo",
  "Finish activity": "Përfundo lojën",
  "Stop for now": "Ndalu për tani",
  "Round": "Raundi",
  "of": "nga",
  "Your idea is saved.": "Zgjedhja jote u ruajt.",
  "You explored the patterns.": "Eksplorove modelet.",
  "No answer is marked right or wrong.": "Asnjë përgjigje nuk shënohet si e saktë apo e gabuar.",
  "You chose to stop.": "Zgjodhe të ndalesh.",
  "You chose to finish.": "Zgjodhe ta përfundosh.",
};

export default function PatternNextEngine({ game, onInteraction, onComplete }: Props) {
  const { lang } = useLanguage();
  const translate = (value: string) => lang === "sq" ? SQ[value] || value : value;
  const theme = String(game.config.theme || "colors");
  const units = PATTERN_SETS[theme] || PATTERN_SETS.colors;
  const rounds = useMemo(() => units.slice(0, Math.min(3, units.length)).map(buildRound), [units]);
  const [roundIndex, setRoundIndex] = useState(0);
  const [selected, setSelected] = useState<string | null>(null);
  const [finished, setFinished] = useState(false);
  const [completedRounds, setCompletedRounds] = useState(0);
  const completedRef = useRef(false);
  const rec = useMemo(() => createSessionRecorder(game.id), [game.id]);
  const round = finished ? null : rounds[roundIndex];
  const options = useMemo(() => {
    if (!round) return [];
    const extras = POOL_EXTRA[theme] || [];
    return shuffleItems([round.answer, ...shuffleItems(extras.filter((item) => !round.unit.includes(item))).slice(0, 2)]);
  }, [round, theme]);

  const finish = (stopped: boolean, completed: number) => {
    if (completedRef.current) return;
    completedRef.current = true;
    rec.event(stopped ? "child_requested_stop" : "pattern_activity_finished", stopped ? "Child chose to stop" : "Child chose to finish", { completedRounds: completed, totalRounds: rounds.length });
    const metrics: GameCompletionMetrics = withTrace(rec, {
      completedSuccessfully: !stopped,
      trials: 0,
      correctTrials: 0,
      errors: 0,
      accuracy: 0,
      observations: [
        `The child explored ${completed} of ${rounds.length} repeating-pattern activities.`,
        "The child selected, revised, and finalized ideas at their own pace.",
        "Selections are recorded as participation only; no prediction, reasoning, pattern-recognition ability, or mastery was scored or inferred.",
        stopped ? "The child chose to stop; stopping is a valid outcome." : "The child chose when to finish.",
      ],
    });
    onComplete(0, undefined, metrics);
  };

  const choose = (option: string) => {
    if (!round) return;
    onInteraction();
    rec.event(selected && selected !== option ? "pattern_choice_revised" : "pattern_choice_selected", "Child selected a possible next item", { roundIndex, previousChoice: selected, selectedChoice: option, matchesAuthoredPattern: option === round.answer });
    setSelected(option);
  };

  const continueRound = () => {
    if (!round || !selected) return;
    onInteraction();
    rec.event("pattern_choice_finalized", "Child finalized a possible next item", { roundIndex, selectedChoice: selected });
    const completed = completedRounds + 1;
    setCompletedRounds(completed);
    setSelected(null);
    if (roundIndex + 1 >= rounds.length) {
      setFinished(true);
      finish(false, completed);
    } else {
      setRoundIndex((value) => value + 1);
    }
  };

  const stop = () => {
    if (!round) return;
    onInteraction();
    setFinished(true);
    finish(true, completedRounds);
  };

  if (!round) {
    return <div className="mx-auto max-w-lg rounded-2xl border border-border bg-card p-6 text-center">
      <p className="text-lg font-semibold">{translate("You explored the patterns.")}</p>
      <p className="mt-2 text-sm text-muted-foreground">{translate("No answer is marked right or wrong.")}</p>
    </div>;
  }

  return (
    <div className="mx-auto max-w-lg text-center">
      <LearningLabel game={game} />
      <div className="mb-4 rounded-2xl bg-muted/70 p-4">
        <div className="mb-2 flex items-center justify-between gap-2">
          <span className="text-xs font-black uppercase tracking-[0.16em] text-primary">{translate("What Comes Next?")}</span>
          <span className="text-xs font-semibold text-muted-foreground">{translate("Round")} {roundIndex + 1} {translate("of")} {rounds.length}</span>
        </div>
        <p className="text-sm font-semibold">{translate("Look at the pattern. Choose what you think comes next.")}</p>
      </div>
      <div className="mb-4 rounded-3xl border border-border bg-card p-5">
        <div className="flex flex-wrap items-center justify-center gap-2" aria-label={translate("Choose what comes next")}>
          {round.shown.map((symbol, index) => <div key={`${roundIndex}-${index}`} data-testid="pattern-sequence-chip" className="grid h-16 w-16 place-items-center rounded-2xl border border-border bg-muted/30 text-4xl">{symbol}</div>)}
          <div className="grid h-16 w-16 place-items-center rounded-2xl border-2 border-dashed border-primary/60 bg-primary/10 text-3xl text-primary">?</div>
        </div>
        <button type="button" onClick={() => { onInteraction(); speak(round.spoken); rec.event("pattern_audio_replayed", "Child requested the pattern spoken again", { roundIndex }); }} className="mt-4 rounded-xl border border-border bg-background px-4 py-2 text-sm font-semibold">{translate("Hear the pattern")}</button>
      </div>
      <p className="mb-3 text-sm text-muted-foreground">{translate("Choose what comes next")}</p>
      <div className="grid grid-cols-3 gap-3">
        {options.map((option) => <button key={option} type="button" aria-label={`Choose ${option}`} aria-pressed={selected === option} onClick={() => choose(option)} className={`touch-target aspect-square rounded-2xl border-2 bg-card text-5xl shadow-sm ${selected === option ? "border-primary ring-2 ring-primary/30" : "border-border hover:border-primary"}`}>{option}</button>)}
      </div>
      {selected ? <p className="mt-3 text-sm text-muted-foreground" role="status">{translate("Your idea is saved.")}</p> : null}
      <div className="mt-4 flex flex-wrap justify-center gap-3">
        <button type="button" disabled={!selected} onClick={continueRound} className="touch-target rounded-2xl bg-primary px-5 py-3 text-sm font-bold text-primary-foreground disabled:opacity-40">{translate(roundIndex + 1 === rounds.length ? "Finish activity" : "Continue")}</button>
        <button type="button" onClick={stop} className="touch-target rounded-2xl border border-border bg-card px-4 py-3 text-sm font-semibold">{translate("Stop for now")}</button>
      </div>
    </div>
  );
}
