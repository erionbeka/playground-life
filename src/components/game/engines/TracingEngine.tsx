import { useCallback, useMemo, useRef, useState } from "react";
import { GameConfig } from "@/data/games";
import { useLanguage } from "@/context/LanguageContext";
import { BurstLayer, pointFromEvent, useBursts } from "../Juice";
import { withTrace } from "../gameCompletion";
import type { GameCompletionMetrics } from "../gameCompletion";
import { createSessionRecorder } from "@/lib/gameAnalytics";

interface Props {
  game: GameConfig;
  onInteraction: () => void;
  onComplete: (score: number, socialScore?: number, metrics?: GameCompletionMetrics) => void;
}

// These visual paths invite exploration; they are not motor-accuracy templates.
// Path definitions are exported for engine tests and catalog tooling.
// eslint-disable-next-line react-refresh/only-export-components
export const TRACE_PATHS: Record<string, { label: string; points: [number, number][] }> = {
  "trace lines": {
    label: "Straight line",
    points: [[8, 50], [22, 50], [36, 50], [50, 50], [64, 50], [78, 50], [92, 50]],
  },
  "zig-zag trace": {
    label: "Zigzag",
    points: [[10, 72], [30, 28], [50, 72], [70, 28], [90, 72]],
  },
  "circle draw": {
    label: "Circle",
    points: Array.from({ length: 12 }, (_, index) => {
      const angle = (index / 12) * Math.PI * 2;
      return [Math.round(50 + 34 * Math.sin(angle)), Math.round(50 - 34 * Math.cos(angle))] as [number, number];
    }),
  },
  "connect dots": {
    label: "Dot to dot",
    points: [[18, 24], [82, 24], [82, 76], [18, 76], [50, 50]],
  },
  "swipe patterns": {
    label: "Wave",
    points: [[8, 55], [21, 30], [34, 55], [47, 80], [60, 55], [73, 30], [86, 55]],
  },
  "slow drag": {
    label: "Slow curve",
    points: [[10, 80], [30, 74], [52, 58], [70, 38], [88, 24]],
  },
  "follow the path": {
    label: "Winding road",
    points: [[10, 85], [34, 78], [42, 56], [58, 44], [66, 22], [90, 16]],
  },
  "spiral trace": {
    label: "Spiral",
    points: Array.from({ length: 14 }, (_, index) => {
      const angle = index * (Math.PI / 7);
      const radius = 8 + index * 2.5;
      return [Math.round(50 + radius * Math.sin(angle)), Math.round(50 - radius * Math.cos(angle))] as [number, number];
    }),
  },
  "rainbow arc": {
    label: "Rainbow arc",
    points: Array.from({ length: 9 }, (_, index) => {
      const t = index / 8;
      return [Math.round(12 + 76 * t), Math.round(85 - 70 * Math.sin(Math.PI * t))] as [number, number];
    }),
  },
  "heart trace": {
    label: "Heart",
    points: [
      [50, 78], [30, 62], [20, 46], [24, 32], [36, 26],
      [46, 30], [50, 38], [54, 30], [64, 26], [76, 32],
      [80, 46], [70, 62], [50, 78],
    ],
  },
  "star trace": {
    label: "Star",
    points: [
      [50, 12], [61, 40], [90, 42], [67, 60], [75, 88],
      [50, 71], [25, 88], [33, 60], [10, 42], [39, 40], [50, 12],
    ],
  },
  "letter c": {
    label: "Letter C",
    points: [[80, 22], [62, 12], [42, 14], [28, 28], [24, 48], [28, 68], [42, 82], [62, 86], [80, 76]],
  },
  "letter o": {
    label: "Letter O",
    points: Array.from({ length: 14 }, (_, index) => {
      const angle = (index / 14) * Math.PI * 2;
      return [Math.round(50 + 30 * Math.sin(angle)), Math.round(50 - 36 * Math.cos(angle))] as [number, number];
    }),
  },
  "letter s": {
    label: "Letter S",
    points: [[76, 20], [58, 12], [40, 16], [32, 28], [38, 40], [56, 46], [72, 56], [76, 70], [64, 82], [44, 84], [28, 76]],
  },
  "letter l": {
    label: "Letter L",
    points: [[38, 12], [38, 40], [38, 68], [38, 86], [62, 86]],
  },
  "letter t": {
    label: "Letter T",
    points: [[22, 22], [50, 22], [78, 22], [50, 22], [50, 52], [50, 86]],
  },
  "letter e": {
    label: "Letter E",
    points: [[78, 40], [52, 40], [32, 42], [30, 58], [44, 62], [64, 62], [72, 70], [64, 80], [46, 82], [30, 76]],
  },
  "letter a": {
    label: "Letter A",
    points: [[72, 24], [52, 20], [34, 32], [28, 52], [36, 70], [54, 74], [70, 64], [74, 44], [74, 24], [74, 86]],
  },
};

function toPolyline(points: [number, number][]) {
  return points.map(([x, y]) => `${x},${y}`).join(" ");
}

export default function TracingEngine({ game, onInteraction, onComplete }: Props) {
  const { lang } = useLanguage();
  const theme = String(game.config.theme || "trace lines").toLowerCase();
  const path = TRACE_PATHS[theme] || TRACE_PATHS["trace lines"];
  const fieldRef = useRef<HTMLDivElement | null>(null);
  const recorder = useMemo(() => createSessionRecorder(game.id), [game.id]);
  const [visited, setVisited] = useState<number[]>([]);
  const [trail, setTrail] = useState<[number, number][]>([]);
  const [finished, setFinished] = useState(false);
  const { bursts, fireBurst } = useBursts();

  const visitCheckpoint = useCallback((index: number, input: "button" | "pointer") => {
    if (finished || visited.includes(index)) return;
    onInteraction();
    setVisited((previous) => [...previous, index]);
    recorder.event("tracing_checkpoint_explored", `${index + 1}/${path.points.length}`, { index, input, theme });
    const [x, y] = path.points[index];
    fireBurst(x, y, "⭐");
  }, [finished, fireBurst, onInteraction, path.points, recorder, theme, visited]);

  const trackPoint = useCallback((event: React.PointerEvent<HTMLDivElement>) => {
    if (finished) return;
    onInteraction();
    const point = pointFromEvent(event, fieldRef.current);
    setTrail((currentTrail) => [...currentTrail.slice(-119), [point.x, point.y]]);
    let nearest = -1;
    let nearestDistance = Number.POSITIVE_INFINITY;
    path.points.forEach(([x, y], index) => {
      if (visited.includes(index)) return;
      const distance = Math.hypot(point.x - x, point.y - y);
      if (distance < nearestDistance) {
        nearest = index;
        nearestDistance = distance;
      }
    });
    if (nearest >= 0 && nearestDistance <= 13) visitCheckpoint(nearest, "pointer");
  }, [finished, onInteraction, path.points, visitCheckpoint, visited]);

  const finish = (childStopped: boolean) => {
    if (finished) return;
    setFinished(true);
    recorder.event(childStopped ? "tracing_child_stopped" : "tracing_activity_finished", "child chose when to finish", {
      checkpointsExplored: visited.length,
      availableCheckpoints: path.points.length,
      freehandPoints: trail.length,
    });
    const metrics: GameCompletionMetrics = withTrace(recorder, {
      completedSuccessfully: !childStopped,
      trials: 0,
      correctTrials: 0,
      errors: 0,
      accuracy: 0,
      observations: [
        `The child explored ${visited.length} of ${path.points.length} visual checkpoints on the ${path.label.toLowerCase()} path.`,
        `The activity recorded ${trail.length} freehand pointer samples and checkpoint selections; no path-accuracy score was calculated.`,
        "The app did not observe grip, pressure, handwriting quality, physical movement, or real-world fine-motor performance.",
      ],
    });
    onComplete(0, undefined, metrics);
  };

  const restart = () => {
    if (finished) return;
    setVisited([]);
    setTrail([]);
    recorder.event("tracing_path_restarted", "child restarted path");
  };

  return (
    <div className="mx-auto max-w-lg">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2 text-sm text-muted-foreground">
        <span>{lang === "sq" ? "Eksploro rrugën në mënyrën tënde" : "Explore the path your way"}</span>
        <span>{lang === "sq" ? "Pikat" : "Checkpoints"} {visited.length}/{path.points.length}</span>
      </div>
      <div className="relative mb-3 h-3 overflow-hidden rounded-full bg-muted">
        <div className="h-full rounded-full bg-primary transition-all" style={{ width: `${Math.round((visited.length / path.points.length) * 100)}%` }} />
      </div>
      <div
        ref={fieldRef}
        onPointerDown={trackPoint}
        onPointerMove={(event) => { if (event.buttons > 0) trackPoint(event); }}
        data-tracing-field="true"
        role="group"
        aria-label={lang === "sq" ? `Rruga ${path.label}` : `${path.label} path`}
        className="relative touch-none select-none overflow-hidden rounded-[2rem] border border-white/50 bg-gradient-to-br from-sky-100/80 via-white/70 to-fuchsia-100/60 shadow-sm"
        style={{ height: "360px" }}
      >
        <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="pointer-events-none absolute inset-0 h-full w-full" aria-hidden="true">
          <polyline points={toPolyline(path.points)} fill="none" stroke="rgba(99,102,241,0.4)" strokeWidth={2} strokeDasharray="4 3" strokeLinecap="round" strokeLinejoin="round" />
          {trail.length > 1 ? <polyline points={toPolyline(trail)} fill="none" stroke="rgba(16,185,129,0.85)" strokeWidth={4} strokeLinecap="round" strokeLinejoin="round" /> : null}
        </svg>
        {path.points.map(([x, y], index) => {
          const done = visited.includes(index);
          return (
            <button
              key={index}
              type="button"
              data-testid={`tracing-checkpoint-${index}`}
              aria-pressed={done}
              aria-label={lang === "sq" ? `Eksploro pikën ${index + 1}${done ? ", e zgjedhur" : ""}` : `Explore checkpoint ${index + 1}${done ? ", selected" : ""}`}
              disabled={done || finished}
              onClick={() => visitCheckpoint(index, "button")}
              className="touch-target absolute z-10 grid h-10 w-10 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full border-2 border-primary/40 bg-white/90 text-xs font-bold text-primary shadow-sm disabled:border-emerald-500 disabled:bg-emerald-400 disabled:text-white"
              style={{ left: `${x}%`, top: `${y}%` }}
            >
              {done ? "✓" : index + 1}
            </button>
          );
        })}
        <BurstLayer bursts={bursts} />
      </div>
      <p className="mt-3 text-center text-sm text-muted-foreground">
        {lang === "sq" ? "Mund t'i prekësh pikat një nga një ose të vizatosh mbi rrugë. Nuk ka nxitim." : "You can select the dots one by one or draw along the path. There is no rush."}
      </p>
      <div className="mt-4 flex flex-col gap-3 sm:flex-row">
        <button type="button" onClick={restart} disabled={finished || (visited.length === 0 && trail.length === 0)} className="touch-target flex-1 rounded-2xl border border-border px-4 py-3 font-semibold text-foreground disabled:opacity-50">
          {lang === "sq" ? "Fillo përsëri" : "Start again"}
        </button>
        <button type="button" onClick={() => finish(true)} disabled={finished} className="touch-target flex-1 rounded-2xl border border-border px-4 py-3 font-semibold text-foreground disabled:opacity-50">
          {lang === "sq" ? "Ndalo për tani" : "Stop for now"}
        </button>
        <button type="button" onClick={() => finish(false)} disabled={finished} className="touch-target flex-1 rounded-2xl bg-primary px-4 py-3 font-semibold text-primary-foreground disabled:opacity-50">
          {lang === "sq" ? "Përfundo" : "Finish"}
        </button>
      </div>
    </div>
  );
}
