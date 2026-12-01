import { useMemo, useRef, useState } from "react";
import { GameConfig } from "@/data/games";
import { useLanguage } from "@/context/LanguageContext";
import { shuffleItems } from "@/lib/shuffle";
import { getAdaptiveGameConfig } from "@/lib/gameProgression";
import { GameCompletionMetrics, withTrace } from "../gameCompletion";
import { createSessionRecorder } from "@/lib/gameAnalytics";
import LearningLabel from "../LearningLabel";
import RoundProgress from "../RoundProgress";

interface Props {
  game: GameConfig;
  onInteraction: () => void;
  onComplete: (score: number, socialScore?: number, metrics?: GameCompletionMetrics) => void;
}

interface Situation {
  text: string;
  cue: string;
}

interface FeelingOption {
  key: string;
  label: string;
  emoji: string;
}

const FEELINGS: FeelingOption[] = [
  { key: "happy", label: "Happy", emoji: "😊" },
  { key: "sad", label: "Sad", emoji: "😢" },
  { key: "angry", label: "Angry", emoji: "😠" },
  { key: "surprised", label: "Surprised", emoji: "😲" },
  { key: "scared", label: "Scared", emoji: "😨" },
  { key: "calm", label: "Calm", emoji: "😌" },
  { key: "something-else", label: "Something else", emoji: "💭" },
  { key: "not-sure", label: "Not sure", emoji: "🤔" },
];

const SITUATIONS: Situation[] = [
  { text: "You get a shiny new toy!", cue: "🎁" },
  { text: "Your ice cream falls on the ground.", cue: "🍦" },
  { text: "A balloon pops loudly out of nowhere.", cue: "🎈" },
  { text: "Someone knocks over your tower on purpose.", cue: "🧱" },
  { text: "Your friend shares their snack with you.", cue: "🍪" },
  { text: "Your favourite balloon flies away.", cue: "🎈" },
  { text: "Thunder booms very close to the window.", cue: "⛈️" },
  { text: "You are wrapped in a warm blanket.", cue: "🛋️" },
  { text: "The lights go out suddenly.", cue: "🔌" },
  { text: "A big dog barks right next to you.", cue: "🐕" },
  { text: "You wait your turn and then it is your turn.", cue: "⏳" },
  { text: "Someone takes your snack without asking.", cue: "🍎" },
];

const SQ_STORIES: Record<string, string> = {
  "You get a shiny new toy!": "Merr një lodër të re e me shkëlqim!",
  "Your ice cream falls on the ground.": "Akullorja të bie në tokë.",
  "A balloon pops loudly out of nowhere.": "Një balonë pëlcet papritur me zhurmë.",
  "Someone knocks over your tower on purpose.": "Dikush ta rrëzon kullën me qëllim.",
  "Your friend shares their snack with you.": "Shoku ose shoqja ta ndan ushqimin me ty.",
  "Your favourite balloon flies away.": "Balona jote e preferuar fluturon larg.",
  "Thunder booms very close to the window.": "Dëgjohet një bubullimë e fortë afër dritares.",
  "You are wrapped in a warm blanket.": "Je mbështjellë me një batanije të ngrohtë.",
  "The lights go out suddenly.": "Dritat fiken papritur.",
  "A big dog barks right next to you.": "Një qen i madh leh pranë teje.",
  "You wait your turn and then it is your turn.": "Pret radhën dhe pastaj vjen radha jote.",
  "Someone takes your snack without asking.": "Dikush ta merr ushqimin pa të pyetur.",
};

const SQ_FEELINGS: Record<string, string> = {
  happy: "I/e lumtur",
  sad: "I/e mërzitur",
  angry: "I/e zemëruar",
  surprised: "I/e befasuar",
  scared: "I/e frikësuar",
  calm: "I/e qetë",
  "something-else": "Diçka tjetër",
  "not-sure": "Nuk jam i/e sigurt",
};

const SQ_COPY: Record<string, string> = {
  "How might someone feel?": "Si mund të ndihet dikush?",
  "Different people can feel different things in the same situation. Any choice is okay.": "Njerëz të ndryshëm mund të ndihen ndryshe në të njëjtën situatë. Çdo zgjedhje është në rregull.",
  "Choose an idea, or choose something else or not sure.": "Zgjidh një ide, ose zgjidh diçka tjetër apo nuk jam i/e sigurt.",
  "Next situation": "Situata tjetër",
  "Finish": "Përfundo",
  "Stop here": "Ndalu këtu",
  "You can change your choice before moving on.": "Mund ta ndryshosh zgjedhjen para se të vazhdosh.",
  "No feeling selected": "Nuk është zgjedhur asnjë ndjenjë",
};

function localized(value: string, lang: "en" | "sq") {
  return lang === "sq" ? SQ_COPY[value] || value : value;
}

export default function SituationFeelingsEngine({ game, onInteraction, onComplete }: Props) {
  const { lang } = useLanguage();
  const { difficulty, supportLevel } = getAdaptiveGameConfig(game);
  const roundCount = difficulty === "easy" || supportLevel === "high" ? 2 : difficulty === "medium" ? 3 : 4;
  const rounds = useMemo(() => shuffleItems(SITUATIONS).slice(0, roundCount), [roundCount]);
  const [roundIndex, setRoundIndex] = useState(0);
  const [selected, setSelected] = useState<string | null>(null);
  const [selections, setSelections] = useState<Array<{ situation: string; feeling: string }>>([]);
  const completedRef = useRef(false);
  const rec = useMemo(() => createSessionRecorder(game.id), [game.id]);
  const round = rounds[roundIndex];

  const finish = (stopped: boolean) => {
    if (completedRef.current) return;
    completedRef.current = true;
    rec.event(stopped ? "child_requested_stop" : "situation_exploration_finished", stopped ? "The child chose to stop" : "The child chose to finish exploring situations", {
      completedScenes: selections.length,
    });
    const metrics: GameCompletionMetrics = withTrace(rec, {
      completedSuccessfully: !stopped,
      trials: 0,
      correctTrials: 0,
      errors: 0,
      accuracy: 0,
      observations: [
        `The child selected or explored ${selections.length} possible feeling response(s) across everyday situation pictures.`,
        "Feeling choices are possibilities selected by the child, not observations of anyone's actual internal state.",
        "The activity has no correct answer, emotion-recognition score, emotional-awareness score, perspective-taking score, or mastery claim.",
        stopped ? "The child chose to stop; stopping is a valid outcome." : "The child chose when to finish exploring.",
      ],
    });
    onComplete(0, undefined, metrics);
  };

  const choose = (feeling: FeelingOption) => {
    if (completedRef.current || !round) return;
    onInteraction();
    const revised = selected !== null;
    setSelected(feeling.key);
    setSelections((previous) => {
      const next = [...previous];
      next[roundIndex] = { situation: round.text, feeling: feeling.key };
      return next;
    });
    rec.event(revised ? "situation_feeling_revised" : "situation_feeling_selected", feeling.key, {
      sceneIndex: roundIndex,
      situation: round.text,
      previousFeeling: selected,
      selectedFeeling: feeling.key,
    });
  };

  const next = () => {
    if (!selected || completedRef.current) return;
    if (roundIndex + 1 >= rounds.length) {
      finish(false);
      return;
    }
    rec.event("situation_scene_advanced", round.text, { sceneIndex: roundIndex });
    setRoundIndex((value) => value + 1);
    setSelected(null);
  };

  if (!round) return null;

  return (
    <div className="mx-auto max-w-lg">
      <LearningLabel game={game} />
      <div className="mb-3 rounded-2xl bg-muted/70 p-3 text-center">
        <p className="text-xs font-black uppercase tracking-[0.2em] text-primary">{localized("How might someone feel?", lang)}</p>
      </div>
      <div className="rounded-[2rem] border border-border bg-gradient-to-br from-emerald-50/80 to-sky-50/70 p-5 shadow-sm">
        <div className="mb-4 flex items-center justify-between">
          <RoundProgress current={roundIndex} total={rounds.length} />
          <span className="text-xs font-semibold text-muted-foreground">{lang === "sq" ? `Situata ${roundIndex + 1} nga ${rounds.length}` : `Situation ${roundIndex + 1} of ${rounds.length}`}</span>
        </div>
        <p className="mb-4 text-center text-sm font-semibold text-foreground">{localized("Different people can feel different things in the same situation. Any choice is okay.", lang)}</p>
        <div className="mx-auto mb-5 w-fit rounded-3xl border border-border bg-card p-5 text-center shadow-sm">
          <span aria-hidden="true" className="block text-5xl">{round.cue}</span>
          <p className="mt-3 max-w-xs font-display text-lg font-bold leading-snug text-foreground">
            {lang === "sq" ? SQ_STORIES[round.text] || round.text : round.text}
          </p>
        </div>
        <p className="mb-3 text-center text-xs text-muted-foreground">{localized("Choose an idea, or choose something else or not sure.", lang)}</p>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {FEELINGS.map((feeling) => {
            const label = lang === "sq" ? SQ_FEELINGS[feeling.key] : feeling.label;
            return (
              <button
                key={feeling.key}
                type="button"
                onClick={() => choose(feeling)}
                aria-pressed={selected === feeling.key}
                className={`touch-target rounded-2xl border-2 bg-card p-3 text-center shadow-sm transition-colors ${selected === feeling.key ? "border-primary ring-2 ring-primary/30" : "border-border hover:border-primary"}`}
              >
                <span aria-hidden="true" className="block text-4xl">{feeling.emoji}</span>
                <span className="mt-1 block text-xs font-black uppercase tracking-wide text-muted-foreground">{label}</span>
              </button>
            );
          })}
        </div>
        <p className="mt-4 text-center text-xs text-muted-foreground">{localized("You can change your choice before moving on.", lang)}</p>
        <div className="mt-5 flex flex-wrap justify-center gap-3">
          <button type="button" disabled={!selected} onClick={next} className="touch-target rounded-2xl bg-primary px-5 py-3 text-sm font-bold text-primary-foreground disabled:opacity-40">
            {localized(roundIndex + 1 === rounds.length ? "Finish" : "Next situation", lang)}
          </button>
          <button type="button" onClick={() => finish(true)} className="touch-target rounded-2xl border border-border px-5 py-3 text-sm font-semibold text-muted-foreground">
            {localized("Stop here", lang)}
          </button>
        </div>
      </div>
    </div>
  );
}
