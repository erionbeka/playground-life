import { useMemo, useRef, useState } from "react";
import { GameConfig } from "@/data/games";
import { useLanguage } from "@/context/LanguageContext";
import { GameCompletionMetrics, withTrace } from "../gameCompletion";
import { createSessionRecorder } from "@/lib/gameAnalytics";
import LearningLabel from "../LearningLabel";

interface Props {
  game: GameConfig;
  onInteraction: () => void;
  onComplete: (score: number, socialScore?: number, metrics?: GameCompletionMetrics) => void;
}

interface MouthStyle {
  key: string;
  label: string;
  path?: string;
  shape?: "circle" | "line";
}

const MOUTHS: MouthStyle[] = [
  { key: "curve-up", label: "Curved up", path: "M26 49 Q40 64 54 49" },
  { key: "curve-down", label: "Curved down", path: "M26 59 Q40 45 54 59" },
  { key: "round", label: "Round", shape: "circle" },
  { key: "straight", label: "Straight", shape: "line" },
  { key: "zigzag", label: "Zigzag", path: "M26 54 L33 49 L40 57 L47 49 L54 54" },
];

const SQ_MOUTHS: Record<string, string> = {
  "Curved up": "E lakuar lart",
  "Curved down": "E lakuar poshtë",
  Round: "Rrethore",
  Straight: "E drejtë",
  Zigzag: "Në formë zigzag",
};

const SQ_COPY: Record<string, string> = {
  "Make a face": "Krijo një fytyrë",
  "Choose any mouth shape. There is no right or wrong face.": "Zgjidh çfarëdo forme të gojës. Nuk ka fytyrë të saktë apo të gabuar.",
  "Change your mind whenever you like.": "Mund ta ndryshosh zgjedhjen kur të duash.",
  "Finish face": "Përfundo fytyrën",
  "Stop here": "Ndalu këtu",
  "No mouth chosen yet": "Nuk ke zgjedhur ende gojë",
  "Your face is your creation.": "Kjo fytyrë është krijimi yt.",
};

function FaceSvg({ mouth, label }: { mouth: MouthStyle | null; label: string }) {
  return (
    <svg viewBox="0 0 80 80" className="h-44 w-44 drop-shadow-md" role="img" aria-label={label}>
      <circle cx="40" cy="40" r="32" fill="#FDE68A" stroke="#F59E0B" strokeWidth="2.5" />
      <circle cx="29" cy="31" r="3" fill="#1F2937" />
      <circle cx="51" cy="31" r="3" fill="#1F2937" />
      {mouth?.shape === "circle" ? (
        <ellipse cx="40" cy="55" rx="6" ry="7" fill="#7C2D12" />
      ) : mouth?.shape === "line" ? (
        <path d="M27 55 H53" fill="none" stroke="#7C2D12" strokeWidth="3.5" strokeLinecap="round" />
      ) : mouth?.path ? (
        <path d={mouth.path} fill="none" stroke="#7C2D12" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" />
      ) : (
        <rect x="28" y="52" width="24" height="6" rx="3" fill="none" stroke="#94A3B8" strokeWidth="2" strokeDasharray="4 3" />
      )}
    </svg>
  );
}

function copy(value: string, lang: "en" | "sq") {
  return lang === "sq" ? SQ_COPY[value] || value : value;
}

export default function FaceBuilderEngine({ game, onInteraction, onComplete }: Props) {
  const { lang } = useLanguage();
  const [selected, setSelected] = useState<MouthStyle | null>(null);
  const [changes, setChanges] = useState(0);
  const completedRef = useRef(false);
  const rec = useMemo(() => createSessionRecorder(game.id), [game.id]);

  const finish = (stopped: boolean) => {
    if (completedRef.current) return;
    completedRef.current = true;
    rec.event(stopped ? "child_requested_stop" : "face_creation_finished", stopped ? "The child chose to stop" : "The child chose to finish the face", {
      selectedMouth: selected?.key ?? null,
      mouthChanges: changes,
    });
    const metrics: GameCompletionMetrics = withTrace(rec, {
      completedSuccessfully: !stopped,
      trials: 0,
      correctTrials: 0,
      errors: 0,
      accuracy: 0,
      observations: [
        "The child explored a face-building activity and selected or changed a visual mouth shape.",
        "The selected shape is a creative choice. It does not identify or measure an emotion, personality, social understanding, or the child's internal state.",
        stopped ? "The child chose to stop; stopping is a valid outcome." : "The child chose when to finish; no target face or correct appearance was required.",
      ],
    });
    onComplete(0, undefined, metrics);
  };

  const choose = (mouth: MouthStyle) => {
    if (completedRef.current) return;
    onInteraction();
    const revised = selected !== null;
    setSelected(mouth);
    setChanges((value) => value + (revised ? 1 : 0));
    rec.event(revised ? "face_mouth_revised" : "face_mouth_selected", mouth.key, {
      previousMouth: selected?.key ?? null,
      selectedMouth: mouth.key,
    });
  };

  return (
    <div className="mx-auto max-w-lg text-center">
      <LearningLabel game={game} />
      <p className="mb-2 text-xs font-black uppercase tracking-[0.2em] text-primary">{copy("Make a face", lang)}</p>
      <div className="rounded-[2rem] border border-border bg-gradient-to-br from-rose-50/80 to-amber-50/70 p-6 shadow-sm">
        <p className="mb-4 text-sm font-semibold text-foreground">{copy("Choose any mouth shape. There is no right or wrong face.", lang)}</p>
        <FaceSvg mouth={selected} label={lang === "sq" ? "Fytyrë me gojë të ndryshueshme" : "A face with a customizable mouth"} />
        <p className="mt-2 min-h-6 text-sm text-muted-foreground">
          {selected ? (lang === "sq" ? SQ_MOUTHS[selected.label] : selected.label) : copy("No mouth chosen yet", lang)}
        </p>
        <p className="mb-4 mt-2 text-xs text-muted-foreground">{copy("Change your mind whenever you like.", lang)}</p>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          {MOUTHS.map((mouth) => {
            const label = lang === "sq" ? SQ_MOUTHS[mouth.label] : mouth.label;
            return (
              <button
                key={mouth.key}
                type="button"
                aria-pressed={selected?.key === mouth.key}
                aria-label={label}
                onClick={() => choose(mouth)}
                className={`touch-target rounded-2xl border-2 bg-card p-3 text-sm font-semibold shadow-sm transition-colors ${selected?.key === mouth.key ? "border-primary ring-2 ring-primary/30" : "border-border hover:border-primary"}`}
              >
                {label}
              </button>
            );
          })}
        </div>
        <p className="mt-4 text-xs text-muted-foreground">{copy("Your face is your creation.", lang)}</p>
        <div className="mt-5 flex flex-wrap justify-center gap-3">
          <button type="button" onClick={() => finish(false)} className="touch-target rounded-2xl bg-primary px-5 py-3 text-sm font-bold text-primary-foreground">
            {copy("Finish face", lang)}
          </button>
          <button type="button" onClick={() => finish(true)} className="touch-target rounded-2xl border border-border px-5 py-3 text-sm font-semibold text-muted-foreground">
            {copy("Stop here", lang)}
          </button>
        </div>
      </div>
    </div>
  );
}
