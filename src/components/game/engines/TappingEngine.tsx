import { useMemo, useState } from "react";
import { GameConfig } from "@/data/games";
import { useLanguage } from "@/context/LanguageContext";
import { createSessionRecorder } from "@/lib/gameAnalytics";
import { withTrace } from "../gameCompletion";
import type { GameCompletionMetrics } from "../gameCompletion";

interface Props {
  game: GameConfig;
  onInteraction: () => void;
  onComplete: (score: number, socialScore?: number, metrics?: GameCompletionMetrics) => void;
}

const themeVisuals: Record<string, { emoji: string; label: { en: string; sq: string } }> = {
  butterflies: { emoji: "🦋", label: { en: "butterflies", sq: "flutura" } },
  bubbles: { emoji: "🫧", label: { en: "bubbles", sq: "flluska" } },
  stars: { emoji: "⭐", label: { en: "stars", sq: "yje" } },
  fish: { emoji: "🐟", label: { en: "fish", sq: "peshq" } },
  balloons: { emoji: "🎈", label: { en: "balloons", sq: "balona" } },
  fireflies: { emoji: "✨", label: { en: "fireflies", sq: "xixëllonja" } },
  leaves: { emoji: "🍃", label: { en: "leaves", sq: "gjethe" } },
  snowflakes: { emoji: "❄️", label: { en: "snowflakes", sq: "flokë bore" } },
  raindrops: { emoji: "💧", label: { en: "raindrops", sq: "pika shiu" } },
  birds: { emoji: "🐦", label: { en: "birds", sq: "zogj" } },
  ladybugs: { emoji: "🐞", label: { en: "ladybugs", sq: "mollëkuqe" } },
  flowers: { emoji: "🌸", label: { en: "flowers", sq: "lule" } },
  jellyfish: { emoji: "🪼", label: { en: "jellyfish", sq: "meduza" } },
  rockets: { emoji: "🚀", label: { en: "rockets", sq: "raketa" } },
  clouds: { emoji: "☁️", label: { en: "clouds", sq: "re" } },
  "tap & pop": { emoji: "🫧", label: { en: "bubbles", sq: "flluska" } },
  "target aim": { emoji: "🎯", label: { en: "targets", sq: "shenjat" } },
  "catch the ball": { emoji: "⚽", label: { en: "balls", sq: "topa" } },
  "pop & hold": { emoji: "🫧", label: { en: "bubbles", sq: "flluska" } },
  default: { emoji: "⭐", label: { en: "stars", sq: "yje" } },
};

export default function TappingEngine({ game, onInteraction, onComplete }: Props) {
  const { lang } = useLanguage();
  const theme = String(game.config.theme || "default").toLowerCase();
  const visual = themeVisuals[theme] || themeVisuals.default;
  const countValue = Number(game.config.targetCount ?? game.config.targets);
  const targetCount = Number.isFinite(countValue) ? Math.min(10, Math.max(3, Math.floor(countValue))) : 6;
  const recorder = useMemo(() => createSessionRecorder(game.id), [game.id]);
  const [selected, setSelected] = useState<number[]>([]);
  const [finished, setFinished] = useState(false);
  const [stopped, setStopped] = useState(false);

  const finish = (childStopped: boolean) => {
    if (finished) return;
    setFinished(true);
    setStopped(childStopped);
    recorder.event(childStopped ? "tapping_child_stopped" : "tapping_activity_finished", "child chose when to finish", {
      selectedTargets: selected.length,
      availableTargets: targetCount,
    });
    const metrics: GameCompletionMetrics = withTrace(recorder, {
      completedSuccessfully: !childStopped,
      trials: 0,
      correctTrials: 0,
      errors: 0,
      accuracy: 0,
      observations: [
        `The child selected ${selected.length} of ${targetCount} available ${visual.label[lang]}.`,
        "Targets remained visible until selected; no target expired and no response speed was measured.",
        "The app recorded in-game selections only. It did not observe physical movement or assess motor ability, coordination, attention, or real-world transfer.",
      ],
    });
    onComplete(0, undefined, metrics);
  };

  const selectTarget = (index: number) => {
    if (finished || selected.includes(index)) return;
    onInteraction();
    recorder.event("tapping_target_selected", `target ${index + 1}`, { index, theme, input: "button" });
    setSelected((previous) => [...previous, index]);
  };

  return (
    <div className="mx-auto max-w-lg">
      <div className="mb-4 flex items-center justify-between gap-3">
        <p className="text-sm font-semibold text-muted-foreground">
          {lang === "sq" ? "Zgjidh kur të jesh gati" : "Choose whenever you are ready"}
        </p>
        <p className="text-sm text-muted-foreground" aria-live="polite">
          {selected.length}/{targetCount} {lang === "sq" ? "të zgjedhura" : "explored"}
        </p>
      </div>
      <section aria-label={lang === "sq" ? "Fusha e objektivave" : "Target field"} className="grid grid-cols-3 gap-3 rounded-[2rem] border border-border bg-gradient-to-br from-sky-100/80 via-white/80 to-fuchsia-100/70 p-5 shadow-sm">
        {Array.from({ length: targetCount }, (_, index) => {
          const isSelected = selected.includes(index);
          return (
            <button
              key={index}
              type="button"
              disabled={isSelected || finished}
              aria-pressed={isSelected}
              aria-label={lang === "sq"
                ? `${visual.label.sq} ${index + 1}${isSelected ? ", u zgjodh" : ", zgjidh"}`
                : `${visual.label.en} ${index + 1}${isSelected ? ", selected" : ", choose"}`}
              onClick={() => selectTarget(index)}
              className="touch-target flex min-h-24 flex-col items-center justify-center gap-2 rounded-2xl border-2 border-white bg-white/85 p-3 text-4xl shadow-sm transition-colors hover:border-primary disabled:cursor-default disabled:opacity-60"
            >
              <span aria-hidden="true">{isSelected ? "✨" : visual.emoji}</span>
              <span className="text-xs font-semibold text-slate-700">
                {isSelected ? (lang === "sq" ? "U zgjodh" : "Explored") : (lang === "sq" ? "Zgjidh" : "Choose")}
              </span>
            </button>
          );
        })}
      </section>
      <p className="mt-3 text-center text-sm text-muted-foreground">
        {lang === "sq" ? "Objektivat presin. Mund të zgjedhësh, të ndalosh ose të përfundosh në çdo moment." : "The targets will wait. You can explore, pause, or finish at any time."}
      </p>
      <div className="mt-4 flex flex-col gap-3 sm:flex-row">
        <button type="button" onClick={() => finish(false)} disabled={finished} className="touch-target flex-1 rounded-2xl bg-primary px-4 py-3 font-semibold text-primary-foreground disabled:opacity-50">
          {lang === "sq" ? "Përfundo lojën" : "Finish activity"}
        </button>
        <button type="button" onClick={() => finish(true)} disabled={finished} className="touch-target flex-1 rounded-2xl border border-border px-4 py-3 font-semibold text-foreground disabled:opacity-50">
          {lang === "sq" ? "Ndalo për tani" : "Stop for now"}
        </button>
      </div>
      {finished ? <p className="mt-3 text-center text-sm text-muted-foreground" role="status">{lang === "sq" ? "Faleminderit që luajte!" : "Thanks for exploring!"}</p> : null}
    </div>
  );
}
