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

type Phase = "queue" | "climb" | "ready" | "slide" | "landed";

const COPY = {
  en: {
    title: "Take a turn on the slide",
    intro: "A friend is having a turn. You can ask, watch, wait, or choose something else.",
    queuePrompt: "The slide is busy. What would you like to do?",
    friendOnSlide: "Friend is on the slide",
    friendFinished: "Friend is at the bottom",
    childWaiting: "You are waiting",
    childClimbing: "You are climbing",
    childReady: "You are at the top",
    childLanded: "You are at the bottom",
    ask: "Ask to go next",
    asked: "You asked for the next turn",
    watch: "Watch your friend first",
    watched: "You watched your friend",
    wait: "Wait until the slide is clear",
    climbPrompt: "The slide is clear. Move up the steps when you are ready.",
    climb: "Move up one step",
    reachTop: "I'm at the top now",
    stop: "Stop for now",
    stopped: "The child chose to stop the slide-play rehearsal.",
    step: "Step",
    steps: "Steps climbed",
    help: "Ask for help",
    helpRecorded: "You asked for help",
    readyPrompt: "You are at the top. What feels right?",
    ready: "I'm ready to slide",
    waitTop: "Wait a little longer",
    slidePrompt: "Your turn is ready. Choose when to slide.",
    slide: "Slide down",
    landedPrompt: "You reached the bottom. What would you like next?",
    invite: "Invite your friend to go next",
    finish: "Finish play",
    calm: "Take all the time you need.",
    activityFinished: "The child chose to finish the slide-play activity.",
    observation: "The app recorded choices and button activations in a digital slide-play rehearsal. It did not observe a real playground, physical climbing or sliding, slide safety, waiting in a live queue, or turn-taking with another person.",
    participation: "Not scored for motor performance, patience, safety judgement, communication ability, social competence, or mastery.",
  },
  sq: {
    title: "Radha jote në rrëshqitëse",
    intro: "Një shok është duke luajtur. Mund të kërkosh radhën, të shikosh, të presësh ose të zgjedhësh diçka tjetër.",
    queuePrompt: "Rrëshqitësja është e zënë. Çfarë dëshiron të bësh?",
    friendOnSlide: "Shoku është në rrëshqitëse",
    friendFinished: "Shoku është poshtë",
    childWaiting: "Ti je duke pritur",
    childClimbing: "Ti je duke u ngjitur",
    childReady: "Ti je në majë",
    childLanded: "Ti je poshtë",
    ask: "Kërko të jesh i/e radhës",
    asked: "Kërkove radhën e ardhshme",
    watch: "Shikoje shokun fillimisht",
    watched: "E shikove shokun",
    wait: "Prit derisa rrëshqitësja të lirohet",
    climbPrompt: "Rrëshqitësja është e lirë. Ngjitu shkallëve kur të jesh gati.",
    climb: "Ngjitu një shkallë",
    reachTop: "Tani jam në majë",
    stop: "Ndalu për tani",
    stopped: "Fëmija zgjodhi ta ndërpresë ushtrimin digjital me rrëshqitëse.",
    step: "Shkalla",
    steps: "Shkallë të ngjitura",
    help: "Kërko ndihmë",
    helpRecorded: "Kërkove ndihmë",
    readyPrompt: "Je në majë. Si dëshiron të vazhdosh?",
    ready: "Jam gati të rrëshqas",
    waitTop: "Dua të pres edhe pak",
    slidePrompt: "Është radha jote. Zgjidh kur të rrëshqasësh.",
    slide: "Rrëshqit poshtë",
    landedPrompt: "Arrite poshtë. Çfarë dëshiron tani?",
    invite: "Ftoje shokun të luajë radhën tjetër",
    finish: "Përfundo lojën",
    calm: "Merr gjithë kohën që të duhet.",
    activityFinished: "Fëmija zgjodhi ta përfundojë aktivitetin e rrëshqitëses.",
    observation: "Aplikacioni regjistroi zgjedhjet dhe shtypjet e butonave në një ushtrim digjital për lojën me rrëshqitëse. Nuk vëzhgoi kënd lojërash real, ngjitje ose rrëshqitje fizike, sigurinë e rrëshqitëses, pritjen në radhë reale apo ndërrimin e radhës me një person tjetër.",
    participation: "Nuk vlerësohet performanca motorike, durimi, gjykimi i sigurisë, aftësia e komunikimit, kompetenca sociale apo zotërimi i aftësisë.",
  },
} as const;

export default function SlideFunActivity({ game, onInteraction, onComplete }: Props) {
  const { lang } = useLanguage();
  const { calmMode } = useSensory();
  const copy = lang === "sq" ? COPY.sq : COPY.en;
  const [phase, setPhase] = useState<Phase>("queue");
  const [climbSteps, setClimbSteps] = useState(0);
  const [asked, setAsked] = useState(false);
  const [watched, setWatched] = useState(false);
  const [helpRequested, setHelpRequested] = useState(false);
  const completedRef = useRef(false);
  const rec = useMemo(() => createSessionRecorder(game.id), [game.id]);

  useEffect(() => {
    speak(copy.title);
    rec.event("slide_play_started", "Digital slide-play rehearsal started.");
  }, [copy.title, rec]);

  const act = (event: string, description: string, data?: Record<string, unknown>) => {
    if (completedRef.current) return;
    onInteraction();
    rec.event(event, description, data);
  };

  const stop = () => {
    if (completedRef.current) return;
    onInteraction();
    completedRef.current = true;
    rec.event("slide_play_stopped", copy.stopped, {
      phase, climbSteps, askedForTurn: asked, watchedFriend: watched, requestedHelp: helpRequested,
    });
    const metrics: GameCompletionMetrics = withTrace(rec, {
      completedSuccessfully: false, trials: 0, correctTrials: 0, errors: 0, accuracy: 0,
      observations: [
        `The child chose to stop the digital slide-play rehearsal during the "${phase}" stage after ${climbSteps} climb-step activation(s).`,
        `In-app choices before stopping: asked for a turn: ${asked ? "yes" : "no"}; watched the modeled friend: ${watched ? "yes" : "no"}; requested help: ${helpRequested ? "yes" : "no"}. `,
        copy.observation, copy.participation,
      ],
    });
    onComplete(0, undefined, metrics);
  };

  const finish = (invitedFriend = false) => {
    if (completedRef.current) return;
    if (invitedFriend) {
      act("slide_friend_invited", "The child chose to invite the modeled friend to take the next turn.");
    }
    if (!invitedFriend) onInteraction();
    completedRef.current = true;
    rec.event("slide_play_finished", copy.activityFinished, {
      phase,
      climbSteps,
      askedForTurn: asked,
      watchedFriend: watched,
      requestedHelp: helpRequested,
      invitedFriend,
    });
    const metrics: GameCompletionMetrics = withTrace(rec, {
      completedSuccessfully: true,
      trials: 0,
      correctTrials: 0,
      errors: 0,
      accuracy: 0,
      observations: [
        `The child reached the "${phase}" stage of the digital slide-play rehearsal and activated ${climbSteps} climb-step control(s).`,
        `In-app choices: asked for a turn: ${asked ? "yes" : "no"}; watched the modeled friend: ${watched ? "yes" : "no"}; requested help: ${helpRequested ? "yes" : "no"}; invited the modeled friend next: ${invitedFriend ? "yes" : "no"}.`,
        copy.observation,
        copy.participation,
      ],
    });
    onComplete(0, undefined, metrics);
  };

  const status = phase === "queue" ? copy.childWaiting
    : phase === "climb" ? copy.childClimbing
      : phase === "ready" || phase === "slide" ? copy.childReady
        : copy.childLanded;

  return (
    <div className="mx-auto max-w-xl" data-testid="slide-fun-activity">
      <section className="mb-4 rounded-3xl border border-border bg-card p-5 text-center shadow-sm">
        <div className="mb-2 text-5xl" aria-hidden="true">🛝</div>
        <h2 className="font-display text-xl font-bold text-foreground">{copy.title}</h2>
        <p className="mt-2 text-sm text-muted-foreground">{copy.intro}</p>
        {calmMode ? <p className="mt-2 text-xs text-muted-foreground">{copy.calm}</p> : null}
      </section>

      <section className="mb-4 rounded-3xl border border-border bg-primary/5 p-4" aria-label={lang === "sq" ? "Gjendja e lojës" : "Playground state"}>
        <div className="grid grid-cols-2 gap-3">
          <div className="rounded-2xl bg-card p-3 text-center">
            <div className="text-3xl" aria-hidden="true">{phase === "queue" ? "🧒" : "🧒"}</div>
            <p className="mt-1 text-sm font-semibold text-foreground">{lang === "sq" ? "Shoku" : "Friend"}</p>
            <p data-testid="slide-friend-status" className="text-xs text-muted-foreground">{phase === "queue" ? copy.friendOnSlide : copy.friendFinished}</p>
          </div>
          <div className="rounded-2xl bg-card p-3 text-center">
            <div className="text-3xl" aria-hidden="true">{phase === "landed" ? "🧒" : phase === "ready" || phase === "slide" ? "🧗" : "🧒"}</div>
            <p className="mt-1 text-sm font-semibold text-foreground">{lang === "sq" ? "Ti" : "You"}</p>
            <p data-testid="slide-child-status" className="text-xs text-muted-foreground">{status}</p>
          </div>
        </div>
        <div className="mt-3 flex items-center justify-center gap-2" aria-label={lang === "sq" ? "Shkallët e rrëshqitëses" : "Slide steps"}>
          {[0, 1, 2].map((step) => (
            <span
              key={step}
              data-testid={`slide-step-${step + 1}`}
              aria-label={`${copy.step} ${step + 1}`}
              className={`grid h-9 w-9 place-items-center rounded-lg border text-sm font-bold ${climbSteps > step ? "border-primary bg-primary text-primary-foreground" : "border-border bg-card text-muted-foreground"}`}
            >
              {climbSteps > step ? "✓" : step + 1}
            </span>
          ))}
          <span className="ml-2 text-xs text-muted-foreground">{copy.steps}: {climbSteps}/3</span>
        </div>
      </section>

      <section className="rounded-3xl border border-border bg-card p-5" aria-live="polite">
        {phase === "queue" ? (
          <>
            <h3 className="text-center text-lg font-bold text-foreground">{copy.queuePrompt}</h3>
            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              <button type="button" data-testid="slide-ask-turn" onClick={() => {
                act("slide_turn_requested", "The child selected the in-app request for the next turn.");
                setAsked(true);
              }} disabled={asked} className="touch-target rounded-2xl border-2 border-border p-4 font-semibold text-foreground hover:border-primary disabled:opacity-50">
                {asked ? copy.asked : copy.ask}
              </button>
              <button type="button" data-testid="slide-watch-friend" onClick={() => {
                act("slide_friend_watched", "The child selected the in-app watch-first option.");
                setWatched(true);
              }} disabled={watched} className="touch-target rounded-2xl border-2 border-border p-4 font-semibold text-foreground hover:border-primary disabled:opacity-50">
                {watched ? copy.watched : copy.watch}
              </button>
              <button type="button" data-testid="slide-wait-clear" onClick={() => {
                act("slide_waited_for_clear", "The child activated the control to move the modeled friend off the slide.");
                setPhase("climb");
              }} className="touch-target rounded-2xl bg-primary px-4 py-4 font-bold text-primary-foreground sm:col-span-2">
                {copy.wait}
              </button>
            </div>
          </>
        ) : null}

        {phase === "climb" ? (
          <>
            <h3 className="text-center text-lg font-bold text-foreground">{copy.climbPrompt}</h3>
            <div className="mt-4 flex flex-col gap-3 sm:flex-row">
              <button type="button" data-testid="slide-climb-step" disabled={climbSteps >= 3} onClick={() => {
                act("slide_climb_step", "The child activated one in-app climb-step control.", { step: climbSteps + 1 });
                const next = climbSteps + 1;
                setClimbSteps(Math.min(next, 3));
              }} className="touch-target flex-1 rounded-2xl bg-primary px-4 py-4 font-bold text-primary-foreground">
                {copy.climb}
              </button>
              <button type="button" data-testid="slide-reached-top" onClick={() => {
                act("slide_reached_top", "The child chose to move from the climbing scene to the top-of-slide choices.", { climbSteps });
                setPhase("ready");
              }} className="touch-target flex-1 rounded-2xl border-2 border-border px-4 py-4 font-semibold text-foreground">
                {copy.reachTop}
              </button>
              <button type="button" data-testid="slide-ask-help" onClick={() => {
                act("slide_help_requested", "The child selected the in-app ask-for-help option.");
                setHelpRequested(true);
              }} disabled={helpRequested} className="touch-target flex-1 rounded-2xl border-2 border-border px-4 py-4 font-semibold text-foreground disabled:opacity-50">
                {helpRequested ? copy.helpRecorded : copy.help}
              </button>
            </div>
          </>
        ) : null}

        {phase === "ready" ? (
          <>
            <h3 className="text-center text-lg font-bold text-foreground">{copy.readyPrompt}</h3>
            <div className="mt-4 flex flex-col gap-3 sm:flex-row">
              <button type="button" data-testid="slide-ready" onClick={() => {
                act("slide_ready_selected", "The child selected the in-app ready-to-slide control.");
                setPhase("slide");
              }} className="touch-target flex-1 rounded-2xl bg-primary px-4 py-4 font-bold text-primary-foreground">
                {copy.ready}
              </button>
              <button type="button" data-testid="slide-wait-top" onClick={() => {
                act("slide_waited_at_top", "The child selected the in-app wait-a-little-longer control.");
              }} className="touch-target flex-1 rounded-2xl border-2 border-border px-4 py-4 font-semibold text-foreground">
                {copy.waitTop}
              </button>
            </div>
          </>
        ) : null}

        {phase === "slide" ? (
          <>
            <h3 className="text-center text-lg font-bold text-foreground">{copy.slidePrompt}</h3>
            <div className="mt-4">
              <button type="button" data-testid="slide-descend" onClick={() => {
                act("slide_descended", "The child activated the in-app slide-down control.");
                setPhase("landed");
              }} className="touch-target w-full rounded-2xl bg-primary px-4 py-4 text-lg font-bold text-primary-foreground">
                {copy.slide}
              </button>
            </div>
          </>
        ) : null}

        {phase === "landed" ? (
          <>
            <h3 className="text-center text-lg font-bold text-foreground">{copy.landedPrompt}</h3>
            <div className="mt-4 flex flex-col gap-3 sm:flex-row">
              <button type="button" data-testid="slide-invite-friend" onClick={() => finish(true)} className="touch-target flex-1 rounded-2xl border-2 border-border px-4 py-4 font-semibold text-foreground hover:border-primary">
                {copy.invite}
              </button>
              <button type="button" data-testid="slide-finish" onClick={() => finish()} className="touch-target flex-1 rounded-2xl bg-primary px-4 py-4 font-bold text-primary-foreground">
                {copy.finish}
              </button>
            </div>
          </>
        ) : null}
        <button type="button" data-testid="slide-stop" onClick={stop} className="mt-4 w-full touch-target rounded-2xl border-2 border-border px-4 py-3 font-semibold text-foreground">
          {copy.stop}
        </button>
      </section>
    </div>
  );
}
