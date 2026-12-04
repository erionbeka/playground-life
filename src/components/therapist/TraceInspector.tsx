import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { isValidActivityReplaySnapshot, isValidMatchingReplayBoard, validMatchingReplayIndexes, type SessionTrace, type TrialRecord } from "@/lib/gameAnalytics";
import { useLanguage } from "@/context/LanguageContext";
import { emojiFor } from "@/lib/gameAssets";

interface Props {
  trace: SessionTrace;
}

type View = "replay" | "maps" | "speed";

function fmt(ms: number): string {
  if (ms < 1000) return `${ms}ms`;
  return `${(ms / 1000).toFixed(1)}s`;
}

function emojiLead(option: string): string {
  const grapheme = Array.from(option)[0];
  return /\p{Extended_Pictographic}/u.test(grapheme) ? grapheme : "";
}

function LatencyChart({ trials }: { trials: TrialRecord[] }) {
  const { lang } = useLanguage();
  const correct = trials.filter((t) => t.correct);
  if (correct.length < 2) {
    return <p className="text-xs text-muted-foreground">{lang === "sq" ? "Nevojiten së paku dy përgjigje të sakta për ta paraqitur shpejtësinë." : "Needs at least two correct answers to chart speed."}</p>;
  }
  const max = Math.max(...correct.map((t) => t.latencyMs), 100);
  const width = 280;
  const height = 56;
  const step = width / (correct.length - 1);
  const points = correct
    .map((t, i) => `${Math.round(i * step)},${height - (t.latencyMs / max) * (height - 6) - 3}`)
    .join(" ");

  return (
    <svg width={width} height={height} className="mt-1 overflow-visible" aria-hidden="true">
      <polyline points={points} fill="none" stroke="rgb(59,130,246)" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" />
      {correct.map((t, i) => (
        <circle key={i} cx={i * step} cy={height - (t.latencyMs / max) * (height - 6) - 3} r="2.5" fill="rgb(59,130,246)" />
      ))}
    </svg>
  );
}

function PositionHeatmap({ trials }: { trials: TrialRecord[] }) {
  const { lang } = useLanguage();
  const positioned = trials.filter((t) => t.positionIndex >= 0 && t.choiceCount >= 2);

  const columns = [
    { key: "left", label: lang === "sq" ? "Majtas" : "Left", taps: 0, correct: 0 },
    { key: "middle", label: lang === "sq" ? "Në mes" : "Middle", taps: 0, correct: 0 },
    { key: "right", label: lang === "sq" ? "Djathtas" : "Right", taps: 0, correct: 0 },
  ].map((column) => {
    const matches = positioned.filter((t) =>
      column.key === "left"
        ? t.positionIndex === 0
        : column.key === "right"
          ? t.positionIndex === t.choiceCount - 1
          : t.positionIndex > 0 && t.positionIndex < t.choiceCount - 1
    );
    return {
      ...column,
      taps: matches.length,
      correct: matches.filter((t) => t.correct).length,
    };
  });

  const total = columns.reduce((sum, c) => sum + c.taps, 0);
  const sideDominance = Math.max(
    total ? columns[0].taps / total : 0,
    total ? columns[2].taps / total : 0
  );

  return (
    <div>
      <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">
        {lang === "sq" ? "Ku u përgjigj ·" : "Where they answered ·"} {total} {lang === "sq" ? "zgjedhje" : total === 1 ? "choice" : "choices"}
      </p>
      {total === 0 ? (
        <p className="mt-2 text-xs text-muted-foreground">{lang === "sq" ? "Nuk ka zgjedhje me pozicion të regjistruara në këtë seancë." : "No positioned choices in this session."}</p>
      ) : (
        <>
          <div className="mt-2 flex gap-3">
            {columns.map((column) => {
              const share = column.taps / total;
              const accuracy = column.taps ? Math.round((column.correct / column.taps) * 100) : 0;
              return (
                <div key={column.key} className="flex-1 rounded-2xl border border-border bg-muted/60 p-3 text-center">
                  <div
                    className="mx-auto grid h-12 w-full place-items-center rounded-xl font-black text-white"
                    style={{ backgroundColor: `rgba(77,170,206,${Math.max(0.12, share).toFixed(2)})` }}
                  >
                    {Math.round(share * 100)}%
                  </div>
                  <p className="mt-1 text-[10px] font-bold uppercase tracking-wide text-muted-foreground">{column.label}</p>
                  <p className="text-[10px] text-muted-foreground">{accuracy}% {lang === "sq" ? "saktë" : "right"}</p>
                </div>
              );
            })}
          </div>
          {sideDominance >= 0.7 ? (
            <p className="mt-2 text-[11px] font-semibold text-amber-700">{lang === "sq" ? "⚠ Mbizotëron njëra anë — ndërroji pozicionet në seancën e ardhshme." : "⚠ One side dominates — rotate layouts next session."}</p>
          ) : null}
        </>
      )}
    </div>
  );
}

function TapFieldMap({ trials }: { trials: TrialRecord[] }) {
  const { lang } = useLanguage();
  const withCoords = trials.filter((t) => typeof t.x === "number" && typeof t.y === "number");

  return (
    <div>
      <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">
        {lang === "sq" ? "Harta e prekjeve ·" : "Touch map ·"} {withCoords.length} {lang === "sq" ? "prekje në fushë" : "field touches"}
      </p>
      {withCoords.length === 0 ? (
        <p className="mt-2 text-xs text-muted-foreground">{lang === "sq" ? "Të dhënat e hartës së prekjeve vijnë nga lojërat me sfida me prekje." : "Touch-map data comes from tap-challenge games."}</p>
      ) : (
        (() => {
          const cells = new Map<string, { hits: number; total: number }>();
          for (const trial of withCoords) {
            const cx = Math.min(4, Math.max(0, Math.floor((trial.x! / 100) * 5)));
            const cy = Math.min(4, Math.max(0, Math.floor((trial.y! / 100) * 5)));
            const key = `${cx}-${cy}`;
            const cell = cells.get(key) || { hits: 0, total: 0 };
            if (trial.correct) cell.hits += 1;
            cell.total += 1;
            cells.set(key, cell);
          }
          const maxTotal = Math.max(...Array.from(cells.values()).map((c) => c.total));
          return (
            <div className="mt-2 grid w-fit grid-cols-5 gap-1 rounded-2xl border border-border bg-slate-50 p-2">
              {Array.from({ length: 25 }, (_, index) => {
                const cx = index % 5;
                const cy = Math.floor(index / 5);
                const cell = cells.get(`${cx}-${cy}`);
                const intensity = cell ? cell.total / maxTotal : 0;
                return (
                  <div
                    key={index}
                    title={cell ? `${cell.total} touches · ${cell.hits} caught` : undefined}
                    className="h-9 w-9 rounded-lg border border-slate-200"
                    style={{ backgroundColor: cell ? `rgba(239,68,68,${0.08 + intensity * 0.75})` : undefined }}
                  />
                );
              })}
            </div>
          );
        })()
      )}
    </div>
  );
}

interface MatchingReplayCard {
  id: number;
  label: string;
  pairId: number;
  role?: "reference" | "shadow";
  flipped: boolean;
  matched: boolean;
}

function MatchingBoardReplay({ trace, at }: { trace: SessionTrace; at: number }) {
  const { lang } = useLanguage();
  // Replay payloads are client-originated data; invalid data falls back to the summary.
  const boardEvent = trace.events.find((event) => event.type === "replay_board_initialized");
  const rawCards = boardEvent?.data?.cards;
  const variant = boardEvent?.data?.variant;
  if (!boardEvent || !Number.isFinite(boardEvent.at) ||
      !isValidMatchingReplayBoard(rawCards, variant, trace.events.length)) return null;

  const cards: MatchingReplayCard[] = rawCards.map((card) => ({
    id: card.id,
    label: card.label,
    pairId: card.pairId,
    role: card.role,
    flipped: false,
    matched: false,
  }));

  const orderedEvents = trace.events
    .filter((event) => Number.isFinite(event.at) && event.at >= boardEvent.at && event.at <= at)
    .slice(0, 10000)
    .sort((left, right) => left.at - right.at);

  for (const event of orderedEvents) {
    const data = event.data;
    if (!data) continue;
    if (event.type === "replay_card_revealed") {
      const index = data.cardIndex;
      if (!Number.isSafeInteger(index) || (index as number) < 0 || (index as number) >= cards.length) continue;
      const card = cards[index as number];
      if (data.cardId !== card.id) continue;
      card.flipped = true;
    }
    if (event.type === "replay_pair_resolved" && data.matched === true) {
      const indexes = validMatchingReplayIndexes(data.cardIndexes, cards.length, 2);
      if (indexes) for (const index of indexes) cards[index].matched = true;
    }
    if (event.type === "replay_cards_hidden") {
      const indexes = validMatchingReplayIndexes(data.cardIndexes, cards.length);
      if (indexes) for (const index of indexes) if (!cards[index].matched) cards[index].flipped = false;
    }
  }

  return (
    <div className="mb-3 rounded-2xl border border-border bg-card p-3">
      <div className="mb-2 flex items-center justify-between gap-2">
        <p className="text-xs font-bold text-foreground">{lang === "sq" ? "Pamja e lojës" : "Game view"}</p>
        <span className="text-[10px] text-muted-foreground">{lang === "sq" ? "E rindërtuar nga ngjarjet e regjistruara" : "Rebuilt from recorded events"}</span>
      </div>
      <div className="grid grid-cols-4 gap-2">
        {cards.map((card) => (
          <div
            key={card.id}
            className={`flex aspect-square flex-col items-center justify-center rounded-xl border-2 text-center transition-colors ${
              card.matched
                ? "border-emerald-500 bg-emerald-50 text-emerald-900"
                : card.flipped
                  ? "border-primary bg-primary/5 text-foreground"
                  : "border-border bg-muted/60 text-muted-foreground"
            }`}
          >
            {variant === "shadow" || card.flipped || card.matched ? (
              <>
                <span
                  className={`text-2xl ${variant === "shadow" && card.role === "shadow" ? "brightness-0 opacity-40" : ""}`}
                  aria-hidden="true"
                >
                  {emojiFor(card.label) || card.label.slice(0, 2)}
                </span>
                {variant !== "shadow" || card.role === "reference" ? (
                  <span className="mt-1 max-w-full truncate px-1 text-[9px] font-semibold">{card.label}</span>
                ) : null}
              </>
            ) : (
              <span className="text-xl" aria-hidden="true">❔</span>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}


function ActivityBoardReplay({ trace, at }: { trace: SessionTrace; at: number }) {
  const { lang } = useLanguage();
  const events = Array.isArray(trace.events) ? trace.events : [];
  const withinTime = events.filter((event) => Number.isFinite(event.at) && event.at <= at).slice(0, 10000);
  const sequenceEvent = events.find((event) => event.type === "replay_sequence_board_initialized");
  if (sequenceEvent && isValidActivityReplaySnapshot("sequence", sequenceEvent.data)) {
    const data = sequenceEvent.data as { items: string[]; choices: string[] };
    const selections = withinTime
      .filter((event) => event.type === "replay_sequence_choice")
      .map((event) => event.data)
      .filter((entry) => entry && Number.isSafeInteger(entry.position) &&
        (entry.position as number) >= 0 && (entry.position as number) < data.items.length &&
        typeof entry.symbol === "string" && data.choices.includes(entry.symbol) &&
        typeof entry.correct === "boolean");
    const latestByPosition = new Map<number, { symbol: string; correct: boolean }>();
    for (const entry of selections) {
      latestByPosition.set(entry.position as number, { symbol: entry.symbol as string, correct: entry.correct as boolean });
    }
    return <div className="mb-3 rounded-2xl border border-border bg-card p-3">
      <p className="mb-2 text-xs font-bold text-foreground">{lang === "sq" ? "Renditja e regjistruar" : "Recorded sequence"}</p>
      <div className="mb-3 flex flex-wrap justify-center gap-2 rounded-xl bg-muted p-3">
        {data.items.map((item, index) => {
          const selection = latestByPosition.get(index);
          const statusClass = !selection ? "border-border bg-card" : selection.correct ? "border-emerald-500 bg-emerald-50" : "border-rose-400 bg-rose-50";
          return <div key={index} className={"flex min-w-14 flex-col items-center rounded-lg border p-2 " + statusClass}>
            <span className="text-[10px] font-bold text-muted-foreground">{index + 1}</span>
            <span className="text-2xl" aria-hidden="true">{selection ? (emojiFor(selection.symbol) || selection.symbol) : "—"}</span>
            <span className="max-w-20 truncate text-[10px] font-semibold">{selection?.symbol || "—"}</span>
          </div>;
        })}
      </div>
      <div className="grid grid-cols-2 gap-2">
        {data.choices.map((choice) => <span key={choice} className="rounded-lg border border-border bg-muted/40 p-2 text-center text-xs font-semibold">{emojiFor(choice) || choice} {choice}</span>)}
      </div>
      <p className="mt-2 text-[10px] text-muted-foreground">{lang === "sq" ? "E rindërtuar nga ngjarjet e regjistruara" : "Rebuilt from recorded events"}</p>
    </div>;
  }

  const countingEvent = events.find((event) => event.type === "replay_counting_board_initialized");
  if (countingEvent && isValidActivityReplaySnapshot("counting", countingEvent.data)) {
    const data = countingEvent.data as { count: number; emoji: string; itemName: string; options: number[] };
    const choices = withinTime.filter((event) => event.type === "replay_counting_choice").map((event) => event.data)
      .filter((entry) => entry && Number.isSafeInteger(entry.choice) && (entry.choice as number) >= 1 && (entry.choice as number) <= 100);
    const choice = choices[choices.length - 1];
    return <div className="mb-3 rounded-2xl border border-border bg-card p-3">
      <p className="mb-2 text-xs font-bold text-foreground">{lang === "sq" ? "Pamja e lojës" : "Game view"}</p>
      <div className="mb-3 grid grid-cols-5 gap-2">{Array.from({ length: data.count }, (_, index) => <span key={index} className="grid aspect-square place-items-center rounded-lg bg-muted text-2xl">{data.emoji}</span>)}</div>
      <div className="grid grid-cols-4 gap-2">{data.options.map((option) => <span key={option} className={`rounded-lg border p-2 text-center text-sm font-bold ${choice && choice.choice === option ? "border-primary bg-primary/10" : "border-border bg-muted/40"}`}>{option}</span>)}</div>
      <p className="mt-2 text-[10px] text-muted-foreground">{lang === "sq" ? "E rindërtuar nga ngjarjet e regjistruara" : "Rebuilt from recorded events"}</p>
    </div>;
  }

  const sortingEvent = events.find((event) => event.type === "replay_sorting_board_initialized");
  if (sortingEvent && isValidActivityReplaySnapshot("sorting", sortingEvent.data)) {
    const data = sortingEvent.data as { categories: string[]; items: Array<{ emoji: string; categoryIndex: number }> };
    const choices = withinTime.filter((event) => event.type === "replay_sorting_choice").map((event) => event.data)
      .filter((entry) => entry && Number.isSafeInteger(entry.itemIndex) && Number.isSafeInteger(entry.selectedCategoryIndex) &&
        (entry.itemIndex as number) >= 0 && (entry.itemIndex as number) < data.items.length &&
        (entry.selectedCategoryIndex as number) >= 0 && (entry.selectedCategoryIndex as number) < data.categories.length);
    const latest = choices[choices.length - 1];
    const activeIndex = latest ? latest.itemIndex as number : 0;
    const active = data.items[activeIndex];
    return <div className="mb-3 rounded-2xl border border-border bg-card p-3">
      <p className="mb-2 text-xs font-bold text-foreground">{lang === "sq" ? "Pamja e lojës" : "Game view"} · {activeIndex + 1}/{data.items.length}</p>
      <div className="mb-3 flex flex-wrap gap-1.5">{data.items.map((item, index) => <span key={index} className={`grid h-9 w-9 place-items-center rounded-lg border text-xl ${index < activeIndex || (index === activeIndex && latest) ? "border-emerald-400 bg-emerald-50" : "border-border bg-muted/50"}`}>{item.emoji}</span>)}</div>
      <div className="mb-2 grid place-items-center rounded-xl bg-muted py-3 text-4xl">{active?.emoji || "🧩"}</div>
      <div className="grid grid-cols-2 gap-2">{data.categories.map((category, index) => <span key={index} className={`rounded-lg border p-2 text-center text-xs font-semibold ${latest && latest.selectedCategoryIndex === index ? (latest.correct === true ? "border-emerald-500 bg-emerald-50" : "border-rose-400 bg-rose-50") : "border-border bg-muted/40"}`}>{category}</span>)}</div>
      <p className="mt-2 text-[10px] text-muted-foreground">{lang === "sq" ? "E rindërtuar nga ngjarjet e regjistruara" : "Rebuilt from recorded events"}</p>
    </div>;
  }

  const memoryEvent = events.find((event) => event.type === "replay_memory_board_initialized");
  if (memoryEvent && isValidActivityReplaySnapshot("memory", memoryEvent.data)) {
    const data = memoryEvent.data as { items: string[]; choices: string[]; answerIndex: number };
    const quizStarted = withinTime.some((event) => event.type === "replay_memory_phase" && event.data?.phase === "quiz");
    const selections = withinTime.filter((event) => event.type === "replay_memory_choice").map((event) => event.data)
      .filter((entry) => entry && typeof entry.item === "string" && entry.item.length <= 40);
    const selection = selections[selections.length - 1];
    return <div className="mb-3 rounded-2xl border border-border bg-card p-3">
      <p className="mb-2 text-xs font-bold text-foreground">{lang === "sq" ? "Pamja e lojës" : "Game view"}</p>
      {!quizStarted
        ? <div className="flex flex-wrap justify-center gap-3 rounded-xl bg-muted p-4">{data.items.map((item, index) => <span key={index} className="text-3xl">{item}</span>)}</div>
        : <>
          <div className="mb-2 grid grid-cols-2 gap-2">{data.choices.map((item, index) => <span key={index} className={`rounded-xl border p-3 text-center text-2xl ${selection && selection.item === item ? (selection.correct === true ? "border-emerald-500 bg-emerald-50" : "border-rose-400 bg-rose-50") : "border-border bg-muted/40"}`}>{item}</span>)}</div>
          <p className="text-[10px] text-muted-foreground">{lang === "sq" ? `Pozicioni i kërkuar: ${data.answerIndex + 1}` : `Target position: ${data.answerIndex + 1}`}</p>
        </>}
      <p className="mt-2 text-[10px] text-muted-foreground">{lang === "sq" ? "E rindërtuar nga ngjarjet e regjistruara" : "Rebuilt from recorded events"}</p>
    </div>;
  }
  return null;
}

export default function TraceInspector({ trace }: Props) {
  const { lang } = useLanguage();
  const [view, setView] = useState<View>("replay");
  const [cursor, setCursor] = useState(0);
  const [playing, setPlaying] = useState(false);

  const trials = trace.trials;
  const current: TrialRecord | undefined = trials[cursor];

  useEffect(() => {
    if (!playing) return;
    if (cursor >= trials.length) {
      setPlaying(false);
      return;
    }

    const timer = window.setTimeout(
      () => setCursor((value) => value + 1),
      Math.min(1400, Math.max(350, (trials[cursor]?.latencyMs ?? 600) / 3))
    );

    return () => window.clearTimeout(timer);
  }, [playing, cursor, trials]);

  const views: { key: View; label: string }[] = [
    { key: "replay", label: lang === "sq" ? "▶ Riluaj" : "▶ Replay" },
    { key: "maps", label: lang === "sq" ? "◉ Hartat" : "◉ Maps" },
    { key: "speed", label: lang === "sq" ? "⚡ Shpejtësia" : "⚡ Speed" },
  ];

  return (
    <div className="rounded-2xl border border-primary/25 bg-gradient-to-br from-sky-50/70 to-indigo-50/50 p-4">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <p className="font-display text-sm font-bold text-foreground">{lang === "sq" ? "Riluajtja e seancës dhe hartat" : "Session replay & maps"}</p>
        <div className="flex gap-1 rounded-full bg-muted p-1">
          {views.map((entry) => (
            <button
              key={entry.key}
              onClick={() => setView(entry.key)}
              aria-pressed={view === entry.key}
              className={`touch-target rounded-full px-3 py-1 text-[11px] font-bold transition-colors ${
                view === entry.key ? "bg-card text-primary shadow-sm" : "text-muted-foreground"
              }`}
            >
              {entry.label}
            </button>
          ))}
        </div>
      </div>

      {view === "replay" ? (
        trials.length === 0 ? (
          trace.events.some((event) => [
            "replay_board_initialized",
            "replay_sequence_board_initialized",
            "replay_counting_board_initialized",
            "replay_sorting_board_initialized",
            "replay_memory_board_initialized",
          ].includes(event.type)) ? (
            <div className="space-y-2">
              <p className="text-xs text-muted-foreground">
                {lang === "sq"
                  ? "Kjo seancë nuk ka prova me pikë. Pamja e aktivitetit të regjistruar shfaqet më poshtë."
                  : "This session has no scored trials. Its recorded activity snapshot is shown below."}
              </p>
              {trace.provenance?.engine === "matching" ? (
                <MatchingBoardReplay trace={trace} at={Math.max(0, trace.endedAt - trace.startedAt)} />
              ) : null}
              <ActivityBoardReplay trace={trace} at={Math.max(0, trace.endedAt - trace.startedAt)} />
            </div>
          ) : (
            <p className="py-4 text-sm text-muted-foreground">{lang === "sq" ? "Në këtë seancë është regjistruar vetëm eksplorimi — nuk ka prova me rezultat për t’u riluajtur." : "This session recorded exploration only — no scored trials or replay snapshot were captured."}</p>
          )
        ) : (
          <>
            <div className="flex items-center gap-3">
              <button
                onClick={() => {
                  if (cursor >= trials.length) setCursor(0);
                  setPlaying(!playing);
                }}
                className="touch-target grid h-10 w-10 place-items-center rounded-full bg-primary text-primary-foreground shadow disabled:opacity-40"
                aria-label={lang === "sq" ? (playing ? "Ndalo riluajtjen" : "Riluaj") : (playing ? "Pause replay" : "Play replay")}
              >
                {playing ? "❚❚" : "▶"}
              </button>
              <input
                type="range"
                min={0}
                max={Math.max(trials.length - 1, 0)}
                value={cursor}
                onChange={(event) => setCursor(Number(event.target.value))}
                className="w-full accent-primary"
                aria-label={lang === "sq" ? "Pozicioni i riluajtjes" : "Replay position"}
              />
              <span className="w-16 shrink-0 text-right text-xs font-bold text-muted-foreground">
                {cursor}/{trials.length}
              </span>
            </div>

            {current ? (
              <>
              {trace.provenance?.engine === "matching" ? <MatchingBoardReplay trace={trace} at={current.at} /> : null}
              <ActivityBoardReplay trace={trace} at={current.at} />
              <motion.div key={cursor} initial={{ opacity: 0.4 }} animate={{ opacity: 1 }} className="mt-3 rounded-2xl border border-border bg-card p-4">
                <div className="flex flex-wrap items-center gap-2">
                  <span className={`grid h-8 w-8 place-items-center rounded-full text-sm font-black text-white ${current.correct ? "bg-emerald-500" : "bg-rose-400"}`}>
                    {current.correct ? "✓" : "✕"}
                  </span>
                  <p className="text-sm font-bold text-foreground">{current.stimulus}</p>
                  {current.prompted ? <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-800">{lang === "sq" ? "me ndihmë" : "prompted"}</span> : null}
                  <span className="ml-auto text-xs font-bold text-blue-600">{fmt(current.latencyMs)}</span>
                </div>

                {current.options && current.options.length > 1 ? (
                  <div className={`mt-3 grid gap-2 ${current.options.length > 3 ? "grid-cols-4" : "grid-cols-2"}`}>
                    {current.options.map((option, index) => {
                      const chosen = index === current.positionIndex;
                      return (
                        <div
                          key={`${option}-${index}`}
                          className={`rounded-xl border-2 p-2 text-center text-sm font-semibold ${
                            chosen
                              ? current.correct
                                ? "border-emerald-500 bg-emerald-50 text-emerald-900"
                                : "border-rose-400 bg-rose-50 text-rose-900"
                              : "border-border bg-muted/40 text-muted-foreground"
                          }`}
                        >
                          <span aria-hidden="true">{emojiLead(option)}</span> {option}
                          {chosen ? <span className="ml-1">{current.correct ? "✓" : "✕"}</span> : null}
                        </div>
                      );
                    })}
                  </div>
                ) : null}
                {current.x !== undefined ? (
                  <p className="mt-1 text-[11px] text-muted-foreground">{lang === "sq" ? "Prekur në" : "Touched at"} {current.x}%, {current.y}%.</p>
                ) : null}
              </motion.div>
              </>
            ) : null}
          </>
        )
      ) : null}

      {view === "maps" ? (
        <div className="space-y-4">
          <PositionHeatmap trials={trials} />
          <TapFieldMap trials={trials} />
          <div>
            <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">{lang === "sq" ? "Ngjarjet gjatë seancës" : "In-session events"}</p>
            {trace.events.length === 0 ? (
              <p className="mt-1 text-xs text-muted-foreground">{lang === "sq" ? "Nuk ka të regjistruara." : "None recorded."}</p>
            ) : (
              <ul className="mt-1 space-y-0.5 text-[11px] text-muted-foreground">
                {trace.events.slice(-6).map((event, index) => (
                  <li key={index}>· {event.type}{event.detail ? ` (${event.detail})` : ""} @ {fmt(event.at)}</li>
                ))}
              </ul>
            )}
          </div>
        </div>
      ) : null}

      {view === "speed" ? (
        trials.some((t) => t.correct) ? <LatencyChart trials={trials} /> : <p className="text-sm text-muted-foreground">{lang === "sq" ? "Ende nuk janë regjistruar prova të sakta." : "No correct trials recorded yet."}</p>
      ) : null}
    </div>
  );
}
