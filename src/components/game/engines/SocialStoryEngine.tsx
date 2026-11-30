import { useState, useMemo } from "react";
import { GameConfig } from "@/data/games";
import { useLanguage } from "@/context/LanguageContext";
import { speak } from "@/lib/speech";
import LearningLabel from "../LearningLabel";
import { useGameAudio } from "../useGameAudio";
import { createSessionRecorder } from "@/lib/gameAnalytics";
import { withTrace, type GameCompletionMetrics } from "../gameCompletion";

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
    /** Legacy compatibility only; neither field gates progression or contributes to scoring. */
    safe?: boolean;
    /** Legacy compatibility only; neither field gates progression or contributes to scoring. */
    correct?: boolean;
    feedback: string;
    /** Explicit next scene; null ends this story path. Omitted keeps legacy linear progression. */
    nextScenarioIndex?: number | null;
  }[];
}

const SQ_SOCIAL_COPY: Record<string, string> = {
  "Sharing at Play": "Ndarja gjatë lojës",
  "Blob wants to play with the red fire truck, but Sam is already holding it. What should Blob do?": "Blob dëshiron të luajë me kamionin e kuq të zjarrfikësve, por Sam po e mban në dorë. Çfarë mund të bëjë Blob?",
  "Ask politely: 'Can I have a turn when you're done?'": "Pyet me mirësjellje: “A mund ta kem radhën kur të përfundosh?”",
  "You can ask with words, a gesture, or a picture.": "Mund të kërkosh me fjalë, me gjest ose me figurë.",
  "Grab the toy away": "Ia merr lodrën nga dora",
  "Sam holds the truck close. Blob can pause, ask for a turn, or choose another toy.": "Sam e mban kamionin afër. Blob mund të ndalet, të kërkojë radhën ose të zgjedhë një lodër tjetër.",
  "The friends pause and make room again. Blob can wait nearby, ask when a turn is coming, or choose another activity.": "Shokët ndalen dhe krijojnë përsëri hapësirë. Blob mund të presë afër, të pyesë kur i vjen radha ose të zgjedhë një aktivitet tjetër.",
  "The blocks scatter across the floor. Blob can pause, check that everyone is okay, and ask for help or a break.": "Kubet shpërndahen në dysheme. Blob mund të ndalet, të sigurohet që të gjithë janë mirë dhe të kërkojë ndihmë ose pushim.",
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
  "Blob's Social Adventure": "Aventura shoqërore e Blob-it",
  "Repairing a Mix-Up": "Rregullojmë një keqkuptim",
  "The play has paused after a tricky moment. Blob can ask a grown-up to help make a plan, give others space, or check whether everyone is okay.": "Loja ka ndaluar pas një momenti të vështirë. Blob mund t’i kërkojë një të rrituri ndihmë për të bërë një plan, t’u japë të tjerëve hapësirë ose të kontrollojë nëse të gjithë janë mirë.",
  "Finding Space in Line": "Gjejmë hapësirë në radhë",
  "The slide is still busy. Blob can ask what happens next, wait nearby, or choose another activity.": "Rrëshqitësja është ende e zënë. Blob mund të pyesë çfarë ndodh më pas, të presë afër ose të zgjedhë një aktivitet tjetër.",
  "Ask who is next and make a plan": "Pyet kush është i radhës dhe bëj një plan",
  "Wait somewhere comfortable nearby": "Prit diku afër ku ndihesh rehat",
  "Choose another activity for now": "Zgjidh një aktivitet tjetër për momentin",
  "A friend explains the order, and Blob can decide whether to wait.": "Një shok shpjegon radhën dhe Blob mund të vendosë nëse do të presë.",
  "Blob finds a comfortable place nearby while the others take their turns.": "Blob gjen një vend të rehatshëm afër ndërsa të tjerët presin radhën e tyre.",
  "Blob chooses another activity. The slide can be tried another time.": "Blob zgjedh një aktivitet tjetër. Rrëshqitësja mund të provohet një herë tjetër.",
  "Ask a grown-up to help make a plan": "Kërko ndihmën e një të rrituri për të bërë një plan",
  "Give Sam some space and choose what to do next": "Jepi Sam-it pak hapësirë dhe zgjidh çfarë të bësh më pas",
  "Check whether everyone is okay": "Kontrollo nëse të gjithë janë mirë",
  "A grown-up helps Blob and Sam find a next step that works for both.": "Një i rritur i ndihmon Blob-in dhe Sam-in të gjejnë një hap të radhës që u përshtatet të dyve.",
  "Sam has room to finish with the truck. Blob can decide whether to wait or choose something else.": "Sam ka hapësirë ta përfundojë lojën me kamionin. Blob mund të vendosë nëse do të presë apo të zgjedhë diçka tjetër.",
  "They pause together and decide what would help next.": "Ata ndalen së bashku dhe vendosin çfarë do t’i ndihmonte më pas.",
  "Finding Another Way to Play": "Gjejmë një mënyrë tjetër për të luajtur",
  "Blob and a friend have a few choices. They can build together, play side by side, or take a quiet break.": "Blob dhe një shok kanë disa mundësi. Mund të ndërtojnë së bashku, të luajnë pranë njëri-tjetrit ose të bëjnë një pushim të qetë.",
  "Build something together": "Ndërtoni diçka së bashku",
  "Play side by side with different toys": "Luani pranë njëri-tjetrit me lodra të ndryshme",
  "Take a quiet break": "Bëni një pushim të qetë",
  "They choose an idea and make the game their own.": "Ata zgjedhin një ide dhe e krijojnë lojën sipas dëshirës së tyre.",
  "They enjoy their own activities while staying near each other.": "Ata shijojnë aktivitetet e tyre duke qëndruar pranë njëri-tjetrit.",
  "Blob takes a break. The game can be continued another time.": "Blob bën një pushim. Loja mund të vazhdojë një herë tjetër."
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
      { text: "Ask politely: 'Can I have a turn when you're done?'", emoji: "🗣️", safe: true, feedback: "Sam hears Blob's request. They agree on a turn after Sam finishes.", nextScenarioIndex: 1 },
      { text: "Show a turn card or point to the truck", emoji: "👉", safe: true, feedback: "Blob points to the truck. Sam understands what Blob is asking for, and they plan a turn.", nextScenarioIndex: 1 },
      { text: "Grab the toy away", emoji: "✋", safe: false, feedback: "Sam holds the truck close. Blob can pause, ask for a turn, or choose another toy.", nextScenarioIndex: 3 },
      { text: "Find another fun toy to play with together", emoji: "🧸", safe: true, feedback: "Blob and Sam find another toy and start a game together.", nextScenarioIndex: 5 }
    ]
  },
  {
    title: "Waiting Patiently",
    situation: "Blob is standing in line for the slide, but there are two friends ahead. What should Blob do?",
    emoji: "🛝",
    choices: [
      { text: "Count slowly and wait for the turn", emoji: "⏳", safe: true, feedback: "Blob waits nearby. The friends take their turns, and Blob gets a turn next.", nextScenarioIndex: 2 },
      { text: "Push ahead in line", emoji: "🏃", safe: false, feedback: "The friends pause and make room again. Blob can wait nearby, ask when a turn is coming, or choose another activity.", nextScenarioIndex: 4 },
      { text: "Cheer for friends going down the slide", emoji: "🙌", safe: true, feedback: "Blob cheers for a friend. When the slide is free, Blob can decide whether to take a turn.", nextScenarioIndex: 5 },
      { text: "Show a waiting card or ask how many turns are left", emoji: "🕒", safe: true, feedback: "Blob shows the waiting card. A friend points out who is next in line.", nextScenarioIndex: 2 }
    ]
  },
  {
    title: "Handling Changes",
    situation: "It is time to clean up blocks and go outside, but Blob wants to keep building. What should Blob do?",
    emoji: "🧱",
    choices: [
      { text: "Take a deep breath and help clean up", emoji: "🌬️", safe: true, feedback: "Blob helps put the blocks away. The building can be saved to continue another time.", nextScenarioIndex: 5 },
      { text: "Throw the blocks on the floor", emoji: "💥", safe: false, feedback: "The blocks scatter across the floor. Blob can pause, check that everyone is okay, and ask for help or a break.", nextScenarioIndex: 3 },
      { text: "Ask: 'Can we build this again tomorrow?'", emoji: "📅", safe: true, feedback: "Blob and a grown-up make a plan to build again tomorrow.", nextScenarioIndex: 5 },
      { text: "Ask for one more minute or show a 'later' card", emoji: "⏸️", safe: true, feedback: "Blob asks for one more minute. The grown-up agrees on one last building step.", nextScenarioIndex: 5 }
    ]
  },
  {
    title: "Repairing a Mix-Up",
    situation: "The play has paused after a tricky moment. Blob can ask a grown-up to help make a plan, give others space, or check whether everyone is okay.",
    emoji: "🤝",
    choices: [
      { text: "Ask a grown-up to help make a plan", emoji: "🧑‍🤝‍🧑", feedback: "A grown-up helps Blob and Sam find a next step that works for both.", nextScenarioIndex: 5 },
      { text: "Give Sam some space and choose what to do next", emoji: "🫶", feedback: "Sam has room to finish with the truck. Blob can decide whether to wait or choose something else.", nextScenarioIndex: 5 },
      { text: "Check whether everyone is okay", emoji: "💛", feedback: "They pause together and decide what would help next.", nextScenarioIndex: 5 },
    ],
  },
  {
    title: "Finding Space in Line",
    situation: "The slide is still busy. Blob can ask what happens next, wait nearby, or choose another activity.",
    emoji: "🛝",
    choices: [
      { text: "Ask who is next and make a plan", emoji: "🗣️", feedback: "A friend explains the order, and Blob can decide whether to wait.", nextScenarioIndex: 5 },
      { text: "Wait somewhere comfortable nearby", emoji: "🌿", feedback: "Blob finds a comfortable place nearby while the others take their turns.", nextScenarioIndex: 5 },
      { text: "Choose another activity for now", emoji: "🧩", feedback: "Blob chooses another activity. The slide can be tried another time.", nextScenarioIndex: 5 },
    ],
  },
  {
    title: "Finding Another Way to Play",
    situation: "Blob and a friend have a few choices. They can build together, play side by side, or take a quiet break.",
    emoji: "🧸",
    choices: [
      { text: "Build something together", emoji: "🧱", feedback: "They choose an idea and make the game their own.", nextScenarioIndex: null },
      { text: "Play side by side with different toys", emoji: "🪁", feedback: "They enjoy their own activities while staying near each other.", nextScenarioIndex: null },
      { text: "Take a quiet break", emoji: "🌿", feedback: "Blob takes a break. The game can be continued another time.", nextScenarioIndex: null },
    ],
  },
];

export default function SocialStoryEngine({ game, onInteraction, onComplete }: Props) {
  const { lang } = useLanguage();
  const scenarios = useMemo(() => {
    const custom = game.config.scenarios as StoryScenario[] | undefined;
    return custom && custom.length > 0 ? custom : SOCIAL_SCENARIOS;
  }, [game.config.scenarios]);

  const [currentIndex, setCurrentIndex] = useState(0);
  const [visitedScenarioIndexes, setVisitedScenarioIndexes] = useState<number[]>([0]);
  const [selectedChoice, setSelectedChoice] = useState<number | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const recorder = useMemo(() => createSessionRecorder(game.id), [game.id]);
  const [canContinue, setCanContinue] = useState(false);
  const { playCelebrationSound, playTapSound } = useGameAudio();

  const currentScenario = scenarios[currentIndex];

  const handleSelect = (index: number, choice: typeof currentScenario.choices[0]) => {
    if (selectedChoice !== null) return;
    onInteraction();
    setSelectedChoice(index);
    const feedback = socialText(choice.feedback, lang);
    setMessage(feedback);
    speak(feedback);
    recorder.event("social_story_choice", "A story branch was selected", {
      scenario: currentScenario.title,
      choice: choice.text,
      consequence: choice.feedback,
      choiceIndex: index,
      choiceCount: currentScenario.choices.length,
      nextScenarioIndex: choice.nextScenarioIndex === undefined ? currentIndex + 1 : choice.nextScenarioIndex,
    });
    playTapSound();
    setCanContinue(true);
  };

  const reconsiderChoice = () => {
    if (selectedChoice === null) return;
    onInteraction();
    recorder.event("social_story_choice_reopened", "The child chose to review the available responses again.", {
      scenario: currentScenario.title,
      previousChoice: currentScenario.choices[selectedChoice]?.text,
    });
    setSelectedChoice(null);
    setMessage(null);
    setCanContinue(false);
  };

  const continueStory = () => {
    if (!canContinue) return;
    onInteraction();
    recorder.event("social_story_scene_continued", "The child chose to continue the story", {
      scenario: currentScenario.title,
      choice: currentScenario.choices[selectedChoice ?? -1]?.text,
    });
    const selected = currentScenario.choices[selectedChoice ?? -1];
    const requestedNext = selected?.nextScenarioIndex;
    const nextIndex = requestedNext === undefined ? currentIndex + 1 : requestedNext;
    if (nextIndex !== null && Number.isInteger(nextIndex) && scenarios[nextIndex]) {
      setCurrentIndex(nextIndex);
      setVisitedScenarioIndexes((previous) => [...previous, nextIndex]);
      setSelectedChoice(null);
      setMessage(null);
      setCanContinue(false);
      return;
    }
    playCelebrationSound();
    const metrics = withTrace(recorder, {
      completedSuccessfully: true,
      trials: 0,
      correctTrials: 0,
      errors: 0,
      accuracy: 0,
      observations: [
        `Visited story scenes: ${visitedScenarioIndexes.map((index) => scenarios[index]?.title ?? "unknown").join(" → ")}.`,
        "The record contains selected story responses and scene navigation only; it does not score social ability, compliance, or real-world behavior.",
        "Multiple ways to respond were available, including communication, waiting, asking for help, choosing another activity, or pausing.",
      ],
    });
    onComplete(0, undefined, metrics);
  };

  return (
    <div className="mx-auto max-w-xl px-4 py-3 relative">
      <div className="mb-4 flex items-center justify-between">
        <LearningLabel game={game} />
        <p aria-live="polite" className="text-xs font-bold uppercase tracking-wide text-muted-foreground">
          {lang === "sq" ? `Skena ${visitedScenarioIndexes.length}` : `Scene ${visitedScenarioIndexes.length}`}
        </p>
      </div>

      <div className="mb-6 rounded-3xl bg-card border border-border p-6 text-center shadow-lg relative overflow-hidden">
        <div className="absolute -top-10 -right-10 w-32 h-32 rounded-full bg-primary/10 blur-2xl pointer-events-none"></div>
        <span className="text-6xl mb-3 block" aria-hidden="true">{selectedChoice === null ? currentScenario.emoji : currentScenario.choices[selectedChoice].emoji}</span>
        <p className="text-xs font-black uppercase tracking-[0.18em] text-primary">{socialText("Blob's Social Adventure", lang)}</p>
        <h2 className="mt-1 font-display text-2xl font-extrabold text-foreground">{socialText(currentScenario.title, lang)}</h2>
        <p className="mt-3 text-base font-semibold text-foreground/90 bg-muted/60 p-4 rounded-2xl border border-border/60">
          {socialText(currentScenario.situation, lang)}
        </p>
      </div>

      {message && (
        <div className="mb-5 rounded-2xl bg-secondary/20 border border-secondary p-4 text-center text-sm text-foreground" role="status" aria-live="polite">
          <p className="mb-1 text-xs font-black uppercase tracking-wide text-primary">{lang === "sq" ? "Çfarë ndodh më pas" : "What happens next"}</p>
          <p className="font-semibold">{message}</p>
        </div>
      )}

      {selectedChoice !== null && (
        <div className="mb-5 flex flex-wrap justify-center gap-2">
          <button type="button" className="touch-target rounded-2xl bg-primary px-6 py-3 font-bold text-primary-foreground" onClick={continueStory}>
            {lang === "sq" ? "Vazhdo tregimin" : "Continue story"}
          </button>
          <button type="button" className="touch-target rounded-2xl border border-border bg-card px-5 py-3 font-semibold text-foreground" onClick={reconsiderChoice}>
            {lang === "sq" ? "Shiko përgjigjet përsëri" : "Choose a different response"}
          </button>
        </div>
      )}

      <div className="space-y-3">
        {currentScenario.choices.map((choice, idx) => {
          const isSelected = selectedChoice === idx;
          let btnStyle = "border-border bg-card hover:border-primary hover:bg-primary/5";
          if (selectedChoice !== null) {
            if (isSelected) {
              btnStyle = "border-primary bg-primary/10 text-foreground font-bold";
            } else {
              btnStyle = "border-border bg-card opacity-50";
            }
          }

          return (
            <button
              key={idx}
              onClick={() => handleSelect(idx, choice)}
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
