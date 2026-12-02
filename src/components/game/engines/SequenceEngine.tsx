import { useMemo, useRef, useState } from "react";
import { GameConfig } from "@/data/games";
import { useLanguage } from "@/context/LanguageContext";
import { emojiFor } from "@/lib/gameAssets";
import { createSessionRecorder } from "@/lib/gameAnalytics";
import { GameCompletionMetrics, withTrace } from "../gameCompletion";

interface Props {
  game: GameConfig;
  onInteraction: () => void;
  onComplete: (score: number, socialScore?: number, metrics?: GameCompletionMetrics) => void;
}

const themeSymbols: Record<string, string[]> = {
  colors: ["Red", "Blue", "Yellow", "Green"],
  shapes: ["Triangle", "Square", "Circle", "Star"],
  sounds: ["Bell", "Drum", "Clap", "Horn"],
  animals: ["Dog", "Cat", "Rabbit", "Frog"],
  numbers: ["1", "2", "3", "4"],
  patterns: ["Star", "Moon", "Sun", "Rainbow"],
  "dance moves": ["Step", "Turn", "Clap", "Reach"],
  "musical notes": ["Do", "Re", "Mi", "Fa"],
  emotions: ["Happy", "Surprised", "Sad", "Excited"],
  actions: ["Run", "Jump", "Roll", "Walk"],
  vehicles: ["Car", "Bike", "Train", "Rocket", "Bus"],
  foods: ["Apple", "Banana", "Berry", "Carrot", "Bread"],
  seasons: ["Spring", "Summer", "Fall", "Winter"],
  "daily routine": ["Wake", "Wash", "Dress", "Eat", "Leave"],
  "story order": ["Start", "Problem", "Try", "Solution", "Finish"],
  "morning routine": ["Wake", "Wash", "Dress", "Eat"],
  "getting dressed": ["Shirt", "Pants", "Socks", "Shoes"],
  "brushing teeth": ["Brush", "Paste", "Scrub", "Rinse"],
  "eating meals": ["Plate", "Food", "Bite", "Clean"],
  "washing hands": ["Water", "Soap", "Rub", "Dry"],
  "bedtime steps": ["PJs", "Brush", "Story", "Sleep"],
  "packing a bag": ["Bag", "Book", "Snack", "Zip"],
  "setting the table": ["Plate", "Cup", "Fork", "Napkin"],
  "tidying up": ["Pick", "Sort", "Put", "Done"],
  "going shopping": ["List", "Cart", "Pay", "Bag"],
  default: ["Red", "Blue", "Yellow", "Green"],
};

const SQ_SYMBOL_LABELS: Record<string, string> = {
  Red: "E kuqe", Blue: "E kaltër", Yellow: "E verdhë", Green: "E gjelbër",
  Triangle: "Trekëndësh", Square: "Katror", Circle: "Rreth", Star: "Yll",
  Bell: "Zile", Drum: "Daulle", Clap: "Duartrokitje", Horn: "Bori",
  Dog: "Qen", Cat: "Mace", Rabbit: "Lepur", Frog: "Bretkosë",
  Moon: "Hënë", Sun: "Diell", Rainbow: "Ylber",
  Step: "Hap", Turn: "Rrotullim", Reach: "Shtrirje",
  Happy: "I/e lumtur", Surprised: "I/e befasuar", Sad: "I/e mërzitur", Excited: "I/e entuziazmuar",
  Run: "Vrapo", Jump: "Kërce", Roll: "Rrotullohu", Walk: "Ec",
  Car: "Makinë", Bike: "Biçikletë", Train: "Tren", Rocket: "Raketë", Bus: "Autobus",
  Apple: "Mollë", Banana: "Banane", Berry: "Manaferrë", Carrot: "Karotë", Bread: "Bukë",
  Spring: "Pranverë", Summer: "Verë", Fall: "Vjeshtë", Winter: "Dimër",
  Wake: "Zgjohu", Wash: "Lahu", Dress: "Vishu", Eat: "Ha", Leave: "Nisu",
  Start: "Fillimi", Problem: "Problemi", Try: "Provo", Solution: "Zgjidhja", Finish: "Përfundimi",
  Shirt: "Këmishë", Pants: "Pantallona", Socks: "Çorape", Shoes: "Këpucë",
  Brush: "Furçë", Paste: "Pastë", Scrub: "Fërko", Rinse: "Shpëlaj",
  Plate: "Pjatë", Food: "Ushqim", Bite: "Kafshatë", Clean: "Pastro",
  Water: "Ujë", Soap: "Sapun", Rub: "Fërko", Dry: "Thaje",
  PJs: "Pizhame", Story: "Tregim", Sleep: "Fli",
  Bag: "Çantë", Book: "Libër", Snack: "Zamër", Zip: "Mbylle",
  Cup: "Gotë", Fork: "Pirun", Napkin: "Pecetë",
  Pick: "Mblidh", Sort: "Rendit", Put: "Vendos", Done: "U krye",
  List: "Listë", Cart: "Karrocë", Pay: "Paguaj",
};

export default function SequenceEngine({ game, onInteraction, onComplete }: Props) {
  const { lang } = useLanguage();
  const sq = lang === "sq";
  const tr = (english: string, albanian: string) => sq ? albanian : english;
  const requestedValue = Number(game.config.length || game.config.steps || 4);
  const requestedLength = Number.isFinite(requestedValue) ? Math.floor(requestedValue) : 4;
  const theme = String(game.config.theme || "default").toLowerCase();
  const base = themeSymbols[theme] || themeSymbols.default;
  const symbols = useMemo(() => base.slice(0, Math.min(Math.max(1, requestedLength), base.length)), [base, requestedLength]);
  const [arranged, setArranged] = useState<string[]>([]);
  const [finished, setFinished] = useState(false);
  const done = useRef(false);
  const rec = useMemo(() => createSessionRecorder(game.id), [game.id]);
  const labelFor = (symbol: string) => sq ? SQ_SYMBOL_LABELS[symbol] || symbol : symbol;
  const available = symbols.filter((symbol) => !arranged.includes(symbol));

  const finish = (stopped: boolean) => {
    if (done.current) return;
    done.current = true;
    rec.event(stopped ? "sequence_child_stopped" : "sequence_child_finished", stopped ? "Child chose to stop" : "Child chose to finish", {
      arrangedSteps: arranged,
      availableSteps: available,
      totalSteps: symbols.length,
      arrangedCount: arranged.length,
    });
    const metrics: GameCompletionMetrics = withTrace(rec, {
      completedSuccessfully: !stopped,
      trials: 0,
      correctTrials: 0,
      errors: 0,
      accuracy: 0,
      observations: [
        `The child arranged ${arranged.length} of ${symbols.length} available steps.`,
        "The child could add, remove, and reorder steps before choosing when to finish.",
        "The order is a child-created arrangement; no canonical answer, sequencing ability, memory, independence, or mastery was scored or inferred.",
        stopped ? "The child chose to stop; stopping is a valid outcome." : "The child chose when to finish.",
      ],
    });
    onComplete(0, undefined, metrics);
    setFinished(true);
  };

  const add = (symbol: string) => {
    if (done.current || arranged.includes(symbol)) return;
    onInteraction();
    rec.event("sequence_step_added", "Child added a step to their sequence", { symbol, position: arranged.length });
    setArranged((current) => [...current, symbol]);
  };
  const move = (index: number, direction: -1 | 1) => {
    const target = index + direction;
    if (done.current || target < 0 || target >= arranged.length) return;
    onInteraction();
    const next = [...arranged];
    const [item] = next.splice(index, 1);
    next.splice(target, 0, item);
    rec.event("sequence_step_reordered", "Child moved a step in their sequence", {
      symbol: item, fromPosition: index, toPosition: target, arrangedSteps: next,
    });
    setArranged(next);
  };
  const remove = (symbol: string) => {
    if (done.current) return;
    onInteraction();
    rec.event("sequence_step_removed", "Child removed a step from their sequence", { symbol });
    setArranged((current) => current.filter((item) => item !== symbol));
  };

  if (finished) {
    return <div className="mx-auto max-w-2xl rounded-2xl border border-border bg-card p-6 text-center">
      <p className="text-lg font-semibold">{tr("Your sequence is saved.", "Sekuenca jote u ruajt.")}</p>
      <p className="mt-2 text-sm text-muted-foreground">{tr("You chose how to arrange the steps.", "Ti zgjodhe si t’i rendisësh hapat.")}</p>
    </div>;
  }

  return (
    <div className="mx-auto max-w-2xl">
      <div className="mb-4 rounded-2xl bg-muted/70 p-4 text-center">
        <p className="text-base font-semibold">{tr("Build a sequence", "Krijo një sekuencë")}</p>
        <p className="mt-1 text-sm text-muted-foreground">{tr("Choose any steps and put them in an order that makes sense to you.", "Zgjidh hapat dhe vendosi sipas një renditjeje që ka kuptim për ty.")}</p>
        <p className="mt-1 text-xs text-muted-foreground">{tr("You can change your mind. There is no single answer.", "Mund ta ndryshosh mendjen. Nuk ka vetëm një përgjigje.")}</p>
      </div>

      <section className="mb-5 rounded-2xl border border-border bg-card p-4" aria-label={tr("Your sequence", "Sekuenca jote")}>
        <div className="mb-3 flex items-center justify-between gap-2">
          <h3 className="font-semibold">{tr("Your sequence", "Sekuenca jote")}</h3>
          <span className="text-xs text-muted-foreground" data-testid="sequence-count">{arranged.length} / {symbols.length}</span>
        </div>
        {arranged.length === 0 ? (
          <p className="rounded-xl bg-muted p-4 text-center text-sm text-muted-foreground">{tr("Choose a step below to begin.", "Zgjidh një hap më poshtë për të filluar.")}</p>
        ) : (
          <ol className="grid grid-cols-1 gap-2 sm:grid-cols-2" data-testid="sequence-arranged-list">
            {arranged.map((symbol, index) => (
              <li key={symbol} data-testid="sequence-arranged-step" data-sequence-symbol={symbol} className="flex items-center gap-2 rounded-xl border border-border bg-background p-3">
                <span className="min-w-7 text-sm font-bold text-muted-foreground">{index + 1}.</span>
                <span className="text-3xl" aria-hidden="true">{emojiFor(symbol) || symbol}</span>
                <span className="min-w-0 flex-1 text-sm font-semibold">{labelFor(symbol)}</span>
                <div className="flex flex-col gap-1">
                  <button type="button" aria-label={tr(`Move ${labelFor(symbol)} earlier`, `Lëvize ${labelFor(symbol)} më herët`)} disabled={index === 0} onClick={() => move(index, -1)} className="min-h-9 min-w-9 rounded-lg border border-border disabled:opacity-40">↑</button>
                  <button type="button" aria-label={tr(`Move ${labelFor(symbol)} later`, `Lëvize ${labelFor(symbol)} më vonë`)} disabled={index === arranged.length - 1} onClick={() => move(index, 1)} className="min-h-9 min-w-9 rounded-lg border border-border disabled:opacity-40">↓</button>
                </div>
                <button type="button" aria-label={tr(`Remove ${labelFor(symbol)}`, `Hiqe ${labelFor(symbol)}`)} onClick={() => remove(symbol)} className="min-h-9 min-w-9 rounded-lg border border-border">×</button>
              </li>
            ))}
          </ol>
        )}
      </section>

      <section className="mb-5" aria-label={tr("Available steps", "Hapat në dispozicion")}>
        <h3 className="mb-3 text-center font-semibold">{tr("Choose a step", "Zgjidh një hap")}</h3>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {symbols.map((symbol) => (
            <button key={symbol} type="button" data-testid="sequence-available-item" data-sequence-symbol={symbol} aria-label={tr(`Add ${labelFor(symbol)} to your sequence`, `Shto ${labelFor(symbol)} në sekuencën tënde`)} disabled={!available.includes(symbol)} onClick={() => add(symbol)} className="touch-target flex min-h-24 flex-col items-center justify-center gap-2 rounded-2xl border-2 border-border bg-card p-3 text-center hover:border-primary disabled:opacity-40">
              <span className="text-4xl" aria-hidden="true">{emojiFor(symbol) || symbol}</span>
              <span className="text-sm font-semibold" data-testid="sequence-symbol" data-sequence-symbol={symbol}>{labelFor(symbol)}</span>
            </button>
          ))}
        </div>
      </section>

      <div className="flex flex-wrap justify-center gap-3">
        <button type="button" onClick={() => finish(false)} className="min-h-12 rounded-xl bg-primary px-6 font-semibold text-primary-foreground">{tr("Finish sequence", "Përfundo sekuencën")}</button>
        <button type="button" onClick={() => finish(true)} className="min-h-12 rounded-xl border border-border bg-card px-6 font-semibold">{tr("Stop for now", "Ndalu për tani")}</button>
      </div>
    </div>
  );
}
