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
interface PlacedShape { id: number; shape: Shape; cell: number }
const CELL_COUNT = 9;

export default function SandyShapesActivity({ game, onInteraction, onComplete }: Props) {
  const { lang } = useLanguage();
  const { calmMode } = useSensory();
  const sq = lang === "sq";
  const [placed, setPlaced] = useState<PlacedShape[]>([]);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const nextId = useRef(1);
  const completedRef = useRef(false);
  const rec = useMemo(() => createSessionRecorder(game.id), [game.id]);
  const copy = sq ? {
    prompt: "Krijo figurën tënde në rërë",
    intro: "Zgjidh një formë dhe vendose në rërë. Mund ta lëvizësh ose ta heqësh kur të duash.",
    empty: "Rëra është gati për format e tua.",
    add: (name: string) => \`Shto \${name} në rërë\`,
    cell: (position: number) => \`Vend bosh \${position} në rërë\`,
    occupied: (name: string, position: number) => \`\${name}, vendi \${position}\`,
    selected: "Forma u zgjodh. Zgjidh një vend bosh për ta lëvizur.",
    finish: "Përfundo figurën",
    remove: "Hiq formën e zgjedhur",
    full: "Të gjitha vendet janë zënë. Lëviz ose hiq një formë për të vazhduar.",
    calm: "Merr kohën që të duhet.",
  } : {
    prompt: "Make your own picture in the sand",
    intro: "Choose a shape and place it in the sand. You can move or remove it whenever you like.",
    empty: "The sand is ready for your shapes.",
    add: (name: string) => \`Add \${name} to the sand\`,
    cell: (position: number) => \`Empty sand spot \${position}\`,
    occupied: (name: string, position: number) => \`\${name}, spot \${position}\`,
    selected: "Shape selected. Choose an empty spot to move it.",
    finish: "Finish my picture",
    remove: "Remove selected shape",
    full: "All spots are filled. Move or remove a shape to make room.",
    calm: "Take all the time you need.",
  };

  useEffect(() => {
    speak(copy.prompt);
    rec.event("sandbox_picture_started", "Open-ended sand picture activity started.");
  }, [copy.prompt, rec]);

  const addShape = (shape: Shape) => {
    if (completedRef.current) return;
    const occupied = new Set(placed.map((item) => item.cell));
    const cell = Array.from({ length: CELL_COUNT }, (_, index) => index).find((index) => !occupied.has(index));
    if (cell === undefined) return;
    onInteraction();
    const id = nextId.current++;
    setPlaced((previous) => [...previous, { id, shape, cell }]);
    setSelectedId(null);
    rec.event("sandbox_shape_placed", "The child placed a shape in an open sand picture.", {
      shape: shape.id, shapeName: sq ? shape.sq : shape.en, cell: cell + 1, itemId: id,
    });
  };

  const selectOrMove = (cell: number) => {
    if (completedRef.current) return;
    const occupant = placed.find((item) => item.cell === cell);
    if (occupant) {
      onInteraction();
      setSelectedId((current) => current === occupant.id ? null : occupant.id);
      rec.event("sandbox_shape_selected", "The child selected a placed shape for possible revision.", {
        shape: occupant.shape.id, cell: cell + 1, itemId: occupant.id,
      });
      return;
    }
    if (selectedId === null) return;
    const moving = placed.find((item) => item.id === selectedId);
    if (!moving) { setSelectedId(null); return; }
    onInteraction();
    setPlaced((previous) => previous.map((item) => item.id === selectedId ? { ...item, cell } : item));
    rec.event("sandbox_shape_moved", "The child moved a shape to another open position.", {
      shape: moving.shape.id, fromCell: moving.cell + 1, toCell: cell + 1, itemId: moving.id,
    });
    setSelectedId(null);
  };

  const removeSelected = () => {
    if (completedRef.current || selectedId === null) return;
    const removed = placed.find((item) => item.id === selectedId);
    if (!removed) return;
    onInteraction();
    setPlaced((previous) => previous.filter((item) => item.id !== selectedId));
    setSelectedId(null);
    rec.event("sandbox_shape_removed", "The child removed a selected shape from the sand picture.", {
      shape: removed.shape.id, cell: removed.cell + 1, itemId: removed.id,
    });
  };

  const finish = () => {
    if (completedRef.current) return;
    completedRef.current = true;
    rec.event("sandbox_picture_finished", "The child chose to finish their open sand picture.", {
      shapes: placed.map((item) => ({ shape: item.shape.id, cell: item.cell + 1 })), count: placed.length,
    });
    const metrics: GameCompletionMetrics = withTrace(rec, {
      completedSuccessfully: true, trials: 0, correctTrials: 0, errors: 0, accuracy: 0,
      observations: [
        \`The child chose to finish an open sand picture with \${placed.length} placed shapes.\`,
        \`Shapes in the final picture: \${placed.map((item) => sq ? item.shape.sq.toLowerCase() : item.shape.en.toLowerCase()).join(", ") || "none"}.\`,
        "The trace records in-app placement and revision only; it does not verify drawing, fine-motor control, shape recognition, or real-world sandbox play.",
        "Not scored for correctness, motor performance, creativity quality, or mastery.",
      ],
    });
    onComplete(0, undefined, metrics);
  };

  const occupiedByCell = new Map(placed.map((item) => [item.cell, item]));
  return (
    <div className="mx-auto max-w-xl">
      <section className="mb-4 rounded-3xl border border-border bg-card p-5 text-center shadow-sm">
        <div className="mb-2 text-5xl" aria-hidden="true">🏖️</div>
        <h2 className="font-display text-xl font-bold text-foreground">{copy.prompt}</h2>
        <p className="mt-2 text-sm text-muted-foreground">{copy.intro}</p>
        {calmMode ? <p className="mt-2 text-xs text-muted-foreground">{copy.calm}</p> : null}
      </section>
      <section data-testid="sandy-canvas" aria-label={sq ? "Figura ime në rërë" : "My sand picture"}
        className="mb-4 grid grid-cols-3 gap-2 rounded-3xl border-2 border-dashed border-amber-500/40 bg-amber-100/40 p-3 dark:bg-amber-950/20">
        {Array.from({ length: CELL_COUNT }, (_, cell) => {
          const item = occupiedByCell.get(cell);
          const isSelected = item?.id === selectedId;
          return <button key={cell} type="button" data-testid={\`sandy-cell-\${cell}\`}
            aria-label={item ? copy.occupied(sq ? item.shape.sq : item.shape.en, cell + 1) : copy.cell(cell + 1)}
            aria-pressed={Boolean(isSelected)} onClick={() => selectOrMove(cell)}
            className={\`touch-target grid min-h-20 place-items-center rounded-2xl border-2 p-2 text-4xl transition-colors \${item ? "border-amber-600/30 bg-card/90" : "border-dashed border-amber-700/20 bg-amber-50/50 dark:bg-amber-900/10"} \${isSelected ? "ring-4 ring-primary" : ""}\`}>
            {item ? <span aria-hidden="true">{item.shape.emoji}</span> : <span aria-hidden="true" className="text-base text-muted-foreground">＋</span>}
          </button>;
        })}
      </section>
      {selectedId !== null ? <div className="mb-3 rounded-xl bg-primary/5 p-3 text-sm" role="status" aria-live="polite">{copy.selected}</div> : null}
      {placed.length === 0 ? <p className="mb-3 text-center text-sm text-muted-foreground">{copy.empty}</p> : null}
      {placed.length === CELL_COUNT ? <p className="mb-3 text-center text-sm text-muted-foreground">{copy.full}</p> : null}
      <div className="mb-4 grid grid-cols-2 gap-3 sm:grid-cols-3" aria-label={sq ? "Zgjidh një formë" : "Choose a shape"}>
        {SHAPES.map((shape) => <button key={shape.id} type="button" data-testid={\`sandy-add-\${shape.id}\`}
          aria-label={copy.add(sq ? shape.sq : shape.en)} onClick={() => addShape(shape)}
          disabled={placed.length === CELL_COUNT || completedRef.current}
          className="touch-target flex min-h-20 items-center justify-center gap-2 rounded-2xl border-2 border-border bg-card p-3 font-semibold text-foreground hover:border-primary hover:bg-primary/5 disabled:opacity-40">
          <span className="text-3xl" aria-hidden="true">{shape.emoji}</span><span>{sq ? shape.sq : shape.en}</span>
        </button>)}
      </div>
      <div className="flex flex-col gap-3 sm:flex-row">
        <button type="button" data-testid="sandy-remove-selected" onClick={removeSelected} disabled={selectedId === null}
          className="touch-target flex-1 rounded-2xl border-2 border-border bg-card px-4 py-3 font-semibold text-foreground disabled:opacity-40">{copy.remove}</button>
        <button type="button" data-testid="sandy-finish" onClick={finish}
          className="touch-target flex-1 rounded-2xl bg-primary px-4 py-3 font-bold text-primary-foreground">{copy.finish}</button>
      </div>
    </div>
  );
}
