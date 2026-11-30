import { useEffect, useMemo, useRef, useState } from "react";
import type { GameConfig } from "@/data/games";
import { useLanguage } from "@/context/LanguageContext";
import { useSensory } from "@/lib/sensory";
import { speak } from "@/lib/speech";
import { createSessionRecorder } from "@/lib/gameAnalytics";
import { withTrace } from "../gameCompletion";
import type { GameCompletionMetrics } from "../gameCompletion";

interface Props {
  game: GameConfig;
  onInteraction: () => void;
  onComplete: (score: number, socialScore?: number, metrics?: GameCompletionMetrics) => void;
}

type Activity = "drawing" | "book" | "bubbles";
type Phase = "invite" | "agree" | "create" | "finished";

const COPY = {
  en: {
    title: "Bench Buddies",
    intro: "You and a friend are sitting together. You can play together, sit quietly, or take a break.",
    inviteTitle: "What would you like to do together?",
    invite: "Invite your friend",
    quiet: "Sit quietly together",
    space: "I'd like a little space",
    break: "Take a break",
    friendPrompt: "Your friend has an idea too. What could you do?",
    accept: "Try your friend's idea",
    suggest: "Suggest something different",
    choose: "Choose an activity together",
    friendAgrees: "Your friend is happy to try your idea.",
    activities: { drawing: "Draw a picture", book: "Look at a book", bubbles: "Imagine blowing bubbles" },
    shared: "Our shared activity",
    turnPrompt: "Add something to your shared activity. Your friend will add something too.",
    childTurn: "Your turn",
    friendTurn: "Your friend adds an idea",
    add: "Add my idea",
    ideas: { drawing: ["A sun", "A flower", "A little house"], book: ["Find an animal", "Find a color", "Find a vehicle"], bubbles: ["Make a big bubble", "Make a tiny bubble", "Send bubbles up high"] },
    friendIdeas: { drawing: ["A cloud", "A butterfly", "A tree"], book: ["Find a funny character", "Find a favorite page", "Find something round"], bubbles: ["Make two bubbles", "Make a floating bubble", "Make bubbles together"] },
    added: "You added an idea. Your friend added one too.",
    next: "Add another idea",
    finish: "Finish together",
    quietState: "You chose to sit quietly together. That's a way to spend time too.",
    calm: "Take your time. There is no rush.",
    done: "Finish",
    observations: "The app recorded in-app choices and activations in a modeled bench-play activity. It did not observe a real interaction or another person's response.",
    limitation: "Not scored for social skill, friendship, conversation, sharing, cooperation, communication ability, or mastery.",
    stopped: "The child chose to pause or finish the activity.",
  },
  sq: {
    title: "Shokë në stol",
    intro: "Ti dhe një shok jeni ulur bashkë. Mund të luani, të rrini qetë ose të bëni një pushim.",
    inviteTitle: "Çfarë dëshironi të bëni bashkë?",
    invite: "Ftoje shokun të luani",
    quiet: "Rrini qetë bashkë",
    space: "Dua pak hapësirë",
    break: "Bëj një pushim",
    friendPrompt: "Edhe shoku yt ka një ide. Çfarë mund të bëni?",
    accept: "Provo idenë e shokut",
    suggest: "Sugjero diçka tjetër",
    choose: "Zgjidhni një aktivitet bashkë",
    friendAgrees: "Shoku yt pranon ta provojë idenë tënde.",
    activities: { drawing: "Vizatoni një figurë", book: "Shikoni një libër", bubbles: "Imagjinoni flluska sapuni" },
    shared: "Aktiviteti ynë i përbashkët",
    turnPrompt: "Shto diçka në aktivitetin tuaj. Edhe shoku do të shtojë një ide.",
    childTurn: "Radha jote",
    friendTurn: "Shoku shton një ide",
    add: "Shto idenë time",
    ideas: { drawing: ["Një diell", "Një lule", "Një shtëpizë"], book: ["Gjej një kafshë", "Gjej një ngjyrë", "Gjej një automjet"], bubbles: ["Bëj një flluskë të madhe", "Bëj një flluskë të vogël", "Dërgo flluska lart"] },
    friendIdeas: { drawing: ["Një re", "Një flutur", "Një pemë"], book: ["Gjej një personazh qesharak", "Gjej faqen e preferuar", "Gjej diçka të rrumbullakët"], bubbles: ["Bëj dy flluska", "Bëj një flluskë që pluskon", "Bëni flluska bashkë"] },
    added: "Shtove një ide. Edhe shoku shtoi një të vetën.",
    next: "Shto një ide tjetër",
    finish: "Përfundoni bashkë",
    quietState: "Zgjodhe të rrini qetë bashkë. Edhe kjo është një mënyrë për të kaluar kohë.",
    calm: "Merr kohën që të duhet. Nuk ka nxitim.",
    done: "Përfundo",
    observations: "Aplikacioni regjistroi zgjedhjet dhe aktivizimet në një aktivitet të modeluar për lojën në stol. Nuk vëzhgoi një ndërveprim real apo përgjigjen e një personi tjetër.",
    limitation: "Nuk vlerësohen aftësitë sociale, miqësia, biseda, ndarja, bashkëpunimi, komunikimi apo zotërimi i aftësisë.",
    stopped: "Fëmija zgjodhi të ndalojë ose ta përfundojë aktivitetin.",
  },
} as const;

export default function BenchBuddiesActivity({ game, onInteraction, onComplete }: Props) {
  const { lang } = useLanguage();
  const { calmMode } = useSensory();
  const copy = lang === "sq" ? COPY.sq : COPY.en;
  const [phase, setPhase] = useState<Phase>("invite");
  const [activity, setActivity] = useState<Activity>("drawing");
  const [turns, setTurns] = useState<Array<{ child: string; friend: string }>>([]);
  const [quietChoice, setQuietChoice] = useState(false);
  const completedRef = useRef(false);
  const rec = useMemo(() => createSessionRecorder(game.id), [game.id]);

  useEffect(() => {
    speak(copy.title);
    rec.event("bench_buddies_started", "Modeled shared bench-play activity started.");
  }, [copy.title, rec]);

  const act = (type: string, description: string, data?: Record<string, unknown>) => {
    if (completedRef.current) return;
    onInteraction();
    rec.event(type, description, data);
  };

  const finish = (reason: "finished" | "break" | "space") => {
    if (completedRef.current) return;
    if (reason === "break" || reason === "space") {
      onInteraction();
      rec.event(reason === "space" ? "bench_personal_space_requested" : "bench_buddies_break", reason === "space" ? "The child chose the personal-space option." : "The child chose the break option.");
    } else onInteraction();
    completedRef.current = true;
    rec.event("bench_buddies_finished", copy.stopped, { phase, activity, turns, quietChoice, reason });
    const metrics: GameCompletionMetrics = withTrace(rec, {
      completedSuccessfully: true,
      trials: 0,
      correctTrials: 0,
      errors: 0,
      accuracy: 0,
      observations: [
        `The child reached the ${phase} stage; modeled activity: ${activity}; in-app child turns: ${turns.length}.`,
        `Quiet co-presence selected: ${quietChoice ? "yes" : "no"}.`,
        copy.observations,
        copy.limitation,
      ],
    });
    onComplete(0, undefined, metrics);
  };

  const startSharedPlay = (selected: Activity) => {
    act("bench_activity_selected", "The child selected a shared pretend-play activity.", { activity: selected });
    setActivity(selected);
    setPhase("create");
  };

  const addIdea = () => {
    if (turns.length >= 3 || completedRef.current) return;
    const idea = copy.ideas[activity][turns.length];
    const friendIdea = copy.friendIdeas[activity][turns.length];
    act("bench_child_idea_added", "The child added an idea to the modeled shared activity.", {
      activity, ideaIndex: turns.length + 1, idea,
    });
    rec.event("bench_friend_idea_added", "The modeled friend added a companion idea.", {
      activity, afterChildTurn: turns.length + 1, idea: friendIdea,
    });
    setTurns((previous) => [...previous, { child: idea, friend: friendIdea }]);
  };

  return (
    <div className="mx-auto max-w-xl" data-testid="bench-buddies-activity">
      <section className="mb-4 rounded-3xl border border-border bg-card p-5 text-center shadow-sm">
        <div className="mb-2 text-5xl" aria-hidden="true">🪑</div>
        <h2 className="font-display text-xl font-bold text-foreground">{copy.title}</h2>
        <p className="mt-2 text-sm text-muted-foreground">{copy.intro}</p>
        {calmMode ? <p className="mt-2 text-xs text-muted-foreground">{copy.calm}</p> : null}
      </section>

      <section className="mb-4 grid grid-cols-2 gap-3 rounded-3xl border border-border bg-primary/5 p-4" aria-label={lang === "sq" ? "Shokët në stol" : "Friends on the bench"}>
        <div className="rounded-2xl bg-card p-3 text-center">
          <span className="text-3xl" aria-hidden="true">🧒</span>
          <p className="mt-1 text-sm font-semibold">{lang === "sq" ? "Ti" : "You"}</p>
          <p className="text-xs text-muted-foreground">{phase === "create" ? copy.childTurn : copy.title}</p>
        </div>
        <div className="rounded-2xl bg-card p-3 text-center">
          <span className="text-3xl" aria-hidden="true">🧒</span>
          <p className="mt-1 text-sm font-semibold">{lang === "sq" ? "Shoku" : "Friend"}</p>
          <p className="text-xs text-muted-foreground">{phase === "create" ? copy.friendTurn : copy.title}</p>
        </div>
      </section>

      <section className="rounded-3xl border border-border bg-card p-5" aria-live="polite">
        {phase === "invite" ? (
          <>
            <h3 className="text-center text-lg font-bold">{copy.inviteTitle}</h3>
            <div className="mt-4 grid gap-3">
              <button type="button" data-testid="bench-invite" onClick={() => {
                act("bench_friend_invited", "The child selected the modeled invitation to shared play.");
                setPhase("agree");
              }} className="touch-target rounded-2xl bg-primary px-4 py-4 font-bold text-primary-foreground">{copy.invite}</button>
              <button type="button" data-testid="bench-quiet" onClick={() => {
                act("bench_quiet_choice", "The child chose quiet co-presence.");
                setQuietChoice(true);
                setPhase("finished");
              }} className="touch-target rounded-2xl border-2 border-border px-4 py-4 font-semibold">{copy.quiet}</button>
              <button type="button" data-testid="bench-space" onClick={() => finish("space")} className="touch-target rounded-2xl border-2 border-border px-4 py-4 font-semibold">{copy.space}</button>
              <button type="button" data-testid="bench-break" onClick={() => finish("break")} className="touch-target rounded-2xl border-2 border-border px-4 py-4 font-semibold">{copy.break}</button>
            </div>
          </>
        ) : null}

        {phase === "agree" ? (
          <>
            <h3 className="text-center text-lg font-bold">{copy.friendPrompt}</h3>
            <p className="mt-2 text-center text-sm text-muted-foreground">{copy.choose}</p>
            <div className="mt-4 grid gap-3">
              <button type="button" data-testid="bench-accept" onClick={() => startSharedPlay("book")} className="touch-target rounded-2xl border-2 border-border p-4 font-semibold">{copy.accept}: {copy.activities.book}</button>
              <button type="button" data-testid="bench-suggest" onClick={() => {\n                act("bench_activity_suggested", "The child suggested a different shared activity.");\n                setPhase("create");\n              }} className="touch-target rounded-2xl bg-primary p-4 font-bold text-primary-foreground">{copy.suggest}</button>
            </div>
          </>
        ) : null}

        {phase === "create" ? (
          <>
            <h3 className="text-center text-lg font-bold">{copy.shared}: {copy.activities[activity]}</h3>
            <p className="mt-2 text-center text-sm text-muted-foreground">{copy.friendAgrees}</p>
            <p className="mt-2 text-center text-sm text-muted-foreground">{copy.turnPrompt}</p>
            <div className="mt-4 flex min-h-24 flex-wrap items-center justify-center gap-2 rounded-2xl border border-dashed border-primary/40 bg-primary/5 p-3" data-testid="bench-shared-activity">
              {turns.length === 0 ? <span className="text-sm text-muted-foreground">{copy.childTurn}</span> : turns.map((idea, index) => (
                <span key={index} className="rounded-xl bg-card px-3 py-2 text-sm shadow-sm">{idea} {index % 2 === 0 ? "🧒" : "🧒"}</span>
              ))}
            </div>
            {turns.length < 3 ? (
              <button type="button" data-testid="bench-add-idea" onClick={addIdea} className="mt-4 w-full touch-target rounded-2xl bg-primary px-4 py-4 font-bold text-primary-foreground">
                {turns.length === 0 ? copy.add : copy.next}
              </button>
            ) : null}
            {turns.length > 0 ? <p className="mt-3 text-center text-sm text-muted-foreground">{copy.added}</p> : null}
            <button type="button" data-testid="bench-finish" onClick={() => finish("finished")} className="mt-3 w-full touch-target rounded-2xl border-2 border-border px-4 py-3 font-semibold">{copy.finish}</button>
          </>
        ) : null}

        {phase === "finished" ? (
          <>
            <p className="text-center text-lg font-semibold">{copy.quietState}</p>
            <button type="button" data-testid="bench-finish-quiet" onClick={() => finish("finished")} className="mt-4 w-full touch-target rounded-2xl bg-primary px-4 py-4 font-bold text-primary-foreground">{copy.done}</button>
          </>
        ) : null}
      </section>
    </div>
  );
}
