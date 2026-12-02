import { useMemo, useRef, useState } from "react";
import { GameConfig } from "@/data/games";
import { useLanguage } from "@/context/LanguageContext";
import { speak } from "@/lib/speech";
import LearningLabel from "../LearningLabel";
import { GameCompletionMetrics, withTrace } from "../gameCompletion";
import { createSessionRecorder } from "@/lib/gameAnalytics";
import { ODD_SETS } from "./oddOneOutSets";

interface Props {
  game: GameConfig;
  onInteraction: () => void;
  onComplete: (score: number, socialScore?: number, metrics?: GameCompletionMetrics) => void;
}


export default function OddOneOutEngine({ game, onInteraction, onComplete }: Props) {
  const { lang } = useLanguage();
  const tr = (value: string) => lang === "sq" ? ({
    "Odd One Out": "Gjej të ndryshmen",
    "Look at the pictures. Choose one that stands out to you.": "Shiko figurat. Zgjidh njërën që të bie në sy.",
    "You can notice something different in more than one way.": "Mund të vëresh dallime në më shumë se një mënyrë.",
    "Choose a picture": "Zgjidh një figurë",
    "Continue": "Vazhdo", "Finish activity": "Përfundo lojën", "Stop for now": "Ndalu për tani",
    "Round": "Raundi", "of": "nga", "Hear the prompt": "Dëgjo udhëzimin",
    "Your choice is saved.": "Zgjedhja jote u ruajt.",
    "You explored the pictures.": "Eksplorove figurat.",
    "No choice is marked right or wrong.": "Asnjë zgjedhje nuk shënohet si e saktë apo e gabuar.",
  } as Record<string,string>)[value] || value : value;
  const theme = String(game.config.theme || "animals");
  const rows = useMemo(() => {
    const items = Array.isArray(game.config.setItems) ? game.config.setItems as string[] : [];
    const oddIndex = typeof game.config.oddIndex === "number" ? game.config.oddIndex : -1;
    if (items.length >= 3 && oddIndex >= 0 && oddIndex < items.length) {
      return [{ group: items.filter((_,i) => i !== oddIndex), odd: items[oddIndex], reason: "" }];
    }
    return ODD_SETS[theme] || ODD_SETS.animals;
  }, [game.config.setItems, game.config.oddIndex, theme]);
  const rounds = useMemo(() => rows.slice(0,4), [rows]);
  const [roundIndex,setRoundIndex] = useState(0);
  const [selected,setSelected] = useState<string|null>(null);
  const [completedRounds,setCompletedRounds] = useState(0);
  const [finished,setFinished] = useState(false);
  const done = useRef(false);
  const rec = useMemo(() => createSessionRecorder(game.id), [game.id]);
  const row = rounds[roundIndex];
  const options = useMemo(() => row ? [...row.group,row.odd] : [], [row]);

  const finish = (stopped: boolean, completed: number) => {
    if (done.current) return;
    done.current = true;
    rec.event(stopped ? "child_requested_stop" : "odd_one_out_activity_finished", stopped ? "Child chose to stop" : "Child chose to finish", { completedRounds: completed, totalRounds: rounds.length });
    const metrics: GameCompletionMetrics = withTrace(rec, {
      completedSuccessfully: !stopped, trials: 0, correctTrials: 0, errors: 0, accuracy: 0,
      observations: [
        `The child explored ${completed} of ${rounds.length} picture groups.`,
        "The child selected and could revise one picture in each explored group.",
        "Selections are participation only; no answer, reasoning, categorization skill, or mastery was scored or inferred.",
        stopped ? "The child chose to stop; stopping is a valid outcome." : "The child chose when to finish.",
      ],
    });
    onComplete(0, undefined, metrics);
  };
  const choose = (option: string) => {
    if (!row) return;
    onInteraction();
    rec.event(selected && selected !== option ? "odd_choice_revised" : "odd_choice_selected", "Child selected a picture that stood out to them", { roundIndex, previousChoice: selected, selectedChoice: option });
    setSelected(option);
  };
  const advanceRound = () => {
    if (!row || !selected) return;
    onInteraction();
    rec.event("odd_choice_finalized", "Child finalized a picture choice", { roundIndex, selectedChoice: selected });
    const completed = completedRounds + 1;
    setCompletedRounds(completed);
    setSelected(null);
    if (roundIndex + 1 >= rounds.length) { setFinished(true); finish(false, completed); }
    else setRoundIndex(value => value + 1);
  };
  const stop = () => { if (!row) return; onInteraction(); setFinished(true); finish(true, completedRounds); };

  if (finished || !row) return <div className="mx-auto max-w-lg rounded-2xl border border-border bg-card p-6 text-center">
    <p className="text-lg font-semibold">{tr("You explored the pictures.")}</p>
    <p className="mt-2 text-sm text-muted-foreground">{tr("No choice is marked right or wrong.")}</p>
  </div>;

  return <div className="mx-auto max-w-lg text-center">
    <LearningLabel game={game}/>
    <div className="mb-4 rounded-2xl bg-muted/70 p-4">
      <div className="mb-2 flex items-center justify-between gap-2">
        <span className="text-xs font-black uppercase tracking-[0.16em] text-primary">{tr("Odd One Out")}</span>
        <span className="text-xs font-semibold text-muted-foreground">{tr("Round")} {roundIndex+1} {tr("of")} {rounds.length}</span>
      </div>
      <p className="text-sm font-semibold">{tr("Look at the pictures. Choose one that stands out to you.")}</p>
      <p className="mt-1 text-xs text-muted-foreground">{tr("You can notice something different in more than one way.")}</p>
    </div>
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-4" aria-label={tr("Choose a picture")}>
      {options.map((option,index) => <button key={`${roundIndex}-${index}-${option}`} type="button" data-testid="odd-one-out-option" data-option={option} aria-label={`Choose ${option}`} aria-pressed={selected===option} onClick={() => choose(option)} className={`touch-target aspect-square rounded-3xl border-2 bg-card text-6xl shadow-sm transition-colors ${selected===option ? "border-primary ring-4 ring-primary/20" : "border-border hover:border-primary"}`}><span aria-hidden="true">{option}</span></button>)}
    </div>
    <p className="mt-3 min-h-6 text-sm text-muted-foreground" role="status" aria-live="polite">{selected ? tr("Your choice is saved.") : tr("Choose a picture")}</p>
    <div className="mt-4 flex flex-wrap justify-center gap-2">
      <button type="button" onClick={() => { onInteraction(); speak("Look at the pictures. Choose one that stands out to you."); rec.event("odd_prompt_replayed","Child requested the prompt again",{roundIndex}); }} className="rounded-xl border border-border bg-background px-4 py-3 text-sm font-semibold">{tr("Hear the prompt")}</button>
      <button type="button" onClick={advanceRound} disabled={!selected} className="touch-target rounded-xl bg-primary px-5 py-3 text-sm font-bold text-primary-foreground disabled:opacity-40">{tr(roundIndex+1===rounds.length ? "Finish activity" : "Continue")}</button>
      <button type="button" onClick={stop} className="touch-target rounded-xl border border-border bg-background px-4 py-3 text-sm font-semibold">{tr("Stop for now")}</button>
    </div>
  </div>;
}
