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

const SHAPES = [
  { id: "circle", emoji: "🟡", en: "Circle", sq: "Rreth" },
  { id: "triangle", emoji: "🔺", en: "Triangle", sq: "Trekëndësh" },
  { id: "square", emoji: "🟦", en: "Square", sq: "Katror" },
  { id: "star", emoji: "⭐", en: "Star", sq: "Yll" },
  { id: "oval", emoji: "🟠", en: "Oval", sq: "Oval" },
  { id: "diamond", emoji: "🔷", en: "Diamond", sq: "Romb" },
] as const;

type Shape = (typeof SHAPES)[number];

export default function SandyShapesActivity({ game, onInteraction, onComplete }: Props) {
  const { lang } = useLanguage();
  const { calmMode } = useSensory();
  const sq = lang === "sq";
  const [placed, setPlaced] = useState<Shape[]>([]);
  const completedRef = useRef(false);
  const rec = useMemo(() => createSessionRecorder(game.id), [game.id]);
  const prompt = sq ? "Krijo figurën tënde në rërë" : "Make your own picture in the sand";

  useEffect(() => {
    speak(prompt);
    rec.event("sandbox_picture_started", "Open-ended sand picture activity started.");
  }, [prompt, rec]);

  const addShape = (shape: Shape) => {
    if (completedRef.current) return;
    onInteraction();
    setPlaced((previous) => [...previous, shape]);
    rec.event("sandbox_shape_added", "A shape was added to the child's open sand picture.", {
      shape: shape.id,
      position: placed.length + 1,
    });
  };

  const undoShape = () => {
    if (completedRef.current || placed.length === 0) return;
    onInteraction();
    const removed = placed[placed.length - 1];
    setPlaced((previous) => previous.slice(0, -1));
    rec.event("sandbox_shape_removed", "The most recently placed shape was removed.", {
      shape: removed.id,
      position: placed.length,
    });
  };

  const finish = () => {
    if (completedRef.current || placed.length === 0) return;
    completedRef.current = true;
    rec.event("sandbox_picture_finished", "The child chose to finish their open sand picture.", {
      shapes: placed.map((shape) => shape.id),
      count: placed.length,
    });
    const metrics: GameCompletionMetrics = withTrace(rec, {
      completedSuccessfully: true,
      trials: 0,
      correctTrials: 0,
      errors: 0,
      accuracy: 0,
      observations: [
        `The child placed ${placed.length} shapes in an open-ended sand picture.`,
        `Shapes recorded: ${placed.map((shape) => shape.en.toLowerCase()).join(", ")}.`,
        "The activity records in-app shape placement only; it does not verify drawing, fine-motor control, shape recognition, or real-world sandbox play.",
        "Not scored for correctness, motor performance, creativity quality, or mastery.",
      ],
    });
    onComplete(0, undefined, metrics);
  };

  return (
    <div className="mx-auto max-w-xl">
      <section className="mb-4 rounded-3xl border border-border bg-card p-5 text-center shadow-sm">
        <div className="mb-2 text-5xl" aria-hidden="true">🏖️</div>
        <h2 className="font-display text-xl font-bold text-foreground">{prompt}</h2>
        <p className="mt-2 text-sm text-muted-foreground">
          {sq ? "Zgjidh forma dhe vendosi në rërë. Nuk ka mënyrë të gabuar." : "Choose shapes and add them to the sand. There is no wrong way."}
        </p>
        {calmMode ? <p className="mt-2 text-xs text-muted-foreground">{sq ? "Merr kohën që të duhet." : "Take all the time you need."}</p> : null}
      </section>

      <section
        data-testid="sandy-canvas"
        aria-label={sq ? "Figura ime në rërë" : "My sand picture"}
        className="mb-4 flex min-h-48 flex-wrap content-start items-start justify-center gap-3 rounded-3xl border-2 border-dashed border-amber-500/40 bg-amber-100/40 p-5 dark:bg-amber-950/20"
      >
        {placed.length === 0 ? (
          <p className="self-center text-sm text-muted-foreground">
            {sq ? "Rëra është gati për format e tua." : "The sand is ready for your shapes."}
          </p>
        ) : placed.map((shape, index) => (
          <span
            key={`${shape.id}-${index}`}
            data-testid="sandy-placed-shape"
            aria-label={sq ? `${shape.sq}, forma ${index + 1}` : `${shape.en}, shape ${index + 1}`}
            className="grid h-16 w-16 place-items-center rounded-2xl bg-card/80 text-5xl shadow-sm"
          >
            {shape.emoji}
          </span>
        ))}
      </section>

      <div className="mb-4 grid grid-cols-2 gap-3 sm:grid-cols-3" aria-label={sq ? "Zgjidh një formë" : "Choose a shape"}>
        {SHAPES.map((shape) => (
          <button
            key={shape.id}
            type="button"
            data-testid={`sandy-add-${shape.id}`}
            onClick={() => addShape(shape)}
            className="touch-target flex min-h-20 items-center justify-center gap-2 rounded-2xl border-2 border-border bg-card p-3 font-semibold text-foreground hover:border-primary hover:bg-primary/5"
          >
            <span className="text-3xl" aria-hidden="true">{shape.emoji}</span>
            <span>{sq ? shape.sq : shape.en}</span>
          </button>
        ))}
      </div>

      <div className="flex flex-col gap-3 sm:flex-row">
        <button
          type="button"
          onClick={undoShape}
          disabled={placed.length === 0}
          className="touch-target flex-1 rounded-2xl border-2 border-border bg-card px-4 py-3 font-semibold text-foreground disabled:opacity-40"
        >
          {sq ? "Hiq formën e fundit" : "Undo last shape"}
        </button>
        <button
          type="button"
          data-testid="sandy-finish"
          onClick={finish}
          disabled={placed.length === 0}
          className="touch-target flex-1 rounded-2xl bg-primary px-4 py-3 font-bold text-primary-foreground disabled:opacity-40"
        >
          {sq ? "Përfundo figurën" : "Finish my picture"}
        </button>
      </div>
    </div>
  );
}
