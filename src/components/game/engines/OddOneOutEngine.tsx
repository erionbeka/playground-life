import { useMemo, useRef, useState } from "react";
import { GameConfig } from "@/data/games";
import { useLanguage } from "@/context/LanguageContext";
import { speak } from "@/lib/speech";
import LearningLabel from "../LearningLabel";
import { GameCompletionMetrics, withTrace } from "../gameCompletion";
import { createSessionRecorder } from "@/lib/gameAnalytics";

interface Props {
  game: GameConfig;
  onInteraction: () => void;
  onComplete: (score: number, socialScore?: number, metrics?: GameCompletionMetrics) => void;
}
interface OddRow { group: string[]; odd: string; reason: string; }

export const ODD_SETS: Record<string, OddRow[]> = {
  animals: [
    { group: ["🐕", "🐈", "🐇"], odd: "🚗", reason: "a car is not an animal" },
    { group: ["🐸", "🐟", "🦆"], odd: "🍕", reason: "pizza is not an animal" },
    { group: ["🐘", "🦒", "🐄"], odd: "🪑", reason: "a chair is not an animal" },
    { group: ["🦁", "🐯", "🐻"], odd: "🎈", reason: "a balloon is not an animal" },
  ],
  food: [
    { group: ["🍎", "🍌", "🍇"], odd: "🚲", reason: "a bike is not food" },
    { group: ["🥕", "🌽", "🥦"], odd: "🐶", reason: "a dog is not a vegetable" },
    { group: ["🍞", "🧇", "🥐"], odd: "🚀", reason: "a rocket is not food" },
    { group: ["🧀", "🥛", "🍳"], odd: "🌳", reason: "a tree is not food" },
  ],
  vehicles: [
    { group: ["🚗", "🚌", "🚕"], odd: "🍌", reason: "a banana is not a vehicle" },
    { group: ["✈️", "🚁", "🎈"], odd: "🐸", reason: "a frog does not fly with people inside" },
    { group: ["🚂", "🚲", "🛵"], odd: "🏠", reason: "a house is not a vehicle" },
    { group: ["⛵", "🛶", "🚤"], odd: "🎸", reason: "a guitar is not a vehicle" },
  ],
  shapes: [
    { group: ["⭕", "🟠", "⚪"], odd: "🔺", reason: "the triangle has corners; the others are round" },
    { group: ["🟦", "🔲", "🟨"], odd: "🔵", reason: "the circle has no corners; the others have four sides" },
    { group: ["🔺", "🔻", "⛰️"], odd: "⭕", reason: "the circle is not pointy like the others" },
    { group: ["⭐", "🌟", "✨"], odd: "🧊", reason: "the ice cube is not a star shape" },
  ],
  colors: [
    { group: ["🔴", "🌹", "🍓"], odd: "🔵", reason: "the blue circle is not red" },
    { group: ["🔵", "💧", "🫐"], odd: "🟡", reason: "the yellow circle is not blue" },
    { group: ["🟢", "🥝", "🌲"], odd: "🟣", reason: "the purple circle is not green" },
    { group: ["🟡", "🍋", "🌻"], odd: "🍎", reason: "the apple is not yellow" },
  ],
  letters: [
    { group: ["A", "B", "C"], odd: "7", reason: "seven is a number, not a letter" },
    { group: ["1", "2", "3"], odd: "E", reason: "E is a letter, not a number" },
    { group: ["D", "E", "F"], odd: "🍎", reason: "an apple is not a letter" },
    { group: ["4", "5", "6"], odd: "🚗", reason: "a car is not a number" },
  ],
  bodyparts: [
    { group: ["✋", "🦶", "👂"], odd: "🍌", reason: "a banana is not a body part" },
    { group: ["👁️", "👃", "👄"], odd: "🚗", reason: "a car is not a body part" },
    { group: ["💪", "🦵", "🦷"], odd: "🍕", reason: "pizza is not a body part" },
    { group: ["🖐️", "🦻", "👅"], odd: "🎈", reason: "a balloon is not a body part" },
  ],
  music: [
    { group: ["🎸", "🎹", "🥁"], odd: "🍎", reason: "an apple is not an instrument" },
    { group: ["🎺", "🎻", "🔔"], odd: "🐸", reason: "a frog is not an instrument" },
    { group: ["🎤", "🎧", "🪈"], odd: "🧦", reason: "a sock is not an instrument" },
    { group: ["🪘", "🎷", "🪗"], odd: "📚", reason: "a book is not an instrument" },
  ],
  nature: [
    { group: ["🌳", "🌸", "🌿"], odd: "🚂", reason: "a train is not part of nature" },
    { group: ["☀️", "🌙", "⭐"], odd: "🍔", reason: "a burger is not in the sky" },
    { group: ["🍄", "🍂", "🌊"], odd: "👟", reason: "a shoe is not part of nature" },
    { group: ["🌈", "☁️", "❄️"], odd: "🪑", reason: "a chair is not weather" },
  ],
  weather: [
    { group: ["☀️", "🌤️", "🌞"], odd: "⛄", reason: "the snowman is not a sun thing" },
    { group: ["🌧️", "💧", "🌊"], odd: "🔥", reason: "fire is not wet weather" },
    { group: ["❄️", "⛄", "🧤"], odd: "🏖️", reason: "the beach is not cold weather" },
    { group: ["⚡", "🌩️", "⛈️"], odd: "🌈", reason: "the rainbow comes after storms, not during" },
  ],
  instruments: [
    { group: ["🎸", "🎹", "🥁"], odd: "🚗", reason: "a car is not an instrument" },
    { group: ["🎤", "🎻", "🔔"], odd: "🍕", reason: "pizza is not an instrument" },
    { group: ["🎺", "🪈", "🪗"], odd: "🧸", reason: "a teddy is not an instrument" },
    { group: ["🪘", "🎷", "🎧"], odd: "🌳", reason: "a tree is not an instrument" },
  ],
  toys: [
    { group: ["🧸", "🪁", "🎲"], odd: "🥕", reason: "a carrot is not a toy" },
    { group: ["⚽", "🏀", "🏈"], odd: "🧦", reason: "a sock is not a toy ball" },
    { group: ["🎨", "🪄", "🧩"], odd: "🐘", reason: "an elephant is not a toy" },
  ],
sea: [
    { group: ["🐠", "🐟", "🐡"], odd: "🐘", reason: "an elephant does not live in the sea" },
    { group: ["🐙", "🦑", "🦀"], odd: "🐦", reason: "a bird is not a sea creature" },
    { group: ["🐬", "🐳", "🦈"], odd: "🐄", reason: "a cow is not a sea animal" },
    { group: ["🐚", "🪸", "🐢"], odd: "🐝", reason: "a bee is not a sea creature" },
  ],
  expertAnimals: [
    { group: ["🐕", "🐈", "🐇"], odd: "🦜", reason: "a parrot is a bird — the other three are furry pets" },
    { group: ["🐶", "🐕", "🐩"], odd: "🐱", reason: "a cat is not a dog — the others are all dogs" },
    { group: ["🐘", "🦒", "🐄"], odd: "🐳", reason: "a whale lives in the sea; the others are land animals" },
    { group: ["🐔", "🦆", "🐤"], odd: "🐴", reason: "a horse does not lay eggs; the others are farm birds" },
    { group: ["🦈", "🐬", "🐳"], odd: "🐢", reason: "a turtle has a shell; the others are smooth swimmers" },
    { group: ["🐝", "🐜", "🦋"], odd: "🐌", reason: "a snail has no wings; the others are flying insects" },
  ],
  expertFood: [
    { group: ["🍎", "🍌", "🍇"], odd: "🥕", reason: "a carrot is a vegetable; the others are fruit" },
    { group: ["🥕", "🥦", "🍅"], odd: "🍦", reason: "ice cream is a sweet treat; the others are healthy vegetables" },
    { group: ["🥐", "🍞", "🧇"], odd: "🍕", reason: "pizza is dinner food; the others are breakfast breads" },
    { group: ["🍪", "🍰", "🧁"], odd: "🍎", reason: "an apple is nature's snack; the others are baked sweets" },
    { group: ["🥛", "🧀", "🍦"], odd: "🥤", reason: "a soda is fizzy; the others are made from milk" },
    { group: ["🍇", "🍊", "🍉"], odd: "🌽", reason: "corn is a vegetable, not a fruit" },
  ],
};

export default function OddOneOutEngine({ game, onInteraction, onComplete }: Props) {
  const theme = String(game.config.theme || "animals");
  const { difficulty, supportLevel } = getAdaptiveGameConfig(game);
  const rows = useMemo<OddRow[]>(() => {
    const authoredItems = Array.isArray(game.config.setItems) ? (game.config.setItems as string[]) : [];
    const authoredOdd = typeof game.config.oddIndex === "number" ? game.config.oddIndex : -1;
    return authoredItems.length > 0 && authoredOdd >= 0 && authoredOdd < authoredItems.length
      ? [{
          group: authoredItems.filter((_, i) => i !== authoredOdd),
          odd: authoredItems[authoredOdd],
          reason: typeof game.config.oddReason === "string" ? game.config.oddReason : "it does not belong with the others",
        }]
      : ODD_SETS[theme] || ODD_SETS.animals;
  }, [game.config.setItems, game.config.oddIndex, game.config.oddReason, theme]);
  const roundCount = difficulty === "easy" || supportLevel === "high" ? Math.min(3, rows.length) : Math.min(4, rows.length);
  const adaptive = useAdaptiveSupport({ baseDelay: 6000 });

  const rounds = useMemo(
    () => Array.from({ length: roundCount }, (_, index) => rows[index % rows.length]),
    [roundCount, rows]
  );

  const [roundIndex, setRoundIndex] = useState(0);
  const [prompts, setPrompts] = useState(0);
  const [combo, setCombo] = useState(0);
  const [wrongPicks, setWrongPicks] = useState<string[]>([]);
  const [feedback, setFeedback] = useState("Which one does not belong?");
  const comboRef = useRef(0);
  const completedRef = useRef(false);
  const boardRef = useRef<HTMLDivElement | null>(null);
  const { playTapSound } = useGameAudio();
  const { bursts, fireBurst } = useBursts();
  const { controls, wobble } = useWobble();
  const rec = useMemo(() => createSessionRecorder(game.id), [game.id]);

  const hintVisible = useHintLadder({
    enabled: supportLevel === "high" || adaptive.errorStreak >= 1,
    delayMs: adaptive.hintDelay,
    resetKey: roundIndex,
  });
  const row = rounds[roundIndex];

  const optionsByRoundRef = useRef(new Map<number, string[]>());
  const options = useMemo(() => {
    if (!row) return [];
    const existing = optionsByRoundRef.current.get(roundIndex);
    if (existing) return existing;

    const baseGroupSize = supportLevel === "high" ? 2 : 3;
    const groupSize = Math.max(2, baseGroupSize + Math.min(0, adaptive.distractorAdjust));
    const nextOptions = shuffleItems([...row.group.slice(0, groupSize), row.odd]);
    optionsByRoundRef.current.set(roundIndex, nextOptions);
    return nextOptions;
  }, [adaptive.distractorAdjust, roundIndex, row, supportLevel]);

  useEffect(() => {
    speak("Which one does not belong?");
    rec.mark();
  }, [rec, roundIndex]);

  if (!row) return null;

  const handlePick = (option: string) => {
    const pickKey = `${roundIndex}:${option}`;
    if (wrongPicks.includes(pickKey)) return;

    onInteraction();
    if (option === row.odd) {
      rec.trial({
        stimulus: `odd:${theme}#${roundIndex}`,
        correct: true,
        positionIndex: options.indexOf(option),
        choiceCount: options.length,
        options,
        prompted: wrongPicks.length > 0 || hintVisible,
      });
      adaptive.recordSuccess(wrongPicks.length > 0 || hintVisible);
      comboRef.current += 1;
      setCombo(comboRef.current);
      setWrongPicks([]);
      playTapSound();
      fireBurst(50, 45, option);
      speak(`Yes! ${row.reason}.`);
      const nextRound = roundIndex + 1;
      if (nextRound >= rounds.length) {
        if (completedRef.current) return;
        completedRef.current = true;
        const metrics = buildCompletionMetrics({
          trials: rounds.length + prompts,
          correctTrials: rounds.length,
          errors: prompts,
          masteryThreshold: masteryForSupport(supportLevel),
          attemptsBySkill: { reasoning: rounds.length + prompts, categorization: rounds.length + prompts },
          observations: [
            `Solved all ${rounds.length} odd-one-out puzzles.`,
            prompts > 0 ? `Made ${prompts} incorrect choice${prompts === 1 ? "" : "s"} before finding the difference.` : "Found every different item on the first try.",
            "The game provided a spoken retry cue after incorrect choices; adult prompting was not separately recorded.",
          ],
        });
        onComplete(metrics.accuracy, undefined, withTrace(rec, metrics));
        return;
      }
      setRoundIndex(nextRound);
      setFeedback("Which one does not belong?");
      return;
    }

    comboRef.current = 0;
    setCombo(0);
    setPrompts((value) => value + 1);
    setWrongPicks((current) => [...current, pickKey]);
    adaptive.recordError();    rec.trial({
      stimulus: `odd:${theme}#${roundIndex}`,
      correct: false,
      positionIndex: options.indexOf(option),
      choiceCount: options.length,
      prompted: false,
    });
    wobble();
    playTapSound();
    setFeedback(`Good thinking. Look again — which one is different?`);
    speak("Look again. Which one is different?");
  };

  return (
    <div className="mx-auto max-w-lg text-center">
      <LearningLabel game={game} />
      <p className="mb-2 text-xs font-black uppercase tracking-[0.2em] text-primary">Odd One Out · Thinking</p>
      <p id="odd-one-out-feedback" className="mb-2 text-sm font-semibold text-foreground" role="status" aria-live="polite">{feedback}</p>

      <div ref={boardRef} className="relative rounded-[2rem] border border-border bg-gradient-to-br from-sky-50/80 to-violet-50/70 p-6 shadow-sm">
        <div className="mb-4 flex items-center justify-between">
          <span className="text-xs font-bold uppercase tracking-wide text-muted-foreground">
            Round {roundIndex + 1} of {rounds.length}
          </span>
          <TokenStrip earned={roundIndex} total={rounds.length} token="🔍" />
        </div>
        <ComboBadge combo={combo} />
        <motion.div animate={controls} className={`grid gap-3 ${options.length > 3 ? "grid-cols-2 sm:grid-cols-4" : "grid-cols-3"}`}>
          {options.map((option) => {
            const pickKey = `${roundIndex}:${option}`;
            const dimmed = wrongPicks.includes(pickKey);
            return (
              <motion.button
                key={option}
                whileTap={{ scale: 0.92 }}
                onClick={() => handlePick(option)}
                disabled={dimmed}
                aria-label={`Choose ${option}`}
                aria-describedby="odd-one-out-feedback"
                data-testid="odd-one-out-option"
                data-option={option}
                className={`touch-target aspect-square rounded-3xl border-2 bg-card text-6xl shadow-sm transition-colors ${
                  hintVisible && option === row.odd && !dimmed
                    ? "animate-pulse border-amber-400 ring-4 ring-amber-300/60"
                    : dimmed
                      ? "border-border opacity-40"
                      : "border-border hover:border-primary"
                }`}
              >
                <span aria-hidden="true">{option}</span>
              </motion.button>
            );
          })}
          <BurstLayer bursts={bursts} />
        </motion.div>
        <p className="mt-4 text-xs text-muted-foreground">Three pictures match. One is different.</p>
      </div>
    </div>
  );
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
