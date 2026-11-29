import { useState, useMemo, useRef } from "react";
import { GameConfig } from "@/data/games";
import { useLanguage } from "@/context/LanguageContext";
import { speak } from "@/lib/speech";
import LearningLabel from "../LearningLabel";
import RoundProgress from "../RoundProgress";
import { useGameAudio } from "../useGameAudio";
import { BurstLayer, useBursts } from "../Juice";
import { createSessionRecorder } from "@/lib/gameAnalytics";
import { buildCompletionMetrics, masteryForSupport, withTrace, type GameCompletionMetrics } from "../gameCompletion";

interface Props {
  game: GameConfig;
  onInteraction: () => void;
  onComplete: (score: number, socialScore?: number, metrics?: GameCompletionMetrics) => void;
}

interface StoryScenario {
  title: string;
  situation: string;
  emoji: string;
  choices: {
    text: string;
    emoji: string;
    correct: boolean;
    feedback: string;
  }[];
}

const SQ_SOCIAL_COPY: Record<string, string> = {
  "Sharing at Play": "Ndarja gjatë lojës",
  "Blob wants to play with the red fire truck, but Sam is already holding it. What should Blob do?": "Blob dëshiron të luajë me kamionin e kuq të zjarrfikësve, por Sam po e mban në dorë. Çfarë mund të bëjë Blob?",
  "Ask politely: 'Can I have a turn when you're done?'": "Pyet me mirësjellje: “A mund ta kem radhën kur të përfundosh?”",
  "Great job! Asking politely is a kind and successful choice.": "Shumë mirë! Të kërkosh me mirësjellje është zgjedhje e mirë.",
  "Grab the toy away": "Ia merr lodrën nga dora",
  "Taking a toy can hurt someone. Let's find another way to ask or take a turn.": "Marrja e lodrës nga dora mund ta lëndojë dikë. Të gjejmë një mënyrë tjetër për të kërkuar ose për të pritur radhën.",
  "Find another fun toy to play with together": "Gjeni një lodër tjetër argëtuese për të luajtur së bashku",
  "Wonderful teamwork! Playing together is super fun.": "Bashkëpunim i mrekullueshëm! Të luash së bashku është shumë argëtuese.",
  "Waiting Patiently": "Pritja me durim",
  "Blob is standing in line for the slide, but there are two friends ahead. What should Blob do?": "Blob po pret në radhë për rrëshqitëse, por para tij janë edhe dy shokë. Çfarë mund të bëjë Blob?",
  "Count slowly and wait for the turn": "Numëro ngadalë dhe prit radhën",
  "Awesome patience! Taking turns keeps games safe and fun.": "Sa durim i mirë! Kur presim radhën, loja mbetet e sigurt dhe argëtuese.",
  "Push ahead in line": "Shtyhet përpara në radhë",
  "Pushing can hurt. Let's find a safe way to wait or join.": "Shtyrja mund të lëndojë. Të gjejmë një mënyrë të sigurt për të pritur ose për t’u bashkuar.",
  "Cheer for friends going down the slide": "Inkurajoji shokët që rrëshqasin",
  "So kind! Cheering for friends makes everyone happy.": "Sa gjest i mirë! Kur i inkurajojmë shokët, të gjithë ndihen mirë.",
  "Handling Changes": "Përballimi i ndryshimeve",
  "It is time to clean up blocks and go outside, but Blob wants to keep building. What should Blob do?": "Është koha t’i mbledhim kubat dhe të dalim jashtë, por Blob dëshiron të vazhdojë ndërtimin. Çfarë mund të bëjë Blob?",
  "Take a deep breath and help clean up": "Merr frymë thellë dhe ndihmo në mbledhje",
  "Fantastic self-control! Outside play awaits us.": "Shumë mirë që u përmbajte! Loja jashtë po na pret.",
  "Throw the blocks on the floor": "I hedh kubat në dysheme",
  "Throwing blocks can hurt someone. We can ask for help, a pause, or another plan.": "Hedhja e kubave mund ta lëndojë dikë. Mund të kërkojmë ndihmë, pushim ose një plan tjetër.",
  "Ask: 'Can we build this again tomorrow?'": "Pyet: “A mund ta ndërtojmë përsëri nesër?”",
  "Great problem-solving! Planning ahead makes transitions easy.": "Zgjidhje shumë e mirë! Kur planifikojmë paraprakisht, kalimi në aktivitetin tjetër bëhet më i lehtë.",
  "Show a turn card or point to the truck": "Trego kartën e radhës ose drejto gishtin te kamioni.",
  "Show a waiting card or ask how many turns are left": "Trego kartën e pritjes ose pyet sa radhë kanë mbetur.",
  "Ask for one more minute or show a 'later' card": "Kërko edhe një minutë ose trego kartën 'më vonë'.",
  "A picture or a point can show what you want too.": "Edhe një figurë ose tregimi me gisht mund të tregojë çfarë dëshiron.",
  "A card, a question, or waiting can help you know what comes next.": "Një kartë, një pyetje ose pritja mund të të ndihmojë të kuptosh çfarë vjen më pas.",
  "Asking for more time is another way to make a plan.": "Të kërkosh edhe pak kohë është një mënyrë tjetër për të bërë plan.",
  "Blob's Social Adventure": "Aventura shoqërore e Blob-it"
};
function socialText(value: string, lang: "en" | "sq"): string {
  return lang === "sq" ? SQ_SOCIAL_COPY[value] || value : value;
}

const SOCIAL_SCENARIOS: StoryScenario[] = [
  {
    title: "Sharing at Play",
    situation: "Blob wants to play with the red fire truck, but Sam is already holding it. What should Blob do?",
    emoji: "🚒",
    choices: [
      { text: "Ask politely: 'Can I have a turn when you're done?'", emoji: "🗣️", correct: true, feedback: "Great job! Asking politely is a kind and successful choice." },
      { text: "Show a turn card or point to the truck", emoji: "👉", correct: true, feedback: "A picture or a point can show what you want too." },
      { text: "Grab the toy away", emoji: "✋", correct: false, feedback: "Taking a toy can hurt someone. Let's find another way to ask or take a turn." },
      { text: "Find another fun toy to play with together", emoji: "🧸", correct: true, feedback: "Wonderful teamwork! Playing together is super fun." }
    ]
  },
  {
    title: "Waiting Patiently",
    situation: "Blob is standing in line for the slide, but there are two friends ahead. What should Blob do?",
    emoji: "🛝",
    choices: [
      { text: "Count slowly and wait for the turn", emoji: "⏳", correct: true, feedback: "Awesome patience! Taking turns keeps games safe and fun." },
      { text: "Push ahead in line", emoji: "🏃", correct: false, feedback: "Pushing can hurt. Let's find a safe way to wait or join." },
      { text: "Cheer for friends going down the slide", emoji: "🙌", correct: true, feedback: "So kind! Cheering for friends makes everyone happy." },
      { text: "Show a waiting card or ask how many turns are left", emoji: "🕒", correct: true, feedback: "A card, a question, or waiting can help you know what comes next." }
    ]
  },
  {
    title: "Handling Changes",
    situation: "It is time to clean up blocks and go outside, but Blob wants to keep building. What should Blob do?",
    emoji: "🧱",
    choices: [
      { text: "Take a deep breath and help clean up", emoji: "🌬️", correct: true, feedback: "Fantastic self-control! Outside play awaits us." },
      { text: "Throw the blocks on the floor", emoji: "💥", correct: false, feedback: "Throwing blocks can hurt someone. We can ask for help, a pause, or another plan." },
      { text: "Ask: 'Can we build this again tomorrow?'", emoji: "📅", correct: true, feedback: "Great problem-solving! Planning ahead makes transitions easy." },
      { text: "Ask for one more minute or show a 'later' card", emoji: "⏸️", correct: true, feedback: "Asking for more time is another way to make a plan." }
    ]
  }
];

export default function SocialStoryEngine({ game, onInteraction, onComplete }: Props) {
  const { lang } = useLanguage();
  const scenarios = useMemo(() => {
    const custom = game.config.scenarios as StoryScenario[] | undefined;
    return custom && custom.length > 0 ? custom : SOCIAL_SCENARIOS;
  }, [game.config.scenarios]);

  const [currentIndex, setCurrentIndex] = useState(0);
  const [selectedChoice, setSelectedChoice] = useState<number | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const recorder = useMemo(() => createSessionRecorder(game.id), [game.id]);
  const attemptsRef = useRef(0);
  const acceptedRef = useRef(0);
  const errorsRef = useRef(0);
  const { playCelebrationSound, playTapSound } = useGameAudio();
  const { bursts, fireBurst } = useBursts();

  const currentScenario = scenarios[currentIndex];

  const handleSelect = (index: number, choice: typeof currentScenario.choices[0], event: React.MouseEvent<HTMLButtonElement>) => {
    if (selectedChoice !== null) return;
    onInteraction();
    setSelectedChoice(index);
    const feedback = socialText(choice.feedback, lang);
    setMessage(feedback);
    speak(feedback);
    attemptsRef.current += 1;
    if (choice.correct) acceptedRef.current += 1;
    else errorsRef.current += 1;
    recorder.event("social_story_choice", "A story response was selected", {
      scenario: currentScenario.title,
      choice: choice.text,
      accepted: choice.correct,
      choiceIndex: index,
      choiceCount: currentScenario.choices.length,
    });
    recorder.trial({
      stimulus: currentScenario.title,
      correct: choice.correct,
      positionIndex: index,
      choiceCount: currentScenario.choices.length,
      prompted: false,
      promptLevel: "independent",
      options: currentScenario.choices.map((option) => option.text),
    });

    const rect = event.currentTarget.getBoundingClientRect();
    const x = Math.round((rect.left + rect.width / 2 / window.innerWidth) * 100);
    const y = Math.round((rect.top / window.innerHeight) * 100);

    if (choice.correct) {
      playTapSound();
      fireBurst(x, y, "⭐");
      window.setTimeout(() => {
        if (currentIndex + 1 < scenarios.length) {
          setCurrentIndex((prev) => prev + 1);
          setSelectedChoice(null);
          setMessage(null);
        } else {
          playCelebrationSound();
          const metrics = buildCompletionMetrics({
            trials: attemptsRef.current,
            correctTrials: acceptedRef.current,
            errors: errorsRef.current,
            masteryThreshold: masteryForSupport("moderate"),
            attemptsBySkill: { "social-problem-solving": attemptsRef.current },
            observations: [
              `Completed ${scenarios.length} everyday story scenarios.`,
              `Selected ${acceptedRef.current} accepted responses across ${attemptsRef.current} attempts.`,
              "Accepted choices included different ways to participate; speech was not required.",
            ],
          });
          onComplete(100, undefined, withTrace(recorder, metrics));
        }
      }, 1400);
    } else {
      window.setTimeout(() => {
        setSelectedChoice(null);
        setMessage(null);
      }, 1600);
    }
  };

  return (
    <div className="mx-auto max-w-xl px-4 py-3 relative">
      <BurstLayer bursts={bursts} />
      <div className="mb-4 flex items-center justify-between">
        <LearningLabel game={game} />
        <RoundProgress current={currentIndex} total={scenarios.length} />
      </div>

      <div className="mb-6 rounded-3xl bg-card border border-border p-6 text-center shadow-lg relative overflow-hidden">
        <div className="absolute -top-10 -right-10 w-32 h-32 rounded-full bg-primary/10 blur-2xl pointer-events-none"></div>
        <span className="text-6xl mb-3 block">{currentScenario.emoji}</span>
        <p className="text-xs font-black uppercase tracking-[0.18em] text-primary">{socialText("Blob's Social Adventure", lang)}</p>
        <h2 className="mt-1 font-display text-2xl font-extrabold text-foreground">{socialText(currentScenario.title, lang)}</h2>
        <p className="mt-3 text-base font-semibold text-foreground/90 bg-muted/60 p-4 rounded-2xl border border-border/60">
          {socialText(currentScenario.situation, lang)}
        </p>
      </div>

      {message && (
        <div className="mb-5 rounded-2xl bg-secondary/20 border border-secondary p-4 text-center text-sm font-bold text-foreground animate-bounce-gentle">
          {message}
        </div>
      )}

      <div className="space-y-3">
        {currentScenario.choices.map((choice, idx) => {
          const isSelected = selectedChoice === idx;
          const isCorrect = choice.correct;

          let btnStyle = "border-border bg-card hover:border-primary hover:bg-primary/5";
          if (selectedChoice !== null) {
            if (isSelected) {
              btnStyle = isCorrect ? "border-emerald-500 bg-emerald-50 text-emerald-950 font-bold" : "border-amber-400 bg-amber-50 text-amber-950 font-bold";
            } else {
              btnStyle = "border-border bg-card opacity-50";
            }
          }

          return (
            <button
              key={idx}
              onClick={(e) => handleSelect(idx, choice, e)}
              disabled={selectedChoice !== null}
              className={`w-full touch-target flex items-center gap-4 rounded-3xl border-2 p-5 text-left transition-all shadow-sm ${btnStyle}`}
            >
              <span className="text-3xl flex-shrink-0">{choice.emoji}</span>
              <span className="text-base font-bold text-foreground flex-grow">{socialText(choice.text, lang)}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
