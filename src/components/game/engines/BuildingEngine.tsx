import { useMemo, useRef, useState } from "react";
import { useLanguage } from "@/context/LanguageContext";
import { GameConfig } from "@/data/games";
import { getAdaptiveGameConfig } from "@/lib/gameProgression";
import { createSessionRecorder } from "@/lib/gameAnalytics";
import { buildCompletionMetrics, GameCompletionMetrics, masteryForSupport, withTrace } from "../gameCompletion";
import LearningLabel from "../LearningLabel";
import RoundProgress from "../RoundProgress";
import { getBuildGridDimensions, getBuildLayout, getBuildPieceOptions, getBuildTemplate, type ShapeBuildConfig } from "./buildingUtils";

interface Props {
  game: GameConfig;
  onInteraction: () => void;
  onComplete: (score: number, socialScore?: number, metrics?: GameCompletionMetrics) => void;
}

const pieceVisuals: Record<string, { emoji: string; label: string }> = {
  "[]": { emoji: "🧱", label: "Wall block" },
  "/\\": { emoji: "🏠", label: "Roof peak" },
  "\\/": { emoji: "🔻", label: "Angled block" },
  "||": { emoji: "🪵", label: "Support pillar" },
  o: { emoji: "⚪", label: "Round stone" },
  Y: { emoji: "🌲", label: "Tree" },
  "*": { emoji: "⭐", label: "Star topper" },
  "^": { emoji: "🏰", label: "Castle spire" },
  "=": { emoji: "🪟", label: "Window" },
  "<>": { emoji: "💎", label: "Gem" },
  "+": { emoji: "🚪", label: "Door" },
  A: { emoji: "📚", label: "Books" },
  "~": { emoji: "🌊", label: "Wave" },
  "><>": { emoji: "🐠", label: "Fish" },
  X: { emoji: "🎨", label: "Tile" },
  T: { emoji: "🪴", label: "Plant" },
  "->": { emoji: "🚗", label: "Vehicle" },
};

function pieceFor(piece: string) {
  return pieceVisuals[piece] || { emoji: "🧩", label: piece };
}

export default function BuildingEngine({ game, onInteraction, onComplete }: Props) {
  const { lang } = useLanguage();
  const sq = lang === "sq";
  const config = game.config as ShapeBuildConfig;
  const { supportLevel } = getAdaptiveGameConfig(game);
  const template = useMemo(() => getBuildTemplate(config), [config]);
  const openBuildMode = config.constructionMode === "open";
  const pieceOptions = useMemo(() => {
    const options = getBuildPieceOptions(config, template);
    if (supportLevel === "high") {
      return Array.from(new Set([...template.slice(0, Math.min(template.length, 2)), ...options])).slice(0, Math.max(4, template.length));
    }
    if (supportLevel === "light") return Array.from(new Set([...options, "X", "T"]));
    return options;
  }, [config, supportLevel, template]);
  const layout = useMemo(() => openBuildMode ? Array.from({ length: 16 }, (_, index) => ({ row: Math.floor(index / 4), column: index % 4 })) : getBuildLayout(template.length), [openBuildMode, template.length]);
  const gridDimensions = useMemo(() => getBuildGridDimensions(layout), [layout]);
  const [selectedPiece, setSelectedPiece] = useState<string | null>(null);
  const [placed, setPlaced] = useState<Record<number, string>>({});
  const [placementOrder, setPlacementOrder] = useState<number[]>([]);
  const [selectedPlacedSlot, setSelectedPlacedSlot] = useState<number | null>(null);
  const [attempts, setAttempts] = useState(0);
  const [mismatches, setMismatches] = useState(0);
  const [feedback, setFeedback] = useState<"idle" | "selected" | "selected-placed" | "placed" | "try-again">("idle");
  const rec = useMemo(() => createSessionRecorder(game.id), [game.id]);
  const completedRef = useRef(false);
  const objective = config.objective || (sq ? `Ndërto ${game.name.toLowerCase()}` : `Build ${game.name.toLowerCase()}`);
  const modelLabel = config.modelLabel || game.name;
  const revealModel = supportLevel === "high" || game.difficulty === "easy";
  const completedCount = Object.keys(placed).length;

  const pieceLabel = (piece: string) => {
    const label = pieceFor(piece).label;
    if (!sq) return label;
    const translations: Record<string, string> = {
      "Wall block": "Bllok muri", "Roof peak": "Kulm çatie", "Angled block": "Pjesë e pjerrët",
      "Support pillar": "Shtyllë mbështetëse", "Round stone": "Gur i rrumbullakët", Tree: "Pemë",
      "Star topper": "Yll dekorues", "Castle spire": "Kullë kështjelle", Window: "Dritare",
      Gem: "Gur i çmuar", Door: "Derë", Books: "Libra", Wave: "Valë", Fish: "Peshk",
      Tile: "Pllakë", Plant: "Bimë", Vehicle: "Automjet",
    };
    return translations[label] || label;
  };

  const handlePlace = (slotIndex: number) => {
    if (completedRef.current || slotIndex < 0 || (!openBuildMode && slotIndex >= template.length)) return;

    if (openBuildMode && placed[slotIndex]) {
      onInteraction();
      setSelectedPlacedSlot((current) => current === slotIndex ? null : slotIndex);
      setSelectedPiece(null);
      setFeedback("selected-placed");
      rec.event("building_open_piece_selected", "A placed piece was selected for moving or removal.", {
        slotIndex,
        piece: placed[slotIndex],
        action: selectedPlacedSlot === slotIndex ? "deselected" : "selected",
      });
      return;
    }

    if (openBuildMode && selectedPlacedSlot !== null) {
      const piece = placed[selectedPlacedSlot];
      if (!piece) {
        setSelectedPlacedSlot(null);
        return;
      }
      onInteraction();
      setPlaced((current) => {
        const next = { ...current };
        delete next[selectedPlacedSlot];
        next[slotIndex] = piece;
        return next;
      });
      setPlacementOrder((current) => [...current.filter((index) => index !== selectedPlacedSlot && index !== slotIndex), slotIndex]);
      setSelectedPlacedSlot(null);
      setFeedback("placed");
      rec.event("building_open_piece_moved", "A placed piece was moved to another board position.", {
        piece,
        fromSlotIndex: selectedPlacedSlot,
        toSlotIndex: slotIndex,
        fromRow: layout[selectedPlacedSlot].row,
        fromColumn: layout[selectedPlacedSlot].column,
        toRow: layout[slotIndex].row,
        toColumn: layout[slotIndex].column,
      });
      return;
    }

    if (!selectedPiece || placed[slotIndex]) return;
    onInteraction();
    const nextAttempts = attempts + 1;
    setAttempts(nextAttempts);
    const expected = openBuildMode ? undefined : template[slotIndex];
    const isMatch = openBuildMode || selectedPiece === expected;
    if (openBuildMode) {
      const nextPlaced = { ...placed, [slotIndex]: selectedPiece };
      setPlaced(nextPlaced);
      setPlacementOrder((current) => [...current, slotIndex]);
      setSelectedPiece(null);
      setFeedback("placed");
      rec.event("building_free_piece_placed", "A piece was added to an open construction board.", { slotIndex, row: layout[slotIndex].row, column: layout[slotIndex].column, piece: selectedPiece, placementCount: Object.keys(nextPlaced).length });
      return;
    }
    rec.event("building_piece_placement_attempt", "A building piece was offered to a board position.", {
      slotIndex, row: layout[slotIndex].row, column: layout[slotIndex].column,
      selectedPiece, expectedPiece: expected, matched: isMatch,
    });
    rec.trial({
      stimulus: `building:slot-${slotIndex + 1}`,
      correct: isMatch,
      positionIndex: slotIndex,
      choiceCount: pieceOptions.length,
      prompted: false,
      options: pieceOptions,
    });

    if (!isMatch) {
      setMismatches((value) => value + 1);
      setFeedback("try-again");
      return;
    }

    const nextPlaced = { ...placed, [slotIndex]: selectedPiece };
    setPlaced(nextPlaced);
    setPlacementOrder((current) => [...current, slotIndex]);
    setSelectedPiece(null);
    setFeedback("placed");
    rec.event("building_piece_placed", "A piece was placed in its matching board position.", {
      slotIndex, row: layout[slotIndex].row, column: layout[slotIndex].column, piece: selectedPiece,
    });

    if (Object.keys(nextPlaced).length === template.length) {
      completedRef.current = true;
      const totalTrials = nextAttempts;
      const metrics = buildCompletionMetrics({
        trials: totalTrials,
        correctTrials: template.length,
        errors: nextAttempts - template.length,
        masteryThreshold: masteryForSupport(supportLevel),
        attemptsBySkill: { spatialConstruction: totalTrials, visualMotor: template.length },
        observations: [
          `Placed ${template.length} pieces into the authored ${modelLabel} layout.`,
          mismatches > 0 || !isMatch
            ? `Made ${mismatches + (isMatch ? 0 : 1)} placement mismatch(es) before completing the build.`
            : "Placed every piece in the target position without a recorded mismatch.",
          "The trace records selected piece, target position, and whether the placement matched; it does not infer independent skill or mastery.",
        ],
      });
      onComplete(100, undefined, withTrace(rec, metrics));
    }
  };

  const handleFinishOpenBuild = () => {
    if (!openBuildMode || completedRef.current || completedCount === 0) return;
    onInteraction();
    completedRef.current = true;
    rec.event("building_open_construction_finished", "The child chose to finish an open-ended construction.", { placementCount: completedCount, placements: placementOrder.map((slotIndex) => ({ slotIndex, row: layout[slotIndex].row, column: layout[slotIndex].column, piece: placed[slotIndex] })) });
    const metrics: GameCompletionMetrics = withTrace(rec, { completedSuccessfully: true, trials: 0, correctTrials: 0, errors: 0, accuracy: 0, observations: [
      `The child chose to finish an open-ended construction after placing ${completedCount} piece(s).`,
      "No target model, correct arrangement, spatial skill, or mastery was scored.",
      "The trace records the pieces and board positions chosen during this play session; it does not establish independent real-world construction ability.",
    ] });
    onComplete(0, undefined, metrics);
  };

  const handlePieceSelect = (piece: string) => {
    if (completedRef.current) return;
    onInteraction();
    setSelectedPiece((current) => current === piece ? null : piece);
    setFeedback("selected");
    rec.event("building_piece_selected", "A building piece was selected from the tray.", { piece });
  };

  const handleRemoveSelectedPiece = () => {
    if (!openBuildMode || completedRef.current || selectedPlacedSlot === null) return;
    const slotIndex = selectedPlacedSlot;
    const piece = placed[slotIndex];
    if (!piece) {
      setSelectedPlacedSlot(null);
      return;
    }
    onInteraction();
    setPlaced((current) => {
      const next = { ...current };
      delete next[slotIndex];
      return next;
    });
    setPlacementOrder((current) => current.filter((index) => index !== slotIndex));
    setSelectedPlacedSlot(null);
    setFeedback("idle");
    rec.event("building_open_piece_removed", "A selected piece was removed from the open construction board.", {
      slotIndex,
      piece,
      row: layout[slotIndex].row,
      column: layout[slotIndex].column,
    });
  };

  const handleUndoPlacement = () => {
    if (completedRef.current || placementOrder.length === 0) return;
    if (selectedPlacedSlot !== null) setSelectedPlacedSlot(null);
    onInteraction();
    const slotIndex = placementOrder[placementOrder.length - 1];
    const piece = placed[slotIndex];
    setPlaced((current) => {
      const next = { ...current };
      delete next[slotIndex];
      return next;
    });
    setPlacementOrder((current) => current.slice(0, -1));
    setFeedback("idle");
    rec.event("building_piece_placement_undone", "The most recent placed piece was removed from the board.", {
      slotIndex,
      piece,
      row: layout[slotIndex].row,
      column: layout[slotIndex].column,
    });
  };

  const getSlotIndex = (row: number, column: number) => layout.findIndex((cell) => cell.row === row && cell.column === column);

  return (
    <div className="mx-auto max-w-2xl px-2 py-2 sm:px-4" data-testid="building-engine">
      <div className="mb-4 flex items-center justify-between gap-3">
        <LearningLabel game={game} />
        {openBuildMode ? <span className="text-xs text-muted-foreground">{sq ? `${completedCount} pjesë në tabelë` : `${completedCount} pieces on the board`}</span> : <RoundProgress current={completedCount} total={template.length} />}
      </div>

      <div className="mb-5 rounded-3xl border border-border bg-card p-5 text-center shadow-sm">
        <p className="text-xs font-black uppercase tracking-wider text-primary">
          {openBuildMode ? (sq ? "Ndërtim i lirë" : "Free building") : (sq ? "Ndërto duke vendosur pjesët" : "Build by placing pieces")}
        </p>
        <h2 className="mt-1 font-display text-2xl font-extrabold text-foreground">{objective}</h2>
        <p className="mt-2 text-sm text-muted-foreground">
          {openBuildMode ? (sq ? "Zgjedh çdo pjesë dhe vendose ku të duash. Nuk ka model apo renditje të saktë." : "Choose any piece and place it wherever you like. There is no model or single correct arrangement.") : (sq ? "Zgjedh një pjesë, pastaj vendose në vendin që dëshiron në tabelë." : "Choose a piece, then place it in the position you want on the board.")}
        </p>
        <p role="status" aria-live="polite" className="mt-2 min-h-6 text-sm font-semibold text-primary">
          {feedback === "try-again"
            ? (sq ? "Kjo pjesë nuk përputhet me atë vend. Provo një pjesë tjetër." : "That piece does not match this spot. Try a different piece.")
            : feedback === "selected"
              ? (sq ? "Pjesa u zgjodh. Tani zgjidh një vend në tabelë." : "Piece selected. Now choose a spot on the board.")
              : feedback === "placed"
                ? (sq ? "U vendos! Mund të vazhdosh ndërtimin." : "Placed! Keep building.")
                : feedback === "selected-placed"
                  ? (sq ? "Pjesa u zgjodh. Zgjidh një vend bosh për ta lëvizur, ose hiqe." : "Piece selected. Choose an empty spot to move it, or remove it.")
                  : (sq ? "Merre kohën tënde. Mund ta ndryshosh zgjedhjen kur të duash." : "Take your time. You can change your selection whenever you like.")}
        </p>
      </div>

      <div className="mb-5 rounded-3xl border border-border bg-muted/40 p-4">
        <div className="mb-3 flex items-center justify-between gap-2">
          <p className="text-sm font-bold text-foreground">{sq ? "Tabela e ndërtimit" : "Build board"}</p>
          <p className="text-xs text-muted-foreground">{openBuildMode ? completedCount : `${completedCount} / ${template.length}`}</p>
        </div>
        <div className="mx-auto grid max-w-md gap-2" data-testid="building-board" style={{ gridTemplateColumns: `repeat(${gridDimensions.columns}, minmax(0, 1fr))` }}>
          {Array.from({ length: gridDimensions.rows * gridDimensions.columns }, (_, index) => {
            const row = Math.floor(index / gridDimensions.columns);
            const column = index % gridDimensions.columns;
            const slotIndex = getSlotIndex(row, column);
            const piece = slotIndex >= 0 ? placed[slotIndex] : undefined;
            const expected = slotIndex >= 0 && !openBuildMode ? template[slotIndex] : undefined;
            const visual = piece ? pieceFor(piece) : undefined;
            return (
              <button
                key={index}
                type="button"
                data-testid={slotIndex >= 0 ? `building-slot-${slotIndex}` : undefined}
                aria-label={piece && openBuildMode
                  ? (sq ? `Zgjidh ${pieceLabel(piece)} në rreshtin ${row + 1}, kolonën ${column + 1} për ta lëvizur ose hequr` : `Select placed ${pieceLabel(piece)} at row ${row + 1}, column ${column + 1} to move or remove`)
                  : (sq ? `Vendos në rreshtin ${row + 1}, kolonën ${column + 1}` : `Place at row ${row + 1}, column ${column + 1}`)}
                aria-pressed={Boolean(piece) && (selectedPlacedSlot === slotIndex || !openBuildMode)}
                disabled={slotIndex < 0 || (!openBuildMode && (Boolean(piece) || !selectedPiece)) || (openBuildMode && !piece && !selectedPiece && selectedPlacedSlot === null) || completedRef.current}
                onClick={() => handlePlace(slotIndex)}
                className={`flex aspect-square min-h-16 items-center justify-center rounded-2xl border-2 text-3xl transition-colors touch-target ${
                  piece ? "border-emerald-400 bg-emerald-50" : slotIndex >= 0 ? "border-dashed border-primary/50 bg-card hover:bg-primary/5 disabled:opacity-70" : "border-transparent bg-transparent"
                }`}
              >
                {piece
                  ? <span aria-label={pieceLabel(piece)}>{visual?.emoji}</span>
                  : slotIndex >= 0
                    ? <span className="text-sm font-semibold text-muted-foreground">{revealModel ? pieceFor(expected || "").emoji : "＋"}</span>
                    : null}
              </button>
            );
          })}
        </div>
        {openBuildMode && selectedPlacedSlot !== null && !completedRef.current ? (
          <div className="mt-3 flex flex-wrap justify-center gap-2">
            <button type="button" onClick={handleRemoveSelectedPiece} className="touch-target rounded-xl border border-border bg-card px-4 py-2 text-sm font-semibold text-foreground hover:bg-muted">
              {sq ? "Hiqe pjesën e zgjedhur" : "Remove selected piece"}
            </button>
            <button type="button" onClick={() => setSelectedPlacedSlot(null)} className="touch-target rounded-xl border border-border bg-card px-4 py-2 text-sm font-semibold text-foreground hover:bg-muted">
              {sq ? "Anulo zgjedhjen" : "Cancel selection"}
            </button>
          </div>
        ) : null}
        {placementOrder.length > 0 && !completedRef.current ? (
          <div className="mt-3 flex justify-center">
            <button
              type="button"
              onClick={handleUndoPlacement}
              className="touch-target rounded-xl border border-border bg-card px-4 py-2 text-sm font-semibold text-foreground hover:bg-muted"
            >
              {sq ? "Hiqe pjesën e fundit" : "Undo last placement"}
            </button>
          </div>
        ) : null}
        {openBuildMode ? <p className="mt-3 text-center text-xs text-muted-foreground">{sq ? "Zgjidh një pjesë të vendosur për ta lëvizur ose hequr. Mund të zhbësh edhe vendosjen e fundit; përfundo kur të jesh gati." : "Select any placed piece to move or remove it. You can also undo the last placement; finish whenever you are ready."}</p> : <p className="mt-3 text-center text-xs text-muted-foreground">{sq ? "Modeli është një udhëzues; terapisti mund të ofrojë ndihmë ose të ndërtojë bashkë me fëmijën." : "The model is a guide; a therapist can offer help or build alongside the child."}</p>}
        {openBuildMode && completedCount > 0 && !completedRef.current ? <div className="mt-4 flex justify-center"><button type="button" onClick={handleFinishOpenBuild} className="touch-target rounded-xl bg-primary px-5 py-3 text-sm font-bold text-primary-foreground">{sq ? "Përfundo ndërtimin" : "Finish building"}</button></div> : null}
      </div>

      <div className="rounded-3xl border border-border bg-card p-5 shadow-sm">
        <div className="mb-3 flex items-center justify-between gap-2">
          <p className="text-sm font-bold text-foreground">{sq ? "Pjesët e tua" : "Your pieces"}</p>
          {selectedPiece ? <span className="text-xs font-semibold text-primary">{sq ? "E zgjedhur" : "Selected"}: {pieceLabel(selectedPiece)}</span> : null}
        </div>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {pieceOptions.map((piece, index) => {
            const visual = pieceFor(piece);
            const selected = selectedPiece === piece;
            return (
              <button
                key={`${piece}-${index}`}
                type="button"
                data-testid={`building-piece-${index}`}
                aria-label={sq ? `Zgjedh ${pieceLabel(piece)}` : `Select ${pieceLabel(piece)}`}
                aria-pressed={selected}
                onClick={() => handlePieceSelect(piece)}
                className={`touch-target flex min-h-24 flex-col items-center justify-center rounded-2xl border-2 p-4 transition-colors ${
                  selected ? "border-primary bg-primary/10 ring-2 ring-primary/20" : "border-border bg-muted/30 hover:border-primary/60"
                }`}
              >
                <span aria-hidden="true" className="mb-1 text-4xl">{visual.emoji}</span>
                <span className="text-xs font-bold text-foreground">{pieceLabel(piece)}</span>
              </button>
            );
          })}
        </div>
        <p className="mt-4 text-xs text-muted-foreground">
          {openBuildMode ? (sq ? `Vendosje: ${completedCount}` : `Pieces placed: ${completedCount}`) : (sq ? `Përpjekje për vendosje: ${attempts} · Mospërputhje: ${mismatches}` : `Placement attempts: ${attempts} · Mismatches: ${mismatches}`)}
        </p>
      </div>
    </div>
  );
}
