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

type Distance = 1 | 2 | 3;
type Weight = 1 | 2;
interface Snapshot {
  childDistance: Distance | null;
  childWeight: Weight;
  friendDistance: Distance;
}

const COPY = {
  en: {
    title: "See-Saw Balance",
    intro: "Build a seesaw together. Place your character, move along the beam, and see what happens.",
    child: "You",
    friend: "Friend",
    empty: "Your side is ready. Choose a character weight, then place it on the beam.",
    chooseWeight: "Choose your character",
    light: "Light character",
    heavy: "Heavier character",
    place: "Where would you like to sit?",
    near: "Near the middle",
    middle: "In the middle",
    far: "Far from the middle",
    move: "Move your character",
    closer: "Move closer",
    farther: "Move farther",
    friendPrompt: "Your friend has an idea. Would you like to try it?",
    friendIdea: "Your friend suggests moving to a different spot.",
    tryIdea: "Try your friend's idea",
    keepIdea: "Keep it as it is",
    friendMoved: "Your friend moved their character.",
    balance: "The seesaw is level!",
    leftDown: "Your side is lower.",
    rightDown: "Your friend's side is lower.",
    level: "Both sides are level.",
    notPlaced: "Place your character to start exploring.",
    undo: "Undo last move",
    reset: "Start this arrangement again",
    finish: "Finish playing",
    finished: "You explored the seesaw together.",
    calm: "Calm mode keeps the seesaw still. The balance changes are shown without movement.",
    physics: "The seesaw responds to the weight and distance on each side. This is a simplified lever model.",
    noScore: "This activity records in-app choices only. It does not assess physical balance, strength, motor skills, cooperation, or real playground safety.",
    weightSmall: "light",
    weightLarge: "heavier",
    distanceNear: "near the middle",
    distanceMiddle: "in the middle",
    distanceFar: "far from the middle",
  },
  sq: {
    title: "Luhatësja në ekuilibër",
    intro: "Ndërtoni një luhatëse bashkë. Vendose personazhin, lëvize në dërrasë dhe shiko çfarë ndodh.",
    child: "Ti",
    friend: "Shoku",
    empty: "Ana jote është gati. Zgjidh peshën e personazhit dhe vendose në dërrasë.",
    chooseWeight: "Zgjidh personazhin",
    light: "Personazh i lehtë",
    heavy: "Personazh më i rëndë",
    place: "Ku dëshiron të ulesh?",
    near: "Afër mesit",
    middle: "Në mes",
    far: "Larg mesit",
    move: "Lëvize personazhin",
    closer: "Afroje nga mesi",
    farther: "Largoje nga mesi",
    friendPrompt: "Shoku yt ka një ide. Dëshiron ta provosh?",
    friendIdea: "Shoku sugjeron të lëvizë në një vend tjetër.",
    tryIdea: "Provo idenë e shokut",
    keepIdea: "Lëre siç është",
    friendMoved: "Shoku e lëvizi personazhin e vet.",
    balance: "Luhatësja është në nivel!",
    leftDown: "Ana jote është më poshtë.",
    rightDown: "Ana e shokut është më poshtë.",
    level: "Të dyja anët janë në nivel.",
    notPlaced: "Vendose personazhin për të filluar lojën.",
    undo: "Kthe lëvizjen e fundit",
    reset: "Filloje këtë vendosje përsëri",
    finish: "Përfundo lojën",
    finished: "Eksploruat luhatësen bashkë.",
    calm: "Modaliteti i qetë e mban luhatësen pa lëvizur. Ndryshimet e ekuilibrit shfaqen pa lëvizje.",
    physics: "Luhatësja reagon ndaj peshës dhe largësisë në secilën anë. Ky është një model i thjeshtuar i levës.",
    noScore: "Ky aktivitet regjistron vetëm zgjedhjet në aplikacion. Nuk vlerëson ekuilibrin fizik, forcën, aftësitë motorike, bashkëpunimin apo sigurinë në këndin real të lojërave.",
    weightSmall: "i lehtë",
    weightLarge: "më i rëndë",
    distanceNear: "afër mesit",
    distanceMiddle: "në mes",
    distanceFar: "larg mesit",
  },
} as const;

const clampDistance = (value: number): Distance => Math.max(1, Math.min(3, value)) as Distance;

export default function SeeSawBalanceActivity({ game, onInteraction, onComplete }: Props) {
  const { lang } = useLanguage();
  const { calmMode } = useSensory();
  const copy = lang === "sq" ? COPY.sq : COPY.en;
  const [childDistance, setChildDistance] = useState<Distance | null>(null);
  const [childWeight, setChildWeight] = useState<Weight>(1);
  const [friendDistance, setFriendDistance] = useState<Distance>(2);
  const [history, setHistory] = useState<Snapshot[]>([]);
  const [friendSuggestion, setFriendSuggestion] = useState(false);
  const [friendMoved, setFriendMoved] = useState(false);
  const completedRef = useRef(false);
  const rec = useMemo(() => createSessionRecorder(game.id), [game.id]);

  useEffect(() => {
    speak(copy.title);
    rec.event("seesaw_balance_started", "Interactive seesaw lever-play simulation started.");
  }, [copy.title, rec]);

  const snapshot = (): Snapshot => ({ childDistance, childWeight, friendDistance });
  const saveHistory = () => setHistory((previous) => [...previous, snapshot()]);
  const act = (event: string, description: string, data?: Record<string, unknown>) => {
    if (completedRef.current) return;
    onInteraction();
    rec.event(event, description, data);
  };

  const setWeight = (weight: Weight) => {
    if (completedRef.current || childWeight === weight) return;
    saveHistory();
    setChildWeight(weight);
    act("seesaw_character_weight_changed", "The child selected a different character weight in the simulation.", { weight });
  };

  const placeAt = (distance: Distance) => {
    if (completedRef.current) return;
    saveHistory();
    setChildDistance(distance);
    setFriendSuggestion(false);
    act("seesaw_character_placed", "The child placed their character at a selected distance from the pivot.", { distance, weight: childWeight });
  };

  const moveChild = (delta: -1 | 1) => {
    if (completedRef.current || childDistance === null) return;
    const next = clampDistance(childDistance + delta);
    if (next === childDistance) return;
    saveHistory();
    setChildDistance(next);
    setFriendSuggestion(false);
    act("seesaw_character_moved", "The child moved their character along the beam.", { from: childDistance, to: next, weight: childWeight });
  };

  const suggestedFriendDistance = childDistance === null
    ? friendDistance
    : clampDistance(Math.round((childWeight * childDistance) / 1));
  const acceptFriendIdea = () => {
    if (completedRef.current || childDistance === null) return;
    saveHistory();
    setFriendDistance(suggestedFriendDistance);
    setFriendSuggestion(false);
    setFriendMoved(true);
    act("seesaw_friend_move_accepted", "The child accepted the modeled friend's suggested position change.", {
      from: friendDistance, to: suggestedFriendDistance,
    });
  };

  const undo = () => {
    if (completedRef.current || history.length === 0) return;
    const previous = history[history.length - 1];
    setChildDistance(previous.childDistance);
    setChildWeight(previous.childWeight);
    setFriendDistance(previous.friendDistance);
    setHistory((items) => items.slice(0, -1));
    setFriendSuggestion(false);
    act("seesaw_move_undone", "The child undid the most recent seesaw arrangement change.");
  };

  const reset = () => {
    if (completedRef.current) return;
    saveHistory();
    setChildDistance(null);
    setChildWeight(1);
    setFriendDistance(2);
    setFriendSuggestion(false);
    setFriendMoved(false);
    act("seesaw_arrangement_reset", "The child reset the seesaw arrangement to explore again.");
  };

  const childTorque = childDistance === null ? 0 : childWeight * childDistance;
  const friendTorque = friendDistance;
  const difference = friendTorque - childTorque;
  const angle = childDistance === null ? 0 : Math.max(-12, Math.min(12, difference * 3));
  const balanceLabel = childDistance === null ? copy.notPlaced
    : difference === 0 ? copy.balance
      : difference > 0 ? copy.leftDown : copy.rightDown;
  const childPosition = childDistance === null ? null : 160 - childDistance * 38;
  const friendPosition = 160 + friendDistance * 38;
  const childDistanceLabel = childDistance === 1 ? copy.distanceNear : childDistance === 2 ? copy.distanceMiddle : copy.distanceFar;
  const friendDistanceLabel = friendDistance === 1 ? copy.distanceNear : friendDistance === 2 ? copy.distanceMiddle : copy.distanceFar;

  const finish = () => {
    if (completedRef.current) return;
    onInteraction();
    completedRef.current = true;
    rec.event("seesaw_balance_finished", "The child chose to finish the interactive seesaw simulation.", {
      childPlaced: childDistance !== null,
      childWeight,
      childDistance,
      friendDistance,
      childTorque,
      friendTorque,
      balancedInSimulation: childDistance !== null && difference === 0,
      friendMoved,
      undoCount: 0,
    });
    const metrics: GameCompletionMetrics = withTrace(rec, {
      completedSuccessfully: true,
      trials: 0,
      correctTrials: 0,
      errors: 0,
      accuracy: 0,
      observations: [
        `The child explored a simplified seesaw simulation; character placed: ${childDistance !== null ? "yes" : "no"}; child character weight option: ${childWeight}; child position: ${childDistance ?? "not placed"}; modeled friend position: ${friendDistance}.`,
        `In-app lever model values only: child torque ${childTorque}; friend torque ${friendTorque}; balanced in simulation: ${childDistance !== null && difference === 0 ? "yes" : "no"}.`,
        `The modeled friend moved in response to the child's accepted suggestion: ${friendMoved ? "yes" : "no"}.`,
        copy.noScore,
      ],
    });
    onComplete(0, undefined, metrics);
  };

  return (
    <div className="mx-auto max-w-xl" data-testid="seesaw-balance-activity">
      <section className="mb-4 rounded-3xl border border-border bg-card p-5 text-center shadow-sm">
        <div className="mb-2 text-5xl" aria-hidden="true">⚖️</div>
        <h2 className="font-display text-xl font-bold text-foreground">{copy.title}</h2>
        <p className="mt-2 text-sm text-muted-foreground">{copy.intro}</p>
        {calmMode ? <p className="mt-2 text-xs text-muted-foreground">{copy.calm}</p> : null}
      </section>

      <section className="mb-4 rounded-3xl border border-border bg-primary/5 p-3" aria-label={lang === "sq" ? "Luhatësja" : "Seesaw"}>
        <svg viewBox="0 0 320 190" role="img" aria-label={balanceLabel} className="w-full">
          <title>{balanceLabel}</title>
          <path d="M160 128 L128 178 L192 178 Z" fill="currentColor" opacity="0.25" />
          <g transform={`rotate(${calmMode ? 0 : angle} 160 128)`}>
            <rect x="24" y="116" width="272" height="12" rx="6" fill="currentColor" opacity="0.75" />
            <rect x="18" y="105" width="24" height="14" rx="5" fill="#0d9488" />
            <rect x="278" y="105" width="24" height="14" rx="5" fill="#0d9488" />
            {childPosition !== null ? (
              <g>
                <circle cx={childPosition} cy="96" r="15" fill="#2563eb" />
                <text x={childPosition} y="102" textAnchor="middle" fontSize="17">🧒</text>
              </g>
            ) : null}
            <circle cx={friendPosition} cy="96" r="15" fill="#d97706" />
            <text x={friendPosition} y="102" textAnchor="middle" fontSize="17">🧒</text>
          </g>
          <path d="M160 128 L128 178 L192 178 Z" fill="currentColor" opacity="0.25" />
          <circle cx="160" cy="128" r="5" fill="currentColor" />
        </svg>
        <div className="grid grid-cols-2 gap-2 text-center text-xs font-semibold text-muted-foreground">
          <span>{copy.child}</span><span>{copy.friend}</span>
        </div>
        <p className="mt-2 text-center text-sm font-semibold text-foreground" aria-live="polite" data-testid="seesaw-balance-status">{balanceLabel}</p>
        <p className="mt-1 text-center text-xs text-muted-foreground">{copy.physics}</p>
      </section>

      <section className="mb-4 rounded-3xl border border-border bg-card p-5" aria-live="polite">
        {childDistance === null ? (
          <>
            <h3 className="text-center text-lg font-bold">{copy.chooseWeight}</h3>
            <div className="mt-3 grid grid-cols-2 gap-3">
              <button type="button" data-testid="seesaw-weight-light" aria-pressed={childWeight === 1} onClick={() => setWeight(1)} className="touch-target rounded-2xl border-2 border-border p-4 font-semibold aria-pressed:border-primary">⚪ {copy.light}</button>
              <button type="button" data-testid="seesaw-weight-heavy" aria-pressed={childWeight === 2} onClick={() => setWeight(2)} className="touch-target rounded-2xl border-2 border-border p-4 font-semibold aria-pressed:border-primary">🟠 {copy.heavy}</button>
            </div>
            <h3 className="mt-4 text-center text-lg font-bold">{copy.place}</h3>
            <div className="mt-3 grid grid-cols-3 gap-2">
              <button type="button" data-testid="seesaw-place-near" onClick={() => placeAt(1)} className="touch-target rounded-xl border-2 border-border p-3 text-sm font-semibold">{copy.near}</button>
              <button type="button" data-testid="seesaw-place-middle" onClick={() => placeAt(2)} className="touch-target rounded-xl border-2 border-border p-3 text-sm font-semibold">{copy.middle}</button>
              <button type="button" data-testid="seesaw-place-far" onClick={() => placeAt(3)} className="touch-target rounded-xl border-2 border-border p-3 text-sm font-semibold">{copy.far}</button>
            </div>
          </>
        ) : (
          <>
            <h3 className="text-center text-lg font-bold">{copy.move}</h3>
            <p className="mt-2 text-center text-sm text-muted-foreground">{copy.child}: {childDistanceLabel} · {childWeight === 1 ? copy.weightSmall : copy.weightLarge}</p>
            <div className="mt-3 grid grid-cols-2 gap-3">
              <button type="button" data-testid="seesaw-move-closer" disabled={childDistance === 1} onClick={() => moveChild(-1)} className="touch-target rounded-2xl border-2 border-border p-4 font-semibold disabled:opacity-40">↔ {copy.closer}</button>
              <button type="button" data-testid="seesaw-move-farther" disabled={childDistance === 3} onClick={() => moveChild(1)} className="touch-target rounded-2xl border-2 border-border p-4 font-semibold disabled:opacity-40">↔ {copy.farther}</button>
            </div>
            <div className="mt-3 grid grid-cols-2 gap-3">
              <button type="button" data-testid="seesaw-weight-light" aria-pressed={childWeight === 1} onClick={() => setWeight(1)} className="touch-target rounded-xl border border-border p-3 text-sm font-semibold aria-pressed:border-primary">{copy.light}</button>
              <button type="button" data-testid="seesaw-weight-heavy" aria-pressed={childWeight === 2} onClick={() => setWeight(2)} className="touch-target rounded-xl border border-border p-3 text-sm font-semibold aria-pressed:border-primary">{copy.heavy}</button>
            </div>
            <div className="mt-4 rounded-2xl bg-muted/50 p-3">
              <h3 className="text-center text-sm font-bold">{copy.friendPrompt}</h3>
              <p className="mt-1 text-center text-xs text-muted-foreground">{copy.friendIdea}</p>
              <div className="mt-3 grid grid-cols-2 gap-2">
                <button type="button" data-testid="seesaw-friend-accept" onClick={acceptFriendIdea} className="touch-target rounded-xl bg-primary p-3 text-sm font-bold text-primary-foreground">{copy.tryIdea}</button>
                <button type="button" data-testid="seesaw-friend-decline" onClick={() => { setFriendSuggestion(false); act("seesaw_friend_idea_declined", "The child chose to keep the current arrangement."); }} className="touch-target rounded-xl border border-border p-3 text-sm font-semibold">{copy.keepIdea}</button>
              </div>
              {friendMoved ? <p className="mt-2 text-center text-xs text-muted-foreground">{copy.friendMoved}</p> : null}
            </div>
          </>
        )}
        <div className="mt-4 flex flex-col gap-2 sm:flex-row">
          <button type="button" data-testid="seesaw-undo" disabled={history.length === 0} onClick={undo} className="touch-target flex-1 rounded-xl border border-border p-3 text-sm font-semibold disabled:opacity-40">{copy.undo}</button>
          <button type="button" data-testid="seesaw-reset" onClick={reset} className="touch-target flex-1 rounded-xl border border-border p-3 text-sm font-semibold">{copy.reset}</button>
          <button type="button" data-testid="seesaw-finish" onClick={finish} className="touch-target flex-1 rounded-xl bg-primary p-3 text-sm font-bold text-primary-foreground">{copy.finish}</button>
        </div>
      </section>
    </div>
  );
}
